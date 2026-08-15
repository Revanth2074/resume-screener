"""
FastAPI backend for the AI Resume Screener & Job-Matching Portal with PostgreSQL database integration.
"""
from __future__ import annotations

import asyncio
import hashlib
import logging
import os
import traceback
import uuid
from typing import List, Optional

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import Session

from app.database import engine, Base, DB_TYPE, get_db
from app.models import User, JobDescription, ScreeningRun, CandidateResult, AuditEvent, CandidateFingerprint, CandidateFingerprintLink, InterviewEvent
from app.auth import get_password_hash, verify_password, create_access_token, get_current_user_optional, get_current_user
from app.schemas import (
    UserCreate, UserLogin, UserResponse, TokenResponse,
    MatchResponse, CandidateResultSchema, SkillGap, StageUpdateRequest, BulkStageUpdateRequest, InterviewCreateRequest, JdAnalyzeResponse
)
from app.embeddings import embed_text, embed_texts
from app.explainer import generate_explanation, generate_recruiter_feedback
from app.matcher import rank_by_weighted_score
from app.parser import ParsingError, parse_document, redact_personal_data
from app.report import to_csv, to_markdown
from app.skills import compute_skill_gap, extract_skills, extract_skills_list


def _audit(db: Session, event_type: str, user: Optional[User] = None, run_id: Optional[str] = None,
           candidate_result_id: Optional[str] = None, details: Optional[dict] = None) -> None:
    db.add(AuditEvent(
        user_id=user.id if user else None,
        run_id=run_id,
        candidate_result_id=candidate_result_id,
        event_type=event_type,
        details=details or {},
    ))

# Auto-create database tables
Base.metadata.create_all(bind=engine)

# Seed default demo user if DB is empty
def seed_demo_user():
    db = next(get_db())
    try:
        if not db.query(User).filter(User.email == "recruiter@company.com").first():
            demo_user = User(
                email="recruiter@company.com",
                hashed_password=get_password_hash("admin123"),
                full_name="Alex Vance (Lead Recruiter)",
                role="Recruiter"
            )
            db.add(demo_user)
            db.commit()
        if not db.query(User).filter(User.email == "admin@company.com").first():
            db.add(User(
                email="admin@company.com",
                hashed_password=get_password_hash(os.environ.get("DEMO_ADMIN_PASSWORD", "admin123")),
                full_name="Portal Administrator",
                role="Admin"
            ))
            db.commit()
    except Exception as e:
        db.rollback()

seed_demo_user()

app = FastAPI(
    title="AI Resume Screener & Job-Matching Portal",
    description="Enterprise PostgreSQL-backed candidate screening system with weighted RAG scoring & KanBan recruitment pipeline.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# --- Authentication Endpoints ---

@app.post("/api/auth/register", response_model=TokenResponse)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == user_in.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email is already registered.")
    
    # Public registration cannot self-assign the cross-tenant Admin role.
    requested_role = user_in.role if user_in.role in {"Recruiter", "Hiring Manager"} else "Recruiter"
    user = User(
        email=user_in.email,
        hashed_password=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=requested_role
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": user.id, "email": user.email})
    return TokenResponse(
        access_token=token,
        user=UserResponse(id=user.id, email=user.email, full_name=user.full_name, role=user.role)
    )

@app.post("/api/auth/login", response_model=TokenResponse)
def login(credentials: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == credentials.email).first()
    if not user or not verify_password(credentials.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    
    token = create_access_token({"sub": user.id, "email": user.email})
    return TokenResponse(
        access_token=token,
        user=UserResponse(id=user.id, email=user.email, full_name=user.full_name, role=user.role)
    )

@app.get("/api/auth/me", response_model=UserResponse)
def get_me(current_user: Optional[User] = Depends(get_current_user_optional)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Not authenticated.")
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role
    )


# --- System & JD Analyzer Endpoints ---

@app.get("/api/health")
def health():
    provider = os.environ.get("LLM_PROVIDER", "openrouter").lower()
    using_openrouter = provider == "openrouter"
    return {
        "status": "ok",
        "database": DB_TYPE,
        "gateway_configured": bool(os.environ.get("OPENROUTER_API_KEY")) if using_openrouter else bool(os.environ.get("GATEWAY_URL") and os.environ.get("LEARNER_KEY")),
        "chat_model": os.environ.get("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct:free") if using_openrouter else os.environ.get("CHAT_MODEL", "gpt-4o-mini"),
        "openrouter_configured": using_openrouter,
    }

@app.post("/api/analyze-jd", response_model=JdAnalyzeResponse)
async def analyze_jd(
    job_description_file: Optional[UploadFile] = File(None),
    job_description_text: Optional[str] = Form(None),
):
    if job_description_file:
        data = await job_description_file.read()
        doc = parse_document(data, job_description_file.filename)
        text = doc.clean_text
        title = job_description_file.filename
    elif job_description_text and job_description_text.strip():
        text = job_description_text.strip()
        title = "Pasted Job Description"
    else:
        raise HTTPException(status_code=400, detail="Provide job description file or text.")

    skills = extract_skills(text)
    summary = f"Job contains {len(skills)} identified key skills across tech taxonomy."
    
    return JdAnalyzeResponse(
        job_title=title,
        extracted_skills=skills,
        suggested_weight_semantic=0.7,
        suggested_weight_skill=0.3,
        summary=summary
    )


# --- Pipeline & Database Screening Engine ---

async def _run_pipeline(
    jd_file: Optional[UploadFile],
    jd_text_field: Optional[str],
    resumes: List[UploadFile],
    top_n: int,
    semantic_weight: float,
    skill_weight: float,
    required_skills: Optional[str],
    minimum_score: float,
    current_user: Optional[User],
    db: Session,
) -> tuple[MatchResponse, ScreeningRun]:
    
    # 1. Parse JD
    if jd_file is not None:
        data = await jd_file.read()
        jd_doc = parse_document(data, jd_file.filename)
        jd_text = jd_doc.clean_text
        job_title = jd_file.filename
    elif jd_text_field and jd_text_field.strip():
        jd_text = jd_text_field.strip()
        job_title = "Pasted Job Description"
    else:
        raise HTTPException(status_code=400, detail="Provide job description file or text.")

    if not resumes:
        raise HTTPException(status_code=400, detail="Upload at least one resume.")

    # 2. Parse Resumes
    parsed = []
    parse_errors = []
    for f in resumes:
        try:
            data = await f.read()
            parsed.append(parse_document(data, f.filename))
        except Exception as e:
            parse_errors.append(f"{f.filename}: {str(e)}")

    if not parsed:
        raise HTTPException(status_code=422, detail="No resumes parsed. Errors: " + "; ".join(parse_errors))

    # 3. Compute Embeddings & Skill Gaps (run in thread pool — CPU-bound)
    scoring_jd_text = redact_personal_data(jd_text)
    jd_embedding = await asyncio.to_thread(embed_text, scoring_jd_text)
    resume_texts = [redact_personal_data(p.clean_text) for p in parsed]
    resume_embeddings = await asyncio.to_thread(embed_texts, resume_texts)

    skill_gaps = [compute_skill_gap(scoring_jd_text, txt) for txt in resume_texts]
    must_have = {skill.strip().lower() for skill in (required_skills or "").split(",") if skill.strip()}
    skill_scores = []
    for gap in skill_gaps:
        matched_len = len(gap["matched_skills"])
        total_req = matched_len + len(gap["missing_skills"])
        ratio = (matched_len / total_req) if total_req > 0 else 0.5
        skill_scores.append(ratio)

    # 4. Weighted Rank
    ranked = rank_by_weighted_score(
        jd_embedding=jd_embedding,
        resume_embeddings=resume_embeddings,
        skill_scores=skill_scores,
        semantic_weight=semantic_weight,
        skill_weight=skill_weight,
        top_n=top_n
    )

    # 5. DB Record Creation
    jd_record = JobDescription(
        title=job_title,
        raw_text=jd_text,
        extracted_skills=extract_skills_list(jd_text)
    )
    db.add(jd_record)
    db.commit()
    db.refresh(jd_record)

    run_record = ScreeningRun(
        user_id=current_user.id if current_user else None,
        job_id=jd_record.id,
        job_title=job_title,
        semantic_weight=semantic_weight,
        skill_weight=skill_weight,
        total_candidates=len(resumes),
        top_n=top_n
    )
    db.add(run_record)
    db.commit()
    db.refresh(run_record)
    _audit(db, "screening_run_created", current_user, run_id=run_record.id, details={"total_candidates": len(parsed), "top_n": top_n, "must_have_skills": sorted(must_have), "minimum_score": minimum_score})
    db.commit()

    all_results_schema: List[CandidateResultSchema] = []
    results_schema: List[CandidateResultSchema] = []

    for rank, (idx, overall_s, sim_s, skill_s) in enumerate(ranked, start=1):
        doc = parsed[idx]
        gap = skill_gaps[idx]
        meets_must_have = must_have.issubset(set(gap["matched_skills"]))
        selected = rank <= top_n and overall_s >= minimum_score and meets_must_have
        if selected:
            exp = await asyncio.to_thread(
                generate_explanation,
                jd_text=scoring_jd_text,
                resume_text=resume_texts[idx],
                similarity_score=sim_s,
                matched_skills=gap["matched_skills"],
                missing_skills=gap["missing_skills"],
            )
            recruiter_feedback, suggested_roles = "Shortlisted for recruiter review.", []
        else:
            recruiter_feedback, suggested_roles = generate_recruiter_feedback(
                gap["matched_skills"], gap["extra_skills"]
            )
            exp = await asyncio.to_thread(
                generate_explanation,
                jd_text=scoring_jd_text,
                resume_text=resume_texts[idx],
                similarity_score=sim_s,
                matched_skills=gap["matched_skills"],
                missing_skills=gap["missing_skills"],
            )

        cand_record = CandidateResult(
            run_id=run_record.id,
            filename=doc.filename,
            rank=rank,
            overall_score=round(overall_s, 4),
            similarity_score=round(sim_s, 4),
            skill_score=round(skill_s, 4),
            verdict=exp.verdict,
            explanation=f"**{exp.verdict}.** {exp.explanation}",
            matched_skills=gap["matched_skills"],
            missing_skills=gap["missing_skills"],
            resume_preview=doc.clean_text[:400],
            stage="Shortlisted" if selected else "Not Selected",
            notes=""
        )
        db.add(cand_record)
        db.commit()
        db.refresh(cand_record)

        fingerprint = hashlib.sha256(" ".join(doc.clean_text.lower().split()).encode("utf-8")).hexdigest()
        identity = db.query(CandidateFingerprint).filter(CandidateFingerprint.fingerprint == fingerprint).first()
        duplicate = identity is not None
        if identity is None:
            identity = CandidateFingerprint(fingerprint=fingerprint)
            db.add(identity)
            db.commit()
            db.refresh(identity)
        db.add(CandidateFingerprintLink(fingerprint_id=identity.id, candidate_result_id=cand_record.id))
        _audit(db, "candidate_screened", current_user, run_id=run_record.id, candidate_result_id=cand_record.id,
               details={"rank": rank, "duplicate_candidate": duplicate})
        db.commit()

        candidate_schema = CandidateResultSchema(
            candidate_id=cand_record.id,
            filename=cand_record.filename,
            overall_score=cand_record.overall_score,
            similarity_score=cand_record.similarity_score,
            skill_score=cand_record.skill_score,
            rank=cand_record.rank,
            verdict=cand_record.verdict,
            skill_gap=SkillGap(**gap),
            explanation=cand_record.explanation,
            resume_preview=cand_record.resume_preview,
            stage=cand_record.stage,
            notes=cand_record.notes,
            selection_status="Shortlisted" if selected else "Not Selected",
            recruiter_feedback=recruiter_feedback,
            suggested_roles=suggested_roles,
            duplicate_candidate=duplicate,
        )
        all_results_schema.append(candidate_schema)
        if selected:
            results_schema.append(candidate_schema)

    response = MatchResponse(
        run_id=run_record.id,
        job_title=job_title,
        total_candidates=len(resumes),
        top_n=len(results_schema),
        semantic_weight=semantic_weight,
        skill_weight=skill_weight,
        results=results_schema,
        all_results=all_results_schema,
    )
    run_record.top_n = len(results_schema)
    db.commit()
    return response, run_record


@app.post("/api/match", response_model=MatchResponse)
async def match(
    resumes: List[UploadFile] = File(...),
    job_description_file: Optional[UploadFile] = File(None),
    job_description_text: Optional[str] = Form(None),
    top_n: int = Form(5, ge=1, le=50),
    semantic_weight: float = Form(0.7),
    skill_weight: float = Form(0.3),
    required_skills: Optional[str] = Form(None),
    minimum_score: float = Form(0.0, ge=0.0, le=1.0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        response, _ = await _run_pipeline(
            job_description_file, job_description_text, resumes, top_n,
            semantic_weight, skill_weight, required_skills, minimum_score, current_user, db
        )
        return response
    except HTTPException:
        raise
    except Exception as exc:
        logging.error("/api/match failed: %s", traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Matching failed: {exc}") from exc


@app.post("/api/match/export")
async def match_export(
    resumes: List[UploadFile] = File(...),
    job_description_file: Optional[UploadFile] = File(None),
    job_description_text: Optional[str] = Form(None),
    top_n: int = Form(5, ge=1, le=50),
    semantic_weight: float = Form(0.7),
    skill_weight: float = Form(0.3),
    required_skills: Optional[str] = Form(None),
    minimum_score: float = Form(0.0, ge=0.0, le=1.0),
    fmt: str = Form("csv", pattern="^(csv|markdown)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    response, _ = await _run_pipeline(
        job_description_file, job_description_text, resumes, top_n,
        semantic_weight, skill_weight, required_skills, minimum_score, current_user, db
    )
    if fmt == "csv":
        content = to_csv(response.results, response.job_title or "Report")
        media_type = "text/csv"
        filename = "shortlist_report.csv"
    else:
        content = to_markdown(response.results, response.job_title or "Report")
        media_type = "text/markdown"
        filename = "shortlist_report.md"

    return PlainTextResponse(
        content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# --- Database History & Candidate Pipeline Endpoints ---

@app.get("/api/runs")
def list_runs(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    query = db.query(ScreeningRun)
    if current_user.role != "Admin":
        query = query.filter(ScreeningRun.user_id == current_user.id)
    runs = query.order_by(ScreeningRun.created_at.desc()).all()
    out = []
    for r in runs:
        out.append({
            "id": r.id,
            "job_title": r.job_title,
            "total_candidates": r.total_candidates,
            "top_n": r.top_n,
            "created_at": r.created_at.isoformat(),
            "results_count": len(r.results)
        })
    return out

@app.get("/api/runs/{run_id}")
def get_run_details(run_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    run = db.query(ScreeningRun).filter(ScreeningRun.id == run_id).first()
    if not run:
        raise HTTPException(status_code=404, detail="Run not found.")
    if current_user.role != "Admin" and run.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have access to this screening run.")
    
    all_results = []
    for c in run.results:
        selected = c.rank <= run.top_n
        feedback, roles = (
            ("Shortlisted for recruiter review.", []) if selected
            else generate_recruiter_feedback(c.matched_skills or [], [])
        )
        all_results.append(CandidateResultSchema(
            candidate_id=c.id,
            filename=c.filename,
            overall_score=c.overall_score,
            similarity_score=c.similarity_score,
            skill_score=c.skill_score,
            rank=c.rank,
            verdict=c.verdict,
            skill_gap=SkillGap(
                matched_skills=c.matched_skills or [],
                missing_skills=c.missing_skills or []
            ),
            explanation=c.explanation,
            resume_preview=c.resume_preview or "",
            stage=c.stage or "Shortlisted",
            notes=c.notes or "",
            selection_status="Shortlisted" if selected else "Not Selected",
            recruiter_feedback=feedback,
            suggested_roles=roles,
        ))
    
    return MatchResponse(
        run_id=run.id,
        job_title=run.job_title,
        total_candidates=run.total_candidates,
        top_n=min(run.top_n, len(all_results)),
        semantic_weight=run.semantic_weight,
        skill_weight=run.skill_weight,
        results=[candidate for candidate in all_results if candidate.rank <= run.top_n],
        all_results=all_results,
    )

@app.patch("/api/results/{result_id}/stage")
def update_candidate_stage(
    result_id: str,
    update: StageUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    cand = db.query(CandidateResult).filter(CandidateResult.id == result_id).first()
    if not cand:
        raise HTTPException(status_code=404, detail="Candidate result not found.")
    if current_user.role != "Admin" and cand.screening_run.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have access to this candidate.")
    
    previous_stage, previous_notes = cand.stage, cand.notes
    if update.stage is not None:
        cand.stage = update.stage
    if update.notes is not None:
        cand.notes = update.notes

    _audit(db, "candidate_updated", current_user, run_id=cand.run_id, candidate_result_id=cand.id,
           details={"previous_stage": previous_stage, "new_stage": cand.stage, "notes_changed": previous_notes != cand.notes})
    db.commit()
    db.refresh(cand)
    return {
        "candidate_id": cand.id,
        "stage": cand.stage,
        "notes": cand.notes
    }

@app.patch("/api/results/stage/bulk")
def update_candidate_stages(
    update: BulkStageUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    candidates = db.query(CandidateResult).filter(CandidateResult.id.in_(update.candidate_ids)).all()
    if not candidates:
        raise HTTPException(status_code=404, detail="No candidate results found.")
    if current_user.role != "Admin" and any(candidate.screening_run.user_id != current_user.id for candidate in candidates):
        raise HTTPException(status_code=403, detail="You do not have access to one or more candidates.")

    for candidate in candidates:
        previous_stage = candidate.stage
        candidate.stage = update.stage
        _audit(db, "candidate_bulk_stage_updated", current_user, run_id=candidate.run_id,
               candidate_result_id=candidate.id, details={"previous_stage": previous_stage, "new_stage": update.stage})
    db.commit()
    return {"updated": len(candidates), "stage": update.stage}


@app.get("/api/results/{result_id}/audit")
def candidate_audit(result_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    candidate = db.query(CandidateResult).filter(CandidateResult.id == result_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate result not found.")
    if current_user.role != "Admin" and candidate.screening_run.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have access to this candidate.")
    return [{
        "event_type": event.event_type,
        "details": event.details,
        "created_at": event.created_at.isoformat(),
        "user_id": event.user_id,
    } for event in db.query(AuditEvent).filter(AuditEvent.candidate_result_id == result_id).order_by(AuditEvent.created_at.desc()).all()]


@app.post("/api/results/{result_id}/interviews")
def schedule_interview(result_id: str, request: InterviewCreateRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    candidate = db.query(CandidateResult).filter(CandidateResult.id == result_id).first()
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate result not found.")
    if current_user.role != "Admin" and candidate.screening_run.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="You do not have access to this candidate.")
    email_draft = (
        f"Subject: {request.interview_type} invitation\n\n"
        f"Hello,\n\nWe would like to invite you to a {request.duration_minutes}-minute {request.interview_type} "
        f"on {request.scheduled_for.isoformat()}. {request.meeting_link}\n\nRegards,\n{current_user.full_name}"
    )
    event = InterviewEvent(candidate_result_id=candidate.id, created_by_user_id=current_user.id,
                           scheduled_for=request.scheduled_for, duration_minutes=request.duration_minutes,
                           interview_type=request.interview_type, meeting_link=request.meeting_link, email_draft=email_draft)
    db.add(event)
    _audit(db, "interview_scheduled", current_user, run_id=candidate.run_id, candidate_result_id=candidate.id,
           details={"scheduled_for": request.scheduled_for.isoformat(), "interview_type": request.interview_type})
    db.commit()
    return {"id": event.id, "email_draft": email_draft, "scheduled_for": event.scheduled_for.isoformat()}

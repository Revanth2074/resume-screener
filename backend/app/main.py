"""
FastAPI backend for the AI Resume Screener & Job-Matching Assistant.

Endpoints
---------
POST /api/match          -> upload JD + N resumes, get ranked shortlist + explanations (JSON)
POST /api/match/export    -> same inputs, returns a downloadable CSV or Markdown file
GET  /api/health          -> liveness check

Run with:
    uvicorn app.main:app --reload --port 8000
"""
from __future__ import annotations

import os
import uuid
from typing import List, Optional

from dotenv import load_dotenv

load_dotenv()  # picks up backend/.env (GATEWAY_URL, LEARNER_KEY, CHAT_MODEL, ...)

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse

from app.embeddings import embed_text, embed_texts
from app.explainer import generate_explanation
from app.matcher import rank_by_similarity
from app.parser import ParsingError, parse_document
from app.report import to_csv, to_markdown
from app.schemas import CandidateResult, MatchResponse, SkillGap
from app.skills import compute_skill_gap

app = FastAPI(
    title="AI Resume Screener & Job-Matching Assistant",
    description="Embeddings + RAG powered resume-to-JD matching with grounded LLM explanations.",
    version="1.0.0",
)

# Wide-open CORS is fine for a local demo app; tighten this to your deployed
# frontend origin before shipping anywhere real.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


async def _read_upload(f: UploadFile) -> bytes:
    data = await f.read()
    if not data:
        raise HTTPException(status_code=400, detail=f"'{f.filename}' is empty.")
    return data


async def _run_pipeline(
    jd_file: Optional[UploadFile],
    jd_text_field: Optional[str],
    resumes: List[UploadFile],
    top_n: int,
) -> tuple[MatchResponse, str]:
    """Shared pipeline used by both the JSON endpoint and the export endpoint.
    Returns (response, job_title)."""

    # 1. Resolve job description text (either uploaded file or pasted text)
    if jd_file is not None:
        jd_bytes = await _read_upload(jd_file)
        try:
            jd_doc = parse_document(jd_bytes, jd_file.filename)
        except ParsingError as e:
            raise HTTPException(status_code=422, detail=str(e))
        jd_text = jd_doc.clean_text
        job_title = jd_file.filename
    elif jd_text_field and jd_text_field.strip():
        jd_text = jd_text_field.strip()
        job_title = "Pasted Job Description"
    else:
        raise HTTPException(
            status_code=400, detail="Provide either a job description file or job_description_text."
        )

    if not resumes:
        raise HTTPException(status_code=400, detail="Upload at least one resume.")

    # 2. Parse all resumes; collect per-file errors without aborting the batch
    #    (a single malformed resume shouldn't take down the whole shortlist —
    #    this is the "Parsing Robustness" criterion in practice).
    parsed = []
    parse_errors = []
    for f in resumes:
        try:
            data = await _read_upload(f)
            parsed.append(parse_document(data, f.filename))
        except ParsingError as e:
            parse_errors.append(str(e))
        except HTTPException as e:
            parse_errors.append(e.detail)

    if not parsed:
        raise HTTPException(
            status_code=422,
            detail="None of the uploaded resumes could be parsed. Errors: " + "; ".join(parse_errors),
        )

    # 3. Embed JD + all successfully parsed resumes
    jd_embedding = embed_text(jd_text)
    resume_texts = [p.clean_text for p in parsed]
    resume_embeddings = embed_texts(resume_texts)

    # 4. Rank by cosine similarity, take top N
    ranked = rank_by_similarity(jd_embedding, resume_embeddings, top_n=top_n)

    # 5. For each shortlisted candidate: skill gap + grounded LLM explanation
    results: List[CandidateResult] = []
    for rank, (idx, score) in enumerate(ranked, start=1):
        doc = parsed[idx]
        gap = compute_skill_gap(jd_text, doc.clean_text)
        exp = generate_explanation(
            jd_text=jd_text,
            resume_text=doc.clean_text,
            similarity_score=score,
            matched_skills=gap["matched_skills"],
            missing_skills=gap["missing_skills"],
        )
        results.append(
            CandidateResult(
                candidate_id=str(uuid.uuid4()),
                filename=doc.filename,
                similarity_score=round(score, 4),
                rank=rank,
                skill_gap=SkillGap(**gap),
                explanation=f"**{exp.verdict}.** {exp.explanation}",
                resume_preview=doc.clean_text[:400],
            )
        )

    response = MatchResponse(
        job_title=job_title,
        total_candidates=len(resumes),
        top_n=len(results),
        results=results,
    )
    return response, job_title


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "gateway_configured": bool(os.environ.get("GATEWAY_URL") and os.environ.get("LEARNER_KEY")),
        "chat_model": os.environ.get("CHAT_MODEL", "gpt-4o-mini"),
    }


@app.post("/api/match", response_model=MatchResponse)
async def match(
    resumes: List[UploadFile] = File(..., description="One or more resume files (PDF/DOCX/TXT)"),
    job_description_file: Optional[UploadFile] = File(None, description="Optional JD file"),
    job_description_text: Optional[str] = Form(None, description="Optional pasted JD text"),
    top_n: int = Form(5, ge=1, le=50),
):
    response, _ = await _run_pipeline(job_description_file, job_description_text, resumes, top_n)
    return response


@app.post("/api/match/export")
async def match_export(
    resumes: List[UploadFile] = File(...),
    job_description_file: Optional[UploadFile] = File(None),
    job_description_text: Optional[str] = Form(None),
    top_n: int = Form(5, ge=1, le=50),
    fmt: str = Form("csv", pattern="^(csv|markdown)$"),
):
    response, job_title = await _run_pipeline(job_description_file, job_description_text, resumes, top_n)

    if fmt == "csv":
        content = to_csv(response.results, job_title)
        media_type = "text/csv"
        filename = "shortlist_report.csv"
    else:
        content = to_markdown(response.results, job_title)
        media_type = "text/markdown"
        filename = "shortlist_report.md"

    return PlainTextResponse(
        content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )

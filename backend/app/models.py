"""
SQLAlchemy ORM Data Models for Users, Job Descriptions, Screening Runs, and Candidate Results.
"""
import uuid
from datetime import datetime
# pyrefly: ignore [missing-import]
from sqlalchemy import Column, String, Text, Float, Integer, DateTime, ForeignKey, JSON
# pyrefly: ignore [missing-import]
from sqlalchemy.orm import relationship
from app.database import Base

def generate_uuid():
    return str(uuid.uuid4())

class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(50), default="Recruiter")
    created_at = Column(DateTime, default=datetime.utcnow)

    screening_runs = relationship("ScreeningRun", back_populates="user", cascade="all, delete-orphan")


class JobDescription(Base):
    __tablename__ = "job_descriptions"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    title = Column(String(255), nullable=False)
    raw_text = Column(Text, nullable=False)
    extracted_skills = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.utcnow)

    screening_runs = relationship("ScreeningRun", back_populates="job_description", cascade="all, delete-orphan")


class ScreeningRun(Base):
    __tablename__ = "screening_runs"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    job_id = Column(String(36), ForeignKey("job_descriptions.id", ondelete="CASCADE"), nullable=False)
    job_title = Column(String(255), default="Job Screening")
    semantic_weight = Column(Float, default=0.7)
    skill_weight = Column(Float, default=0.3)
    total_candidates = Column(Integer, default=0)
    top_n = Column(Integer, default=5)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="screening_runs")
    job_description = relationship("JobDescription", back_populates="screening_runs")
    results = relationship("CandidateResult", back_populates="screening_run", cascade="all, delete-orphan")


class CandidateResult(Base):
    __tablename__ = "candidate_results"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    run_id = Column(String(36), ForeignKey("screening_runs.id", ondelete="CASCADE"), nullable=False)
    filename = Column(String(255), nullable=False)
    rank = Column(Integer, nullable=False)
    overall_score = Column(Float, nullable=False)
    similarity_score = Column(Float, nullable=False)
    skill_score = Column(Float, nullable=False)
    verdict = Column(String(50), nullable=False)
    explanation = Column(Text, nullable=False)
    matched_skills = Column(JSON, default=list)
    missing_skills = Column(JSON, default=list)
    resume_preview = Column(Text, default="")
    stage = Column(String(50), default="Shortlisted")  # Shortlisted, Phone Screen, Tech Interview, Offer, Rejected
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

    screening_run = relationship("ScreeningRun", back_populates="results")


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    run_id = Column(String(36), ForeignKey("screening_runs.id", ondelete="CASCADE"), nullable=True)
    candidate_result_id = Column(String(36), ForeignKey("candidate_results.id", ondelete="CASCADE"), nullable=True)
    event_type = Column(String(80), nullable=False)
    details = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)


class CandidateFingerprint(Base):
    __tablename__ = "candidate_fingerprints"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    fingerprint = Column(String(64), unique=True, index=True, nullable=False)
    first_seen_at = Column(DateTime, default=datetime.utcnow)


class CandidateFingerprintLink(Base):
    __tablename__ = "candidate_fingerprint_links"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    fingerprint_id = Column(String(36), ForeignKey("candidate_fingerprints.id", ondelete="CASCADE"), nullable=False)
    candidate_result_id = Column(String(36), ForeignKey("candidate_results.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class InterviewEvent(Base):
    __tablename__ = "interview_events"

    id = Column(String(36), primary_key=True, default=generate_uuid)
    candidate_result_id = Column(String(36), ForeignKey("candidate_results.id", ondelete="CASCADE"), nullable=False)
    created_by_user_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    scheduled_for = Column(DateTime, nullable=False)
    duration_minutes = Column(Integer, default=45)
    interview_type = Column(String(100), default="Interview")
    meeting_link = Column(String(500), default="")
    email_draft = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow)

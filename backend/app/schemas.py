"""
Pydantic models shared across the API layer.
"""
from typing import List, Optional
from datetime import datetime
from pydantic import BaseModel, Field

# --- Auth Schemas ---
class UserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    role: Optional[str] = "Recruiter"

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# --- Matching & Results Schemas ---
class SkillGap(BaseModel):
    matched_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    extra_skills: List[str] = Field(default_factory=list)

class CandidateResultSchema(BaseModel):
    candidate_id: str
    filename: str
    overall_score: float = Field(..., description="Weighted overall score, 0-1")
    similarity_score: float = Field(..., description="Semantic cosine similarity score")
    skill_score: float = Field(..., description="Deterministic skill overlap ratio")
    rank: int
    verdict: str
    skill_gap: SkillGap
    explanation: str
    resume_preview: str
    stage: str = "Shortlisted"
    notes: Optional[str] = ""
    selection_status: str = "Shortlisted"
    recruiter_feedback: str = ""
    suggested_roles: List[str] = Field(default_factory=list)
    duplicate_candidate: bool = False

CandidateResult = CandidateResultSchema

class MatchResponse(BaseModel):
    run_id: Optional[str] = None
    job_title: Optional[str] = None
    total_candidates: int
    top_n: int
    semantic_weight: float = 0.7
    skill_weight: float = 0.3
    results: List[CandidateResultSchema]
    all_results: List[CandidateResultSchema] = Field(default_factory=list)

class StageUpdateRequest(BaseModel):
    stage: Optional[str] = None
    notes: Optional[str] = None

class BulkStageUpdateRequest(BaseModel):
    candidate_ids: List[str] = Field(min_length=1, max_length=50)
    stage: str = Field(min_length=1, max_length=50)

class InterviewCreateRequest(BaseModel):
    scheduled_for: datetime
    duration_minutes: int = Field(default=45, ge=15, le=240)
    interview_type: str = Field(default="Interview", min_length=1, max_length=100)
    meeting_link: str = ""

class JdAnalyzeResponse(BaseModel):
    job_title: str
    extracted_skills: List[str]
    suggested_weight_semantic: float = 0.7
    suggested_weight_skill: float = 0.3
    summary: str

class ErrorResponse(BaseModel):
    detail: str

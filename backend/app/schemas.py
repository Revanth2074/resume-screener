"""
Pydantic models shared across the API layer.
Keeping these in one place makes the FastAPI route signatures self-documenting
and gives the auto-generated OpenAPI docs (served at /docs) accurate schemas.
"""
from typing import List, Optional
from pydantic import BaseModel, Field


class SkillGap(BaseModel):
    matched_skills: List[str] = Field(default_factory=list)
    missing_skills: List[str] = Field(default_factory=list)
    extra_skills: List[str] = Field(
        default_factory=list,
        description="Skills the candidate has that the JD did not ask for (bonus context).",
    )


class CandidateResult(BaseModel):
    candidate_id: str
    filename: str
    similarity_score: float = Field(..., description="Cosine similarity, 0-1, higher is better")
    rank: int
    skill_gap: SkillGap
    explanation: str
    resume_preview: str = Field(..., description="First ~400 chars of extracted resume text")


class MatchResponse(BaseModel):
    job_title: Optional[str] = None
    total_candidates: int
    top_n: int
    results: List[CandidateResult]


class ErrorResponse(BaseModel):
    detail: str

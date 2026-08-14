"""
Exportable shortlist report generation (CSV and Markdown).
"""
from __future__ import annotations

import csv
import io
from typing import List

from app.schemas import CandidateResult


def to_csv(results: List[CandidateResult], job_title: str = "") -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Rank",
            "Candidate",
            "Similarity Score",
            "Verdict/Explanation",
            "Matched Skills",
            "Missing Skills",
        ]
    )
    for r in results:
        writer.writerow(
            [
                r.rank,
                r.filename,
                f"{r.similarity_score:.3f}",
                r.explanation,
                ", ".join(r.skill_gap.matched_skills),
                ", ".join(r.skill_gap.missing_skills),
            ]
        )
    return buf.getvalue()


def to_markdown(results: List[CandidateResult], job_title: str = "") -> str:
    lines = [f"# Shortlist Report{f' — {job_title}' if job_title else ''}", ""]
    lines.append(f"**Candidates shortlisted:** {len(results)}")
    lines.append("")
    lines.append("| Rank | Candidate | Score | Matched Skills | Missing Skills |")
    lines.append("|------|-----------|-------|-----------------|-----------------|")
    for r in results:
        lines.append(
            f"| {r.rank} | {r.filename} | {r.similarity_score:.3f} | "
            f"{', '.join(r.skill_gap.matched_skills) or '—'} | "
            f"{', '.join(r.skill_gap.missing_skills) or '—'} |"
        )
    lines.append("")
    lines.append("## Fit Explanations")
    for r in results:
        lines.append(f"### {r.rank}. {r.filename} (score {r.similarity_score:.3f})")
        lines.append(r.explanation)
        lines.append("")
    return "\n".join(lines)

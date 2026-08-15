# Genspark AI Prompt

Copy everything below into Genspark AI.

```text
Create a premium, modern 11-slide presentation titled “AI Resume Screener & Job-Matching Portal”. Audience: faculty judges and technical reviewers. Goal: make this project look like an explainable, production-minded AI hiring workflow, not a simple resume-ranking demo.

Visual style: dark navy/white with teal and electric-blue accent colors, clean SaaS dashboard aesthetic, minimal text, strong visual hierarchy, rounded cards, elegant icons. Use diagrams, flow arrows, small database/vector/AI icons, and realistic but fictional dashboard screenshots. Do not use stock photos of people as the main visual. Include speaker notes for every slide.

Slide 1 — Title
Title: AI Resume Screener & Job-Matching Portal
Subtitle: Explainable, privacy-aware candidate screening from intake to interview
Include: React + FastAPI + PostgreSQL + local embeddings + NVIDIA Nemotron

Slide 2 — Problem Statement
Show a recruiter overwhelmed by 100 resumes. State: manual screening is slow and inconsistent; keyword filters miss related experience; black-box AI rankings are hard to justify; rejected candidates disappear without feedback.

Slide 3 — Our Solution
Show one sentence: “A recruiter-controlled workspace that ranks, explains, records, and tracks every candidate.”
Show four value blocks: faster shortlist, transparent evidence, all-candidate feedback, secure audit trail.

Slide 4 — End-to-End Flow Architecture
Create this horizontal flow exactly:
Sign in → Upload Job Description + Resume Batch → Parse PDF/DOCX/TXT/MD → Redact email/phone/URLs → Local embeddings + skill extraction → Weighted ranking + must-have checks → Top-N shortlist + grounded Nemotron explanations → All-candidates feedback + suggested roles → PostgreSQL history/audit/pipeline.
Show React frontend above, FastAPI orchestration in the middle, PostgreSQL below.

Slide 5 — Hybrid Matching Engine
Explain formula: Overall Score = semantic similarity weight × local embedding similarity + skill weight × deterministic skill overlap.
Show that recruiter can adjust weights, top N, must-have skills, and a minimum score. Emphasize: “LLM explains; deterministic logic ranks.”

Slide 6 — Product Walkthrough: Recruiter Pages
Show a dashboard mockup with labelled mini-panels: Screener & Matcher, JD Analyzer, side-by-side Candidate Compare, Candidate Detail + Notes, Pipeline Kanban, Analytics, History, Settings.
Use short labels only.

Slide 7 — The Differentiator: All Candidates, Not Only Top N
Create a comparison: typical system = top 10 visible, 90 resumes disappear. Our system = top 10 shortlist plus all remaining candidates with transparent non-selection feedback, transferable skills, alternative role recommendations, and duplicate-resume flag.
This should be the strongest visual slide.

Slide 8 — Trust, Privacy, and Governance
Four cards: JWT role-aware access; PII redaction before AI/scoring; audit logs for stage/note/screening actions; PostgreSQL persistence and duplicate fingerprints.
State clearly: recruiters make final decisions; the AI provides evidence.

Slide 9 — Trade-offs and Engineering Decisions
Use a concise table: local MiniLM embeddings = private/free/reproducible but less domain-tuned; deterministic taxonomy = explainable but requires updates; Nemotron explanations = human-friendly but never controls ranking; PostgreSQL = auditability but operational setup; PII regex redaction = practical baseline but production needs stronger NER/policy controls.

Slide 10 — Technology Stack and Current Features
React + Vite, FastAPI + Pydantic, SQLAlchemy + PostgreSQL, Sentence-Transformers all-MiniLM-L6-v2, OpenRouter NVIDIA Nemotron 3 Nano, PDF/DOCX parsing. Features: auth, scoring, exports, pipeline, analytics, all candidates, history, audit, duplicate detection, interview invitation drafts.

Slide 11 — Closing / Demo Outcome
Title: “From Resume Pile to Explainable Hiring Workflow”
Show outcomes: faster first-pass review, recruiter control, every candidate accounted for, auditable action history. Closing quote: “The system does not hire people; it helps recruiters make faster, better-supported decisions.”

Use accurate technical wording. Avoid claiming that the application sends email or creates external calendar events; it currently stores interview schedules and generates invitation drafts. Add a final appendix note: future integrations include Outlook/Google Calendar, pgvector, stronger PII anonymisation, and fairness evaluation.
```

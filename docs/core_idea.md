# AI Resume Screener — Presentation Notes

Use this document as the speaker script for a 7–10 minute presentation. The strongest story is: **we do not replace recruiters; we make the first screening round faster, explainable, private-aware, and auditable.**

## 1. Problem statement

Recruiters may receive tens or hundreds of resumes for one role. Manual screening is slow, inconsistent, and difficult to explain later. A keyword-only filter misses candidates with equivalent wording; an opaque AI score is risky because recruiters cannot see why a candidate was selected or rejected.

This project solves that problem by processing a batch of resumes against one job description, producing a ranked shortlist and preserving feedback for **every** candidate. It combines local semantic matching, deterministic skills logic, and grounded AI explanations. The recruiter remains the decision maker.

## 2. Solution in one sentence

The AI Resume Screener is a React + FastAPI + PostgreSQL hiring workspace that securely ranks resumes, explains the evidence behind each result, and tracks candidates from shortlist to interview.

## 3. End-to-end flow

1. The recruiter signs in; the JWT identifies the user and role.
2. The recruiter pastes or uploads a job description and uploads a batch of PDF, DOCX, TXT, or Markdown resumes.
3. The backend extracts clean text. A bad file is reported without failing the full batch.
4. Email addresses, phone numbers, and URLs are redacted before semantic scoring or external AI calls.
5. A local Sentence-Transformers model converts the JD and resumes to embeddings.
6. The skill engine deterministically finds known skills, aliases, matched skills, missing skills, and extra skills.
7. The matcher computes the weighted score: semantic similarity plus skill-overlap ratio.
8. Recruiter controls can add must-have skills and a minimum score before the shortlist is selected.
9. The top candidates receive a grounded Nemotron explanation. All other candidates remain visible with a transparent non-selection reason and alternative role recommendations.
10. The system persists the run, results, duplicate fingerprints, notes, stages, and audit events to PostgreSQL.

## 4. Architecture explanation

| Component | What it does | Why it matters |
| --- | --- | --- |
| React + Vite frontend | Provides intake, shortlist, pipeline, analytics, all-candidates, history, settings, and authentication screens | Fast, clear recruiter experience |
| FastAPI backend | Validates requests, orchestrates processing, exposes REST APIs | Typed, testable, easy to demo in Swagger |
| Parser | Extracts text from PDF/DOCX/TXT/MD | Supports real recruiter input formats |
| Local embeddings | Creates semantic vectors with `all-MiniLM-L6-v2` | Private-aware, reproducible, zero per-resume embedding cost |
| Skills taxonomy | Regex and alias matching for explicit skills | Explainable facts; an LLM cannot invent skill matches |
| Nemotron through OpenRouter | Writes grounded fit explanations | Adds natural language without controlling ranking |
| PostgreSQL + SQLAlchemy | Stores users, runs, results, audit logs, interview events, and fingerprints | Enables history, access control, accountability, and scale |

## 5. How each page works

### Screener & Matcher

This is the operating page. A recruiter adds the JD and resume files, chooses the top-N value, adjusts the semantic/skill weighting, optionally enters must-have skills, and sets a minimum acceptable score. Clicking **Run Candidate Matching** starts parsing, embedding, scoring, persistence, and explanation generation.

The shortlist cards display overall score, semantic score, skill score, matched skills, missing skills, fit explanation, notes, and pipeline stage. Recruiters can filter cards, compare up to three candidates, export reports, or move selected candidates in bulk.

### JD Requirement Analyzer

This modal reads the JD and extracts skills from the project’s deterministic taxonomy. It helps recruiters discover which requirements the system will evaluate before they screen a batch.

### Candidate Comparison

This modal places up to three shortlisted candidates side by side. It is useful when the scores are close: recruiters can compare skill gaps and explanations rather than trusting one number.

### Candidate Detail and Notes

The detail drawer shows the score breakdown, grounded explanation, parsed-text preview, pipeline stage, and recruiter notes. Saving a note or moving a stage creates an audit event with the user, old/new stage, and timestamp.

### Pipeline

The Kanban board tracks candidates through Shortlisted, Phone Screen, Technical Interview, Offer Extended, and Rejected. It is not only visual: stage changes persist in PostgreSQL, so a recruiter can reload the run later.

### Analytics & Insights

This page summarizes average fit, semantic score, skill overlap, top score, most common matched skills, and the most common missing skills. The key insight for a hiring manager is whether the whole applicant pool lacks a particular requirement.

### All Candidates

This page is the differentiator. It contains every successfully parsed resume, not only the selected top-N. Non-selected candidates show their score, a clear reason they missed the cutoff, transferable strengths, suggested alternative roles, and a duplicate-resume warning when applicable. This removes the “black box rejection” problem.

### Saved History

Previous screening runs are stored in PostgreSQL and can be searched and loaded. Admins can see all runs; Recruiters and Hiring Managers are restricted to their own records.

### Settings

Shows health information: database mode, embedding model, and whether the AI explanation provider is configured. This is useful for a live demo because it proves the system is actually connected.

## 6. Why this project is unique

1. **Hybrid intelligence, not blind AI:** semantic embeddings understand related wording, while deterministic skills provide verifiable evidence.
2. **Every candidate is accounted for:** the project keeps a top-N shortlist *and* an all-candidates review with alternative-role feedback.
3. **Privacy-aware by design:** contact information is redacted before scoring or cloud-model prompts.
4. **Recruiter-controlled:** top-N, score weights, must-have skills, and score threshold are configurable.
5. **Operational, not a notebook:** authentication, PostgreSQL history, pipeline stages, exports, notes, duplicate checks, audit events, and interview invitation drafts make it a workflow tool.
6. **Resilient:** matching works offline with local embeddings and deterministic explanations if the AI provider is unavailable.

## 7. Trade-offs to explain honestly

| Design choice | Benefit | Trade-off / mitigation |
| --- | --- | --- |
| Local `all-MiniLM-L6-v2` embeddings | Fast, private-aware, no embedding API bill | Less domain-specific than a premium embedding model; can later swap to a stronger model or fine-tune |
| Fixed skill taxonomy | Deterministic and explainable | Does not know every niche tool; aliases can be extended per domain |
| Nemotron only explains results | Prevents AI hallucination from affecting ranking | Explanations are limited by parsed text; the system explicitly tells the model to respect computed facts |
| Top-N shortlist | Focuses recruiter time | Can hide near-misses; solved by All Candidates page and configurable thresholds |
| PII redaction | Reduces unnecessary data exposure | Regex cannot remove every identifier; production should add named-entity redaction and formal data-retention policy |
| PostgreSQL persistence | Auditability and history | Requires credentials and database operations; SQLite fallback exists for local demos |
| Internal interview event + email draft | Useful without vendor lock-in | It does not send mail or create Google/Outlook events until credentials and provider consent are added |

## 8. Live demo script

1. Start on the login page and sign in as Recruiter.
2. Open Settings for five seconds: point out PostgreSQL and Nemotron/provider status.
3. Go to Screener. Paste a Python/FastAPI JD, upload 5–20 varied resumes, set Top N to 3 or 5, and add `python, fastapi` as must-have skills.
4. Run matching. Explain the semantic/skill weighting while the results load.
5. Open one shortlisted candidate: point out matched skills, missing skills, explanation, and notes.
6. Compare two candidates side by side.
7. Move one candidate to Phone Screen, then mention that the action is persisted and audited.
8. Open All Candidates. This is the key moment: show a non-selected candidate’s alternative-role suggestion.
9. Open Analytics: explain the pool-wide skill gap.
10. Open History and reload the saved run to prove persistence.

## 9. Closing statement

“Our system does not make a hiring decision. It turns an unstructured resume pile into an explainable, auditable recruiter workspace. The recruiter gets faster decisions, every candidate gets a visible outcome, and the organization gets evidence for why each action happened.”

## 10. Likely questions and strong answers

**Why not let the LLM rank candidates?**

Because ranking must be reproducible and auditable. The project uses numeric embeddings and deterministic skills for the score; the LLM only explains the evidence.

**What happens if Nemotron/OpenRouter is unavailable?**

The pipeline still completes. It uses a deterministic explanation template, so the core matching workflow is not dependent on an API.

**How do you reduce bias?**

The system redacts contact identifiers before model processing, limits the AI to evidence-grounded explanation, exposes the score inputs, and keeps an audit trail. A production version would add stronger NER-based anonymisation and periodic fairness evaluation.

**Can this scale?**

Yes. The current implementation is ideal for batch screening. At larger scale, persist embeddings and use pgvector/FAISS for candidate retrieval while retaining the same API and scoring logic.

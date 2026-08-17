# AI Resume Screener & Job-Matching Portal

A full-stack candidate-screening application that ranks batches of resumes against a job description, explains each match, and keeps an actionable recruitment pipeline.

![Architecture](docs/ai_resume_scanner_architecture.png)

## What it does

- Accepts job descriptions and resumes in PDF, DOCX, TXT, or Markdown format.
- Uses local Sentence-Transformers embeddings plus deterministic skill overlap for configurable weighted ranking.
- Shows matched, missing, and extra skills with grounded fit explanations.
- Exports a shortlist as CSV or Markdown.
- Saves screening runs, job descriptions, and candidates to PostgreSQL, with a SQLite fallback for local development.
- Supports registration/login, screening history, candidate notes, and pipeline stages: Shortlisted, Phone Screen, Technical Interview, Offer, and Rejected.
- Includes a JD skill analyzer, side-by-side candidate comparison, result filters, analytics, and light/dark themes.
- Keeps both the shortlist and the complete candidate set: non-selected candidates receive a transparent reason and suggested alternative roles.
- Protects screening data with JWT authentication, role-aware access, audit events, duplicate-resume fingerprints, and PII redaction before scoring or AI calls.

## Architecture

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React 18 + Vite | Intake, results, comparison, pipeline, analytics, history, and settings UI |
| API | FastAPI + Pydantic | Authentication, matching, exports, history, and candidate-stage endpoints |
| Ranking | Sentence-Transformers + NumPy | Semantic similarity and weighted candidate ranking |
| Skills | Curated taxonomy + regex | Deterministic skill extraction and gap calculation |
| Explanations | Local RAG + OpenAI-compatible gateway (optional) | Retrieves relevant JD/resume passages for grounded candidate-fit explanations, with an offline fallback |
| Storage | SQLAlchemy + PostgreSQL / SQLite | Users, job descriptions, screening runs, and candidate results |

### Matching formula

`overall score = semantic weight × embedding similarity + skill weight × skill-overlap ratio`

The UI defaults to 70% semantic similarity and 30% skill overlap. Adjusting one slider automatically keeps the total at 100%.

## Presentation-ready workflow

The project is designed to demonstrate a complete, explainable hiring workflow—not just a score.

```mermaid
flowchart LR
    A[Recruiter signs in] --> B[Paste/upload JD and upload resumes]
    B --> C[Parse PDF, DOCX, TXT or MD]
    C --> D[Redact email, phone and URLs for scoring]
    D --> E[Local embeddings + deterministic skill extraction]
    E --> F[Weighted rank and configurable must-have checks]
    E --> R[Local RAG retrieves relevant JD and resume passages]
    F --> G[Top-N shortlist + grounded Nemotron explanations]
    R --> G
    F --> H[All Candidates: non-selection feedback and role suggestions]
    G --> I[Pipeline, notes, exports and interview draft]
    H --> I
    I --> J[(PostgreSQL: runs, candidates, audit events, fingerprints)]
```

For Monday’s presentation, use [Presentation notes](docs/PRESENTATION_NOTES.md) for the full speaking script and [Genspark prompt](docs/GENSPARK_PROMPT.md) to generate the deck.

## Run locally

### Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The app uses PostgreSQL when `DATABASE_URL` is configured. For local development it falls back to `backend/resume_screener.db`; set `DATABASE_REQUIRED=true` in a deployed environment to fail fast if PostgreSQL is unavailable.

First launch downloads the `all-MiniLM-L6-v2` embedding model (about 90 MB).

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`). The dev server proxies `/api` requests to FastAPI on port 8000.

## Configuration

Create `backend/.env` for any settings you need:

```dotenv
# Optional: uses SQLite automatically when this is absent or unreachable.
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/resume_screener

# Required in production: set a long, random value.
JWT_SECRET=replace-with-a-long-random-secret

# Optional: enables AI-generated explanations. The app uses an offline template if omitted.
LLM_PROVIDER=openrouter
OPENROUTER_API_KEY=your-openrouter-key
OPENROUTER_MODEL=nvidia/nemotron-3-nano-30b-a3b:free
CHAT_TEMPERATURE=0.2
```

For local demos, use `recruiter@company.com` / `admin123` or `admin@company.com` / the `DEMO_ADMIN_PASSWORD` value. Change or remove these seeded accounts before any shared deployment.

### Start PostgreSQL with Docker

The repository includes a local PostgreSQL service. Change the sample password in `docker-compose.yml` before using it outside development.

```powershell
docker compose up -d postgres
Copy-Item backend/.env.example backend/.env
```

Then set `DATABASE_URL` in `backend/.env` to the value from the example file, start the backend, and verify `database: PostgreSQL` at `/api/health`.

## API

FastAPI provides interactive API documentation at `http://localhost:8000/docs`.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Check API, database mode, and explanation-gateway status |
| `POST` | `/api/auth/register` | Register and receive a JWT |
| `POST` | `/api/auth/login` | Sign in and receive a JWT |
| `GET` | `/api/auth/me` | Read the signed-in user |
| `POST` | `/api/analyze-jd` | Extract skills from pasted or uploaded JD content |
| `POST` | `/api/match` | Screen resumes and save a screening run |
| `POST` | `/api/match/export` | Screen resumes and download CSV or Markdown |
| `GET` | `/api/runs` | List saved screening runs |
| `GET` | `/api/runs/{run_id}` | Load a saved run and candidates |
| `PATCH` | `/api/results/{result_id}/stage` | Update a candidate’s pipeline stage and notes |
| `PATCH` | `/api/results/stage/bulk` | Move up to 50 selected candidates to one pipeline stage |
| `GET` | `/api/results/{result_id}/audit` | View a candidate’s audit trail |
| `POST` | `/api/results/{result_id}/interviews` | Save an interview schedule and generate an invitation draft |

`/api/match` and `/api/match/export` use multipart form data. Send repeatable `resumes`, a `job_description_file` or `job_description_text`, `top_n`, `semantic_weight`, and `skill_weight`. Export also accepts `fmt=csv` or `fmt=markdown`.

## Project structure

```text
resume-screener/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI routes and screening orchestration
│   │   ├── auth.py          # JWT and password hashing
│   │   ├── database.py      # PostgreSQL with SQLite fallback
│   │   ├── models.py        # SQLAlchemy persistence models
│   │   ├── embeddings.py    # Local embedding generation
│   │   ├── matcher.py       # Weighted ranking
│   │   ├── parser.py        # PDF/DOCX/TXT parsing
│   │   ├── skills.py        # Skill taxonomy and gap analysis
│   │   ├── explainer.py     # Grounded explanation generation
│   │   └── report.py        # CSV/Markdown export
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── App.jsx
│       └── components/      # Auth, pipeline, analytics, history, and modals
└── docs/
    └── architecture.jpg
```

## Verification

The repository includes a basic API smoke-test script:

```powershell
cd backend
python test_api.py
```

## Extending the matcher

- Add domain-specific skills and aliases in `backend/app/skills.py`.
- Change the embedding model in `backend/app/embeddings.py` to trade speed for accuracy.
- Replace the explanation gateway implementation in `backend/app/explainer.py` without changing the ranking pipeline.
- Move to a managed PostgreSQL database and restrict CORS before production deployment.

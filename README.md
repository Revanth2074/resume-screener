# AI Resume Screener & Job-Matching Assistant

Full-stack app: upload a job description + a batch of resumes (PDF/DOCX/TXT), get a
ranked shortlist with grounded, plain-language fit explanations and matched/missing
skill breakdowns — exportable as CSV or Markdown.

```
resume-screener/
├── backend/                # FastAPI (Python)
│   ├── app/
│   │   ├── main.py         # API routes, orchestrates the pipeline
│   │   ├── parser.py       # PDF/DOCX/TXT -> clean text
│   │   ├── embeddings.py   # sentence-transformers embedding generation
│   │   ├── matcher.py      # cosine similarity + ranking
│   │   ├── skills.py       # deterministic skill-gap extraction (taxonomy)
│   │   ├── explainer.py    # Claude-grounded fit explanation (+ offline fallback)
│   │   ├── report.py       # CSV / Markdown export
│   │   └── schemas.py      # Pydantic request/response models
│   ├── requirements.txt
│   └── .env.example
└── frontend/                # React + Vite
    └── src/
        ├── App.jsx          # intake form + results
        ├── components/ResultCard.jsx
        └── styles.css
```

## Architecture — how this maps to the PRD

| PRD step | Implementation |
|---|---|
| Parse Documents | `parser.py` — `pdfplumber` (primary) + `pypdf` (fallback) for PDFs, `python-docx` for DOCX. Per-file errors are collected, not fatal, so one bad file doesn't kill the batch. |
| Embed | `embeddings.py` — local `sentence-transformers` (`all-MiniLM-L6-v2`), L2-normalized so cosine similarity is a plain dot product. No external API key needed for this step, which keeps ranking reproducible and free to run at scale. |
| Match / Rank | `matcher.py` — vectorized cosine similarity between the JD embedding and every resume embedding, sorted descending, sliced to top-N. |
| Explain (grounded) | `explainer.py` — this is the RAG-flavored piece: the JD text, resume text, and a **pre-computed, deterministic** skill-gap list are all injected into the prompt as context, and the model is instructed not to contradict the numbers — only to explain them in plain language. Calls an OpenAI-compatible chat gateway (see below). If the gateway isn't configured, or the call fails, it falls back to a deterministic template explanation so the app still works end-to-end offline. |
| Skill-Gap Identification | `skills.py` — a curated skill taxonomy + alias map, matched via word-boundary regex against both JD and resume text, then set-compared (`matched = JD ∩ resume`, `missing = JD − resume`). This is deterministic on purpose: the LLM explains the gap, it doesn't invent it. |
| Report | `report.py` + `/api/match/export` — CSV or Markdown, downloadable from the UI. |

### Why embeddings are local but explanations use an LLM
Two different jobs, two different tools: retrieval/ranking is a numeric problem best
solved by a fast, deterministic embedding model; explanation is a language problem
best solved by an LLM — but only once it's grounded in retrieved facts (JD text,
resume text, and the deterministic skill list), which is the essence of a RAG
pattern even without a vector database in front of the LLM call itself.

## Running it

### 1. Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env   # add your gateway credentials to enable LLM explanations
uvicorn app.main:app --reload --port 8000
```
First run will download the `all-MiniLM-L6-v2` embedding model (~90MB) automatically.

`.env` expects an OpenAI-compatible chat gateway:
```dotenv
GATEWAY_URL=https://keygateway1.arshnivlabs.com
LEARNER_KEY=your-learner-key-here
CHAT_MODEL=gpt-4o-mini
CHAT_TEMPERATURE=0.2
```
The backend POSTs to `{GATEWAY_URL}/v1/chat/completions` with
`Authorization: Bearer {LEARNER_KEY}` and a standard chat-completions body
(`model`, `temperature`, `messages`), then parses `choices[0].message.content`
as JSON. If your gateway's route or auth header differs, that request is
built in one place — `_call_gateway()` in `app/explainer.py`.

Without `GATEWAY_URL`/`LEARNER_KEY` set, the app still runs completely —
explanations fall back to a clear deterministic template so you can
demo/grade the full pipeline offline.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```
Open the printed local URL (default `http://localhost:5173`). The Vite dev server
proxies `/api/*` to the backend on port 8000 (see `vite.config.js`).

### 3. Try it
- Paste a job description (or upload one).
- Drag in a handful of resumes (PDF/DOCX/TXT).
- Set "Shortlist top" (default 5) and click **Run matching**.
- Review the ranked cards, then **Export CSV** or **Export Markdown**.

## API reference (also see `/docs` for interactive Swagger UI once the backend is running)

- `POST /api/match` — multipart form: `resumes` (files, repeatable), either
  `job_description_file` or `job_description_text`, `top_n` (int). Returns JSON.
- `POST /api/match/export` — same inputs plus `fmt` = `csv` | `markdown`. Returns a
  downloadable file.
- `GET /api/health` — liveness check, also reports whether an Anthropic key is configured.

## Extending it
- **Skill taxonomy**: add entries to `ALIASES` in `backend/app/skills.py` for your domain.
- **Swap embedding model**: change `_MODEL_NAME` in `embeddings.py` (any Sentence-Transformers model works, e.g. a larger `all-mpnet-base-v2` for higher accuracy at more compute cost).
- **Swap explanation LLM/gateway**: `explainer.py` isolates the HTTP call behind `_call_gateway()` — point it at a different OpenAI-compatible endpoint, or a native provider SDK, by changing that one function's body. Everything else (grounding, prompting, fallback) is unaffected.
- **Persistent storage / vector DB**: current version embeds on-demand per request, which is fine for batch screening runs. For a standing candidate database, swap `matcher.py`'s in-memory dot product for a vector store (e.g. Chroma, FAISS index on disk, pgvector) without touching any other module.

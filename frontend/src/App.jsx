import React, { useState, useRef } from "react";
import ResultCard from "./components/ResultCard.jsx";

const API_BASE = "/api";

export default function App() {
  const [jdMode, setJdMode] = useState("paste"); // "paste" | "file"
  const [jdText, setJdText] = useState("");
  const [jdFile, setJdFile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [topN, setTopN] = useState(5);
  const [dragActive, setDragActive] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [response, setResponse] = useState(null);

  const resumeInputRef = useRef(null);

  function handleResumeFiles(fileList) {
    setResumes((prev) => {
      const existingNames = new Set(prev.map((f) => f.name));
      const additions = Array.from(fileList).filter((f) => !existingNames.has(f.name));
      return [...prev, ...additions];
    });
  }

  function removeResume(name) {
    setResumes((prev) => prev.filter((f) => f.name !== name));
  }

  function buildFormData(extra = {}) {
    const fd = new FormData();
    resumes.forEach((f) => fd.append("resumes", f));
    if (jdMode === "file" && jdFile) {
      fd.append("job_description_file", jdFile);
    } else {
      fd.append("job_description_text", jdText);
    }
    fd.append("top_n", String(topN));
    Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
    return fd;
  }

  async function runMatch() {
    setError("");
    if (resumes.length === 0) {
      setError("Upload at least one resume (PDF, DOCX, or TXT).");
      return;
    }
    if (jdMode === "paste" && !jdText.trim()) {
      setError("Paste a job description, or switch to file upload.");
      return;
    }
    if (jdMode === "file" && !jdFile) {
      setError("Upload a job description file, or switch to paste text.");
      return;
    }

    setLoading(true);
    setResponse(null);
    try {
      const res = await fetch(`${API_BASE}/match`, {
        method: "POST",
        body: buildFormData(),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Request failed (${res.status})`);
      }
      const data = await res.json();
      setResponse(data);
    } catch (e) {
      setError(e.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function exportReport(fmt) {
    setError("");
    try {
      const res = await fetch(`${API_BASE}/match/export`, {
        method: "POST",
        body: buildFormData({ fmt }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Export failed (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fmt === "csv" ? "shortlist_report.csv" : "shortlist_report.md";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message || "Export failed.");
    }
  }

  return (
    <div className="app-shell">
      <header className="masthead">
        <div>
          <div className="kicker">Embeddings + RAG · Candidate Shortlisting</div>
          <h1>AI Resume Screener &amp; Job-Matching Assistant</h1>
        </div>
      </header>

      <section className="intake">
        <h2>1. Set up the search</h2>
        <p className="hint">
          Provide a job description and a batch of resumes. Candidates are ranked by
          embedding similarity, then each shortlisted match gets a grounded explanation
          of fit and a matched/missing skill breakdown.
        </p>

        <div className="field-row">
          <div className="field">
            <label>Job description</label>
            <div className="jd-toggle">
              <button
                type="button"
                className={jdMode === "paste" ? "active" : ""}
                onClick={() => setJdMode("paste")}
              >
                Paste text
              </button>
              <button
                type="button"
                className={jdMode === "file" ? "active" : ""}
                onClick={() => setJdMode("file")}
              >
                Upload file
              </button>
            </div>
            {jdMode === "paste" ? (
              <textarea
                placeholder="Paste the job description here…"
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
              />
            ) : (
              <label className="dropzone" style={{ minHeight: 100 }}>
                {jdFile ? jdFile.name : "Click to choose a .pdf / .docx / .txt job description"}
                <input
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  style={{ display: "none" }}
                  onChange={(e) => setJdFile(e.target.files?.[0] || null)}
                />
              </label>
            )}
          </div>

          <div className="field">
            <label>Resumes ({resumes.length} added)</label>
            <label
              className={`dropzone ${dragActive ? "drag" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                handleResumeFiles(e.dataTransfer.files);
              }}
            >
              {resumes.length === 0 ? (
                <>Drag &amp; drop resumes here, or click to browse (PDF / DOCX / TXT)</>
              ) : (
                <div className="files-list">
                  {resumes.map((f) => (
                    <div key={f.name} style={{ display: "flex", justifyContent: "space-between", padding: "3px 0" }}>
                      <span>{f.name}</span>
                      <span
                        style={{ cursor: "pointer", color: "var(--clay)" }}
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); removeResume(f.name); }}
                      >
                        ✕
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <input
                ref={resumeInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.md"
                style={{ display: "none" }}
                onChange={(e) => handleResumeFiles(e.target.files)}
              />
            </label>
          </div>
        </div>

        <div className="controls-row">
          <div className="topn-field">
            <label style={{ margin: 0 }}>Shortlist top</label>
            <input
              type="number"
              min={1}
              max={50}
              value={topN}
              onChange={(e) => setTopN(Number(e.target.value) || 1)}
            />
            <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>of {resumes.length} candidates</span>
          </div>
          <button className="run-btn" onClick={runMatch} disabled={loading}>
            {loading ? "Matching…" : "Run matching"}
          </button>
        </div>
      </section>

      {error && <div className="error-banner">{error}</div>}

      {loading && (
        <div className="spinner-row">
          <div className="spinner" />
          Embedding resumes, ranking against the job description, and drafting explanations…
        </div>
      )}

      {response && (
        <section>
          <div className="results-header">
            <h2>2. Shortlist — {response.top_n} of {response.total_candidates} candidates</h2>
            <div className="export-buttons">
              <button onClick={() => exportReport("csv")}>Export CSV</button>
              <button onClick={() => exportReport("markdown")}>Export Markdown</button>
            </div>
          </div>
          <div className="card-stack">
            {response.results.map((r) => (
              <ResultCard key={r.candidate_id} result={r} />
            ))}
          </div>
        </section>
      )}

      {!response && !loading && (
        <div className="empty-state">No results yet — set up a search above and run matching.</div>
      )}

      <footer className="note">
        Backend: FastAPI · Local sentence-transformer embeddings for ranking · gpt-4o-mini
        (via gateway) for grounded fit explanations (falls back to deterministic explanations
        if the gateway isn't configured).
      </footer>
    </div>
  );
}

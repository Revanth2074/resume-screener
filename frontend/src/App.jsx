import React, { useState, useEffect, useRef } from "react";

import Header from "./components/Header.jsx";
import AuthModal from "./components/AuthModal.jsx";
import JdAnalyzerModal from "./components/JdAnalyzerModal.jsx";
import CompareModal from "./components/CompareModal.jsx";
import PipelineView from "./components/PipelineView.jsx";
import AnalyticsView from "./components/AnalyticsView.jsx";
import AllCandidatesView from "./components/AllCandidatesView.jsx";
import HistoryView from "./components/HistoryView.jsx";
import SettingsView from "./components/SettingsView.jsx";
import CandidateModal from "./components/CandidateModal.jsx";
import ResultCard from "./components/ResultCard.jsx";
import Toast from "./components/Toast.jsx";

const API_BASE = "/api";

export default function App() {
  // Navigation & Theme State
  const [activeTab, setActiveTab] = useState("screener");
  const [theme, setTheme] = useState(() => localStorage.getItem("screener_theme") || "light");
  const [dbStatus, setDbStatus] = useState("");

  // Auth State
  const [user, setUser] = useState(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Screener Intake State
  const [jdMode, setJdMode] = useState("paste"); // "paste" | "file"
  const [jdText, setJdText] = useState("");
  const [jdFile, setJdFile] = useState(null);
  const [resumes, setResumes] = useState([]);
  const [topN, setTopN] = useState(5);
  const [dragActive, setDragActive] = useState(false);

  // Custom Weighting Sliders
  const [semanticWeight, setSemanticWeight] = useState(0.7);
  const [skillWeight, setSkillWeight] = useState(0.3);
  const [requiredSkills, setRequiredSkills] = useState("");
  const [minimumScore, setMinimumScore] = useState(0);

  // Filter & Candidate State
  const [minScoreFilter, setMinScoreFilter] = useState(0);
  const [verdictFilter, setVerdictFilter] = useState("all");
  const [selectedCompareIds, setSelectedCompareIds] = useState([]);

  // Modals & Drawers
  const [isJdAnalyzerOpen, setIsJdAnalyzerOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [activeCandidateModal, setActiveCandidateModal] = useState(null);

  // Execution & Notifications
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [response, setResponse] = useState(null);
  const [toast, setToast] = useState(null);

  const resumeInputRef = useRef(null);

  // Load Theme & Auth on initial render
  useEffect(() => {
    document.body.className = theme === "dark" ? "dark-theme" : "";
    localStorage.setItem("screener_theme", theme);
  }, [theme]);

  useEffect(() => {
    checkHealth();
    checkAuthSession();
  }, []);

  async function checkHealth() {
    try {
      const res = await fetch(`${API_BASE}/health`);
      const data = await res.json();
      setDbStatus(data.database || "Online");
    } catch (e) {
      setDbStatus("Offline");
    }
  }

  async function checkAuthSession() {
    const token = localStorage.getItem("screener_token");
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
      } else {
        localStorage.removeItem("screener_token");
      }
    } catch (e) {
      // Offline auth silent fallback
    }
  }

  function showToast(message, type = "info") {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }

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
    fd.append("semantic_weight", String(semanticWeight));
    fd.append("skill_weight", String(skillWeight));
    fd.append("required_skills", requiredSkills);
    fd.append("minimum_score", String(minimumScore / 100));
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
    setSelectedCompareIds([]);

    const headers = {};
    const token = localStorage.getItem("screener_token");
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const res = await fetch(`${API_BASE}/match`, {
        method: "POST",
        headers,
        body: buildFormData(),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody.detail || `Request failed (${res.status})`);
      }
      const data = await res.json();
      setResponse(data);
      showToast(`Successfully matched ${data.results.length} candidate shortlist! Saved to PostgreSQL database.`, "success");
    } catch (e) {
      setError(e.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function exportReport(fmt) {
    setError("");
    try {
      const headers = {};
      const token = localStorage.getItem("screener_token");
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/match/export`, {
        method: "POST",
        headers,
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
      showToast(`Exported report as ${fmt.toUpperCase()}`, "success");
    } catch (e) {
      setError(e.message || "Export failed.");
    }
  }

  async function handleUpdateCandidateStage(candidateId, newStage, newNotes) {
    if (!response) return;
    try {
      const res = await fetch(`${API_BASE}/results/${candidateId}/stage`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(localStorage.getItem("screener_token") ? { Authorization: `Bearer ${localStorage.getItem("screener_token")}` } : {}),
        },
        body: JSON.stringify({ stage: newStage, notes: newNotes }),
      });
      if (!res.ok) throw new Error("Could not save the candidate update.");
    } catch (e) {
      setError(e.message || "Could not save the candidate update.");
      return;
    }
    const updatedResults = response.results.map((r) => {
      if (r.candidate_id === candidateId) {
        return { ...r, stage: newStage, notes: newNotes };
      }
      return r;
    });
    setResponse({ ...response, results: updatedResults });
    showToast(`Updated candidate stage to "${newStage}"`, "info");
  }

  async function bulkUpdateStage(newStage) {
    if (!response || selectedCompareIds.length === 0) return;
    try {
      const res = await fetch(`${API_BASE}/results/stage/bulk`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(localStorage.getItem("screener_token") ? { Authorization: `Bearer ${localStorage.getItem("screener_token")}` } : {}),
        },
        body: JSON.stringify({ candidate_ids: selectedCompareIds, stage: newStage }),
      });
      if (!res.ok) throw new Error("Could not update selected candidates.");
      setResponse({
        ...response,
        results: response.results.map((r) => selectedCompareIds.includes(r.candidate_id)
          ? { ...r, stage: newStage }
          : r),
      });
      showToast(`Moved ${selectedCompareIds.length} candidates to ${newStage}.`, "success");
    } catch (e) {
      setError(e.message || "Could not update selected candidates.");
    }
  }

  function toggleCompareCandidate(candId) {
    setSelectedCompareIds((prev) => {
      if (prev.includes(candId)) return prev.filter((id) => id !== candId);
      if (prev.length >= 3) {
        showToast("You can compare up to 3 candidates at a time.", "info");
        return prev;
      }
      return [...prev, candId];
    });
  }

  // Filtering shortlisted results
  const filteredResults = (response?.results || []).filter((r) => {
    const score = Math.round((r.overall_score || r.similarity_score) * 100);
    if (score < minScoreFilter) return false;
    if (verdictFilter !== "all") {
      const v = (r.explanation || "").toLowerCase();
      if (verdictFilter === "strong" && !v.includes("strong fit")) return false;
      if (verdictFilter === "weak" && !v.includes("weak fit")) return false;
      if (verdictFilter === "partial" && (v.includes("strong fit") || v.includes("weak fit"))) return false;
    }
    return true;
  });

  const selectedCandidatesForCompare = (response?.results || []).filter((r) =>
    selectedCompareIds.includes(r.candidate_id)
  );

  return (
    <div className="app-shell">
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onOpenAuth={() => setIsAuthOpen(true)}
        onLogout={() => {
          setUser(null);
          localStorage.removeItem("screener_token");
          showToast("Logged out successfully.", "info");
        }}
        theme={theme}
        toggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        dbStatus={dbStatus}
      />

      <main className="main-content">
        {/* --- TAB 1: SCREENER & MATCHER --- */}
        {activeTab === "screener" && (
          <>
            <section className="intake">
              <div className="section-header-row">
                <div>
                  <h2>1. Job Description &amp; Candidate Intake</h2>
                  <p className="hint">
                    Embed job description and resume batch into vector space for weighted RAG ranking &amp; grounded LLM fit explanations.
                  </p>
                </div>
                <button
                  className="secondary-btn ai-btn"
                  onClick={() => setIsJdAnalyzerOpen(true)}
                >
                  🤖 AI JD Requirement Analyzer
                </button>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Job Description Input</label>
                  <div className="jd-toggle">
                    <button
                      type="button"
                      className={jdMode === "paste" ? "active" : ""}
                      onClick={() => setJdMode("paste")}
                    >
                      Paste Text
                    </button>
                    <button
                      type="button"
                      className={jdMode === "file" ? "active" : ""}
                      onClick={() => setJdMode("file")}
                    >
                      Upload File
                    </button>
                  </div>
                  {jdMode === "paste" ? (
                    <textarea
                      placeholder="Paste the job description or role requirements here…"
                      value={jdText}
                      onChange={(e) => setJdText(e.target.value)}
                    />
                  ) : (
                    <label className="dropzone" style={{ minHeight: 140 }}>
                      {jdFile ? (
                        <strong>📄 {jdFile.name}</strong>
                      ) : (
                        "Click to choose a .pdf / .docx / .txt job description"
                      )}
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
                  <label>Resumes Batch ({resumes.length} Added)</label>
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
                          <div key={f.name} className="file-chip-row">
                            <span>📄 {f.name}</span>
                            <span
                              className="remove-file-btn"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                removeResume(f.name);
                              }}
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

              {/* Customizable Scoring Weights & Controls */}
              <div className="weights-control-box">
                <div className="weight-title-row">
                  <span className="form-section-label">⚖️ Matching Weight Ratios</span>
                  <span className="weight-values-badge">
                    Semantic AI: {Math.round(semanticWeight * 100)}% | Skill Overlap: {Math.round(skillWeight * 100)}%
                  </span>
                </div>
                <div className="sliders-row">
                  <div className="slider-group">
                    <label>Semantic AI Context Weight ({Math.round(semanticWeight * 100)}%)</label>
                    <input
                      type="range"
                      min="0.1"
                      max="0.9"
                      step="0.05"
                      value={semanticWeight}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setSemanticWeight(val);
                        setSkillWeight(parseFloat((1.0 - val).toFixed(2)));
                      }}
                    />
                  </div>
                  <div className="slider-group">
                    <label>Exact Skill Overlap Weight ({Math.round(skillWeight * 100)}%)</label>
                    <input
                      type="range"
                      min="0.1"
                      max="0.9"
                      step="0.05"
                      value={skillWeight}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setSkillWeight(val);
                        setSemanticWeight(parseFloat((1.0 - val).toFixed(2)));
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label>Must-have skills (optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. python, fastapi, docker"
                    value={requiredSkills}
                    onChange={(e) => setRequiredSkills(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Minimum shortlist score: {minimumScore}%</label>
                  <input
                    type="range"
                    min="0"
                    max="90"
                    step="5"
                    value={minimumScore}
                    onChange={(e) => setMinimumScore(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="controls-row">
                <div className="topn-field">
                  <label style={{ margin: 0 }}>Shortlist Top</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={topN}
                    onChange={(e) => setTopN(Number(e.target.value) || 1)}
                  />
                  <span className="subtext">of {resumes.length} candidates</span>
                </div>
                <button className="run-btn" onClick={runMatch} disabled={loading}>
                  {loading ? "Matching Pipeline Running…" : "🚀 Run Candidate Matching"}
                </button>
              </div>
            </section>

            {error && <div className="error-banner">{error}</div>}

            {loading && (
              <div className="spinner-row">
                <div className="spinner" />
                Embedding resumes, ranking against job description, calculating skill overlap, and drafting RAG fit explanations…
              </div>
            )}

            {/* Results & Shortlist Section */}
            {response && (
              <section className="results-section">
                <div className="results-header">
                  <div>
                    <h2>2. Shortlist Results — {response.top_n} of {response.total_candidates} Candidates</h2>
                    <p className="hint">Saved in PostgreSQL DB run <code>{response.run_id}</code></p>
                  </div>

                  <div className="results-header-actions">
                    {selectedCompareIds.length > 0 && (
                      <>
                        <button
                          className="primary-btn compare-trigger-btn"
                          onClick={() => setIsCompareOpen(true)}
                        >
                          📊 Compare ({selectedCompareIds.length}) Side-by-Side
                        </button>
                        <select
                          aria-label="Move selected candidates"
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) bulkUpdateStage(e.target.value);
                            e.target.value = "";
                          }}
                        >
                          <option value="" disabled>Move selected…</option>
                          <option value="Shortlisted">Shortlisted</option>
                          <option value="Phone Screen">Phone Screen</option>
                          <option value="Technical Interview">Technical Interview</option>
                          <option value="Offer Extended">Offer Extended</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </>
                    )}

                    <div className="export-buttons">
                      <button onClick={() => exportReport("csv")}>Export CSV</button>
                      <button onClick={() => exportReport("markdown")}>Export Markdown</button>
                    </div>
                  </div>
                </div>

                {/* Filter Toolbar */}
                <div className="filters-toolbar">
                  <div className="filter-item">
                    <label>Min Match Score: <strong>{minScoreFilter}%</strong></label>
                    <input
                      type="range"
                      min="0"
                      max="90"
                      step="5"
                      value={minScoreFilter}
                      onChange={(e) => setMinScoreFilter(Number(e.target.value))}
                    />
                  </div>

                  <div className="filter-item">
                    <label>Verdict Filter</label>
                    <select
                      value={verdictFilter}
                      onChange={(e) => setVerdictFilter(e.target.value)}
                    >
                      <option value="all">All Fit Levels</option>
                      <option value="strong">Strong Fit Only</option>
                      <option value="partial">Partial Fit Only</option>
                      <option value="weak">Weak Fit Only</option>
                    </select>
                  </div>

                  <div className="filter-count">
                    Showing <strong>{filteredResults.length}</strong> of {response.results.length} shortlisted
                  </div>
                </div>

                <div className="card-stack">
                  {filteredResults.map((r) => (
                    <ResultCard
                      key={r.candidate_id}
                      result={r}
                      isSelected={selectedCompareIds.includes(r.candidate_id)}
                      onToggleSelect={() => toggleCompareCandidate(r.candidate_id)}
                      onOpenModal={() => setActiveCandidateModal(r)}
                      onUpdateStage={handleUpdateCandidateStage}
                    />
                  ))}
                </div>
              </section>
            )}

            {!response && !loading && (
              <div className="empty-state">
                No results yet — upload job description and resumes above to execute candidate matching.
              </div>
            )}
          </>
        )}

        {/* --- TAB 2: PIPELINE (KANBAN BOARD) --- */}
        {activeTab === "pipeline" && (
          <PipelineView
            results={response?.results || []}
            onSelectCandidate={(cand) => setActiveCandidateModal(cand)}
            onUpdateStage={handleUpdateCandidateStage}
          />
        )}

        {/* --- TAB 3: ANALYTICS --- */}
        {activeTab === "analytics" && (
          <AnalyticsView response={response} />
        )}

        {activeTab === "allCandidates" && (
          <AllCandidatesView
            response={response}
            onSelectCandidate={(candidate) => setActiveCandidateModal(candidate)}
          />
        )}

        {/* --- TAB 4: SAVED HISTORY --- */}
        {activeTab === "history" && (
          <HistoryView
            onLoadRun={(loadedRun) => {
              setResponse(loadedRun);
              setActiveTab("screener");
              showToast(`Loaded saved PostgreSQL run: "${loadedRun.job_title}"`, "success");
            }}
          />
        )}

        {/* --- TAB 5: SETTINGS --- */}
        {activeTab === "settings" && <SettingsView />}
      </main>

      {/* MODALS & DRAWERS */}
      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onLoginSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          showToast(`Welcome back, ${loggedInUser.full_name}!`, "success");
        }}
      />

      <JdAnalyzerModal
        isOpen={isJdAnalyzerOpen}
        onClose={() => setIsJdAnalyzerOpen(false)}
        jdText={jdText}
        jdFile={jdFile}
        onApplySkills={(extractedSkills) => {
          showToast(`Extracted ${extractedSkills.length} key skills from JD!`, "info");
        }}
      />

      <CompareModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        candidates={selectedCandidatesForCompare}
      />

      <CandidateModal
        isOpen={!!activeCandidateModal}
        onClose={() => setActiveCandidateModal(null)}
        candidate={activeCandidateModal}
        onUpdateStage={handleUpdateCandidateStage}
      />

      <Toast
        message={toast?.message}
        type={toast?.type}
        onClose={() => setToast(null)}
      />

      <footer className="note">
        Backend: FastAPI · PostgreSQL Database (SQLAlchemy ORM) · Sentence-Transformers (all-MiniLM-L6-v2) · Grounded LLM RAG Explanations.
      </footer>
    </div>
  );
}

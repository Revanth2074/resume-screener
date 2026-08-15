import React, { useState } from "react";

export default function JdAnalyzerModal({ isOpen, onClose, jdText, jdFile, onApplySkills }) {
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  async function runAnalysis() {
    setLoading(true);
    setError("");
    setAnalysis(null);

    const fd = new FormData();
    if (jdFile) {
      fd.append("job_description_file", jdFile);
    } else {
      fd.append("job_description_text", jdText);
    }

    try {
      const res = await fetch("/api/analyze-jd", {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || "JD Analysis failed");
      }

      const data = await res.json();
      setAnalysis(data);
    } catch (err) {
      setError(err.message || "Could not analyze Job Description.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card drawer-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>✕</button>

        <div className="drawer-header">
          <h2>🤖 AI Job Description Analyzer</h2>
          <p className="hint">
            Extract key skills, tech stack, and experience criteria directly from the job description.
          </p>
        </div>

        {!analysis && !loading && (
          <div className="analyzer-prompt-box">
            <p>Ready to analyze current Job Description: <strong>{jdFile ? jdFile.name : "Pasted Text"}</strong></p>
            <button className="primary-btn" onClick={runAnalysis}>
              Analyze Requirements
            </button>
          </div>
        )}

        {loading && (
          <div className="spinner-row">
            <div className="spinner" />
            Analyzing tech taxonomy, key responsibilities, and skill requirements…
          </div>
        )}

        {error && <div className="error-banner">{error}</div>}

        {analysis && (
          <div className="analysis-results">
            <h3>{analysis.job_title}</h3>
            <p className="summary-text">{analysis.summary}</p>

            <div className="section-title">Identified Key Requirements &amp; Skill Taxonomy ({analysis.extracted_skills.length})</div>
            <div className="skill-chips">
              {analysis.extracted_skills.map((skill) => (
                <span key={skill} className="chip matched">
                  ✓ {skill}
                </span>
              ))}
            </div>

            <div className="suggested-weights-box">
              <h4>Suggested Match Weights</h4>
              <div className="weights-grid">
                <div>
                  <span className="weight-label">Semantic AI Context:</span>
                  <strong> {Math.round(analysis.suggested_weight_semantic * 100)}%</strong>
                </div>
                <div>
                  <span className="weight-label">Exact Skill Overlap:</span>
                  <strong> {Math.round(analysis.suggested_weight_skill * 100)}%</strong>
                </div>
              </div>
            </div>

            <div className="drawer-actions">
              <button
                className="primary-btn"
                onClick={() => {
                  onApplySkills(analysis.extracted_skills);
                  onClose();
                }}
              >
                Apply Criteria to Search
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useState } from "react";

export default function CandidateModal({ isOpen, onClose, candidate, onUpdateStage }) {
  if (!isOpen || !candidate) return null;

  const [notes, setNotes] = useState(candidate.notes || "");
  const [stage, setStage] = useState(candidate.stage || "Shortlisted");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const STAGES = [
    "Shortlisted",
    "Phone Screen",
    "Technical Interview",
    "Offer Extended",
    "Rejected",
  ];

  async function handleSave() {
    setSaving(true);
    try {
      await onUpdateStage(candidate.candidate_id, stage, notes);
      onClose();
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  }

  function handleCopyMarkdown() {
    const markdown = `### Candidate Report: ${candidate.filename}
**Overall Match Score:** ${Math.round((candidate.overall_score || candidate.similarity_score) * 100)}%
**Verdict:** ${candidate.verdict}
**Pipeline Stage:** ${stage}

**Matched Skills:** ${(candidate.skill_gap?.matched_skills || []).join(", ") || "None"}
**Missing Skills:** ${(candidate.skill_gap?.missing_skills || []).join(", ") || "None"}

**Fit Explanation:**
${candidate.explanation}

**Recruiter Notes:**
${notes || "No notes added yet."}`;

    navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card drawer-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>✕</button>

        <div className="candidate-drawer-header">
          <div className="rank-tag">Candidate Rank #{candidate.rank}</div>
          <h2>{candidate.filename}</h2>
          <div className="score-summary-bar">
            <span>Overall Fit: <strong>{Math.round((candidate.overall_score || candidate.similarity_score) * 100)}%</strong></span>
            <span>Semantic: <strong>{Math.round((candidate.similarity_score || 0) * 100)}%</strong></span>
            <span>Skill Match: <strong>{Math.round((candidate.skill_score || 0) * 100)}%</strong></span>
          </div>
        </div>

        <div className="drawer-body">
          <div className="form-group">
            <label>Pipeline Stage</label>
            <div className="stage-selector">
              {STAGES.map((stg) => (
                <button
                  key={stg}
                  type="button"
                  className={`stage-pill ${stage === stg ? "active" : ""}`}
                  onClick={() => setStage(stg)}
                >
                  {stg}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label>Recruiter &amp; Hiring Manager Notes</label>
            <textarea
              placeholder="Add interview feedback, salary expectations, tech assessment notes…"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </div>

          <div className="section-title">Grounded Fit Explanation</div>
          <div className="explanation-box">{candidate.explanation}</div>

          <div className="section-title">Extracted Resume Text Preview</div>
          <div className="raw-preview-box">
            {candidate.resume_preview || "No preview available."}
          </div>
        </div>

        <div className="drawer-footer">
          <button className="secondary-btn" onClick={handleCopyMarkdown}>
            {copied ? "✓ Copied Markdown" : "📋 Copy Summary"}
          </button>
          <button className="primary-btn" onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Candidate Notes"}
          </button>
        </div>
      </div>
    </div>
  );
}

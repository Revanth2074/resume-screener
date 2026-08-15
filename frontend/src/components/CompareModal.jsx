import React from "react";

export default function CompareModal({ isOpen, onClose, candidates }) {
  if (!isOpen || !candidates || candidates.length === 0) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card wide-modal" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close-btn" onClick={onClose}>✕</button>

        <div className="compare-header">
          <h2>📊 Candidate Comparison Matrix</h2>
          <p className="hint">
            Comparing {candidates.length} shortlisted candidates side-by-side.
          </p>
        </div>

        <div className="compare-grid" style={{ gridTemplateColumns: `180px repeat(${candidates.length}, 1fr)` }}>
          {/* Header Row */}
          <div className="compare-label-cell header-cell">Criteria</div>
          {candidates.map((c) => (
            <div key={c.candidate_id} className="compare-data-cell header-cell">
              <div className="compare-rank">Rank #{c.rank}</div>
              <div className="compare-filename">{c.filename}</div>
              <div className="compare-score-badge">
                {Math.round((c.overall_score || c.similarity_score) * 100)}% Match
              </div>
            </div>
          ))}

          {/* Verdict Row */}
          <div className="compare-label-cell">Verdict</div>
          {candidates.map((c) => (
            <div key={c.candidate_id} className="compare-data-cell">
              <span className={`verdict-pill verdict-${c.verdict?.toLowerCase() || "strong"}`}>
                {c.verdict || "Match"}
              </span>
            </div>
          ))}

          {/* Scores Breakdown */}
          <div className="compare-label-cell">Score Breakdown</div>
          {candidates.map((c) => (
            <div key={c.candidate_id} className="compare-data-cell">
              <div className="mini-score-row">
                <span>Semantic AI:</span>
                <strong>{Math.round((c.similarity_score || 0) * 100)}%</strong>
              </div>
              <div className="mini-score-row">
                <span>Skill Overlap:</span>
                <strong>{Math.round((c.skill_score || 0) * 100)}%</strong>
              </div>
            </div>
          ))}

          {/* Matched Skills */}
          <div className="compare-label-cell">Matched Skills</div>
          {candidates.map((c) => (
            <div key={c.candidate_id} className="compare-data-cell">
              <div className="skill-chips">
                {(c.skill_gap?.matched_skills || []).map((sk) => (
                  <span key={sk} className="chip matched">{sk}</span>
                ))}
              </div>
            </div>
          ))}

          {/* Missing Skills */}
          <div className="compare-label-cell">Missing Skills</div>
          {candidates.map((c) => (
            <div key={c.candidate_id} className="compare-data-cell">
              <div className="skill-chips">
                {(c.skill_gap?.missing_skills || []).map((sk) => (
                  <span key={sk} className="chip missing">{sk}</span>
                ))}
                {(c.skill_gap?.missing_skills || []).length === 0 && (
                  <span className="no-missing">All skills matched!</span>
                )}
              </div>
            </div>
          ))}

          {/* Fit Explanation */}
          <div className="compare-label-cell">AI Fit Summary</div>
          {candidates.map((c) => (
            <div key={c.candidate_id} className="compare-data-cell explanation-cell">
              {c.explanation?.replace(/\*\*(.*?)\*\*\.?\s*/g, "")}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

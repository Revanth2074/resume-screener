import React from "react";

export default function AnalyticsView({ response }) {
  if (!response || !response.results || response.results.length === 0) {
    return (
      <div className="empty-state-box">
        <h3>No Screening Analytics Available</h3>
        <p>Run candidate matching in the Screener tab to generate candidate insights.</p>
      </div>
    );
  }

  const results = response.results;
  const total = results.length;

  const avgOverall = Math.round(
    (results.reduce((acc, r) => acc + (r.overall_score || r.similarity_score), 0) / total) * 100
  );
  const avgSemantic = Math.round(
    (results.reduce((acc, r) => acc + (r.similarity_score || 0), 0) / total) * 100
  );
  const avgSkill = Math.round(
    (results.reduce((acc, r) => acc + (r.skill_score || 0), 0) / total) * 100
  );

  // Skill Frequency Maps
  const matchedFreq = {};
  const missingFreq = {};

  results.forEach((r) => {
    (r.skill_gap?.matched_skills || []).forEach((sk) => {
      matchedFreq[sk] = (matchedFreq[sk] || 0) + 1;
    });
    (r.skill_gap?.missing_skills || []).forEach((sk) => {
      missingFreq[sk] = (missingFreq[sk] || 0) + 1;
    });
  });

  const sortedMatched = Object.entries(matchedFreq).sort((a, b) => b[1] - a[1]);
  const sortedMissing = Object.entries(missingFreq).sort((a, b) => b[1] - a[1]);

  return (
    <div className="analytics-container">
      <div className="analytics-header">
        <h2>📊 Screening Analytics &amp; Insights Dashboard</h2>
        <p className="hint">
          Quantitative breakdown for <strong>{response.job_title || "Job Description"}</strong> across {total} shortlisted candidates.
        </p>
      </div>

      {/* Metric Cards Grid */}
      <div className="metrics-grid">
        <div className="metric-card">
          <div className="metric-title">Average Fit Score</div>
          <div className="metric-value">{avgOverall}%</div>
          <div className="metric-sub">Across top {total} candidates</div>
        </div>

        <div className="metric-card">
          <div className="metric-title">Average AI Context Score</div>
          <div className="metric-value">{avgSemantic}%</div>
          <div className="metric-sub">Semantic embedding match</div>
        </div>

        <div className="metric-card">
          <div className="metric-title">Average Skill Overlap</div>
          <div className="metric-value">{avgSkill}%</div>
          <div className="metric-sub">Taxonomy alignment ratio</div>
        </div>

        <div className="metric-card">
          <div className="metric-title">Top Candidate Score</div>
          <div className="metric-value">
            {Math.round(((results[0]?.overall_score || results[0]?.similarity_score) || 0) * 100)}%
          </div>
          <div className="metric-sub">{results[0]?.filename}</div>
        </div>
      </div>

      {/* Skill Gap Analysis Section */}
      <div className="analytics-sections-grid">
        <div className="analytics-section-card">
          <h3>✅ Most Common Matched Skills</h3>
          <p className="hint">Skills present in candidate resumes</p>
          <div className="bars-list">
            {sortedMatched.map(([skill, count]) => {
              const pct = Math.round((count / total) * 100);
              return (
                <div key={skill} className="bar-item">
                  <div className="bar-info">
                    <span>{skill}</span>
                    <strong>{count}/{total} candidates ({pct}%)</strong>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill matched-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {sortedMatched.length === 0 && <p className="empty-text">No matched skills recorded.</p>}
          </div>
        </div>

        <div className="analytics-section-card">
          <h3>⚠️ Most Frequently Missing Skills</h3>
          <p className="hint">Skills gaps identified across candidates</p>
          <div className="bars-list">
            {sortedMissing.map(([skill, count]) => {
              const pct = Math.round((count / total) * 100);
              return (
                <div key={skill} className="bar-item">
                  <div className="bar-info">
                    <span>{skill}</span>
                    <strong>{count}/{total} candidates missing ({pct}%)</strong>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill missing-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {sortedMissing.length === 0 && <p className="empty-text">No missing skills recorded!</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

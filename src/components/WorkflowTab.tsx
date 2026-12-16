import React from 'react';

export const WorkflowTab: React.FC = () => {
  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">About Turnitout</h1>
          <p className="page-sub">
            Local manuscript workbench by Agnific for students, researchers, and professionals
          </p>
        </div>
      </div>

      <div className="split-grid">
        <div className="card">
          <div className="card-head">
            <span className="card-title">Local browser execution</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Every operation — prose refinement, invisible Unicode watermark stripping, Word XML editing, LaTeX masking, and zlib entropy measurement — runs inside your browser memory. Drafts are never uploaded, logged, or sent to any external server.
          </p>
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Deterministic rule pipeline</span>
          </div>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            Instead of passing text through a generative model that can alter facts or introduce new statistical patterns, Turnitout applies seeded linguistic rules. Citations, equations, numeric measurements, and executable code are masked before editing and restored verbatim afterward.
          </p>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img
            src="/assets/turnitout-logo-emblem.png"
            alt="Turnitout by Agnific"
            style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', border: '1px solid rgba(255,255,255,0.14)' }}
          />
          <div>
            <div style={{ fontSize: 16, fontWeight: 500, color: 'var(--text-primary)' }}>
              Turnitout by Agnific
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
              Built for essays, LaTeX manuscripts, Word documents, and technical documentation
            </div>
          </div>
        </div>
        <img
          src="/assets/agnific-logo-stacked.png"
          alt="Agnific"
          style={{ height: 64, width: 'auto', objectFit: 'contain' }}
        />
      </div>
    </div>
  );
};

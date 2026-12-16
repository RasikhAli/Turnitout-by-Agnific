import React, { useEffect } from 'react';
import { Github, Star, Linkedin, Globe, X } from 'lucide-react';
import { trackEvent } from '../lib/analytics';

export const SOCIAL_LINKS = {
  githubProfile: 'https://github.com/RasikhAli',
  githubRepo: 'https://github.com/RasikhAli/Turnitout-by-Agnific',
  linkedin: (import.meta.env.VITE_LINKEDIN_URL as string | undefined) || 'https://www.linkedin.com/in/rasikhali/',
  organization: 'https://www.agnific.com',
};

interface WelcomeModalProps {
  open: boolean;
  onClose: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const logSocial = (label: string) => {
    void trackEvent({
      feature: 'social_click',
      detail: `welcome:${label}`,
      wordCount: 0,
      editsApplied: 0,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="welcome-title" onClick={onClose}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src="/assets/turnitout-logo-emblem.png" alt="Turnitout" style={{ width: 28, height: 28, borderRadius: 7, objectFit: 'cover' }} />
            <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Note from the author
            </span>
          </div>
          <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="modal-body">
          <h2 id="welcome-title" className="modal-title">
            A small gift to students, from someone who lived it
          </h2>

          <div className="modal-prose">
            <p>
              University is demanding enough. Writing, revising, and formatting research papers is hard work on its own — watching original writing get falsely flagged by automated detectors made it even heavier. Almost every tool out there locked basic editing behind word caps, recurring paywalls, or simply ran text through another AI that left fresh statistical footprints behind.
            </p>
            <p>
              I built <strong>Turnitout by Agnific</strong> to fix that cleanly. It is free, runs locally in your browser with zero uploads, and has no word limits. Rather than using AI to rewrite AI, it applies deterministic linguistic rules to reorganize rhythm, phrasing, and vocabulary while stripping hidden Unicode watermarks.
            </p>
            <p style={{ color: 'var(--text-primary)' }}>
              If Turnitout saves you time, starring the repository or following on GitHub takes a few seconds and helps other students find it. And if you would rather skip all of that, you are still completely welcome here — use Turnitout freely, whenever you need it.
            </p>
          </div>

          <div className="social-grid">
            <a
              href={SOCIAL_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              onClick={() => logSocial('Star on GitHub')}
            >
              <Star size={16} strokeWidth={1.5} />
              Star on GitHub
            </a>
            <a
              href={SOCIAL_LINKS.githubProfile}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              onClick={() => logSocial('Follow on GitHub')}
            >
              <Github size={16} strokeWidth={1.5} />
              Follow on GitHub
            </a>
            <a
              href={SOCIAL_LINKS.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              onClick={() => logSocial('Connect on LinkedIn')}
            >
              <Linkedin size={16} strokeWidth={1.5} />
              Connect on LinkedIn
            </a>
            <a
              href={SOCIAL_LINKS.organization}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
              onClick={() => logSocial('Checkout Organization')}
            >
              <Globe size={16} strokeWidth={1.5} />
              Checkout Organization
            </a>
          </div>
        </div>

        <div className="modal-foot">
          <img
            src="/assets/agnific-sidelogo.png"
            alt="Agnific"
            style={{ width: 112, height: 'auto', objectFit: 'contain', opacity: 0.85 }}
          />
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Continue to Turnitout
          </button>
        </div>
      </div>
    </div>
  );
};

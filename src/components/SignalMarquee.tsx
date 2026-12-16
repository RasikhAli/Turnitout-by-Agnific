import React from 'react';

const SIGNALS = [
  '100% Zero-AI Deterministic Pipeline',
  'In-Place .DOCX XML Preservation',
  'LaTeX Equation & Macro Shield',
  'Zero-Width & Unicode Tag Purger',
  'Best-of-5 Seed Optimizer',
  'ZipPy zlib Compression Entropy',
  'APA / IEEE / BibTeX Citation Engine',
  '100% Local Browser Execution',
];

/**
 * Magic UI inspired quiet signal marquee showcasing active protection capabilities.
 */
export const SignalMarquee: React.FC = () => {
  return (
    <div className="marquee-wrap" aria-hidden="true">
      <div className="marquee-track">
        {[...SIGNALS, ...SIGNALS].map((item, idx) => (
          <span key={idx} className="marquee-item">
            <span className="marquee-dot" />
            {item}
          </span>
        ))}
      </div>
    </div>
  );
};

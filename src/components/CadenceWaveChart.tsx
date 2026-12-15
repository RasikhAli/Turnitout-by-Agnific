import React, { useState } from 'react';
import { SentenceMetric } from '../engine/entropyChecker';

interface CadenceWaveChartProps {
  refinedSentences: SentenceMetric[];
  sourceSentences?: SentenceMetric[];
  title?: string;
  subtitle?: string;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

export const CadenceWaveChart: React.FC<CadenceWaveChartProps> = ({
  refinedSentences,
  sourceSentences = [],
  title = 'Sentence cadence waveform',
  subtitle = 'Refined rhythm (top) mirrored against original source (bottom)',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const height = 220;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 22;
  const midY = Math.round((height - padTop - padBottom) / 2) + padTop;
  const halfHeight = midY - padTop;

  const count = Math.max(refinedSentences.length, sourceSentences.length, 2);
  const allWords = [
    ...refinedSentences.map((s) => s.wordCount),
    ...sourceSentences.map((s) => s.wordCount),
  ];
  const maxWords = Math.max(24, Math.ceil(Math.max(...allWords, 10) / 5) * 5);

  const plotWidth = width - padLeft - padRight;
  const xFor = (idx: number, total: number) =>
    total <= 1 ? padLeft + plotWidth / 2 : padLeft + (idx / (total - 1)) * plotWidth;

  const refinedPts = refinedSentences.map((s, i) => ({
    x: xFor(i, refinedSentences.length),
    y: midY - (s.wordCount / maxWords) * (halfHeight - 6),
    words: s.wordCount,
    risk: s.risk,
  }));

  const sourcePts = sourceSentences.map((s, i) => ({
    x: xFor(i, sourceSentences.length),
    y: midY + (s.wordCount / maxWords) * (halfHeight - 6),
    words: s.wordCount,
  }));

  const refinedPath = buildSmoothPath(refinedPts);
  const refinedArea =
    refinedPts.length >= 2
      ? `${refinedPath} L ${refinedPts[refinedPts.length - 1].x.toFixed(1)} ${midY} L ${refinedPts[0].x.toFixed(1)} ${midY} Z`
      : '';

  const sourcePath = buildSmoothPath(sourcePts);
  const sourceArea =
    sourcePts.length >= 2
      ? `${sourcePath} L ${sourcePts[sourcePts.length - 1].x.toFixed(1)} ${midY} L ${sourcePts[0].x.toFixed(1)} ${midY} Z`
      : '';

  const hovered = hoverIdx !== null ? refinedPts[hoverIdx] : null;
  const halfMax = Math.round(maxWords / 2);

  return (
    <div className="card">
      <div className="card-head" style={{ marginBottom: 16 }}>
        <div>
          <div className="card-title">{title}</div>
          <div className="card-meta">{subtitle}</div>
        </div>
        <div className="action-group" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span className="tag-dot" style={{ backgroundColor: 'var(--positive)' }} />
            Refined
          </span>
          {sourcePts.length > 0 && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="tag-dot" style={{ backgroundColor: '#63636b' }} />
              Source
            </span>
          )}
          {hovered && (
            <span className="tag tabular">
              S{(hoverIdx ?? 0) + 1} · {hovered.words} words
            </span>
          )}
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', height: 'auto', display: 'block', minWidth: 420 }}
          role="img"
          aria-label="Mirrored sentence cadence waveform"
        >
          <defs>
            <linearGradient id="cadence-top-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4cc38a" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#4cc38a" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="cadence-bottom-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#71717a" stopOpacity="0.03" />
              <stop offset="100%" stopColor="#71717a" stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {/* Horizontal gridlines */}
          {[
            { y: padTop + 6, label: `${maxWords}w` },
            { y: midY - (halfHeight - 6) / 2, label: `${halfMax}w` },
            { y: midY, label: '0' },
            { y: midY + (halfHeight - 6) / 2, label: `${halfMax}w` },
            { y: height - padBottom - 4, label: `${maxWords}w` },
          ].map((g, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={g.y}
                x2={width - padRight}
                y2={g.y}
                stroke={g.label === '0' ? 'rgba(237,237,237,0.16)' : 'rgba(237,237,237,0.06)'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={g.y + 3}
                textAnchor="end"
                fill="#71717a"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {g.label}
              </text>
            </g>
          ))}

          {/* Mirrored Source Curve (Bottom) */}
          {sourceArea && <path d={sourceArea} fill="url(#cadence-bottom-fill)" />}
          {sourcePath && (
            <path
              d={sourcePath}
              fill="none"
              stroke="#63636b"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          )}

          {/* Refined Curve (Top) */}
          {refinedArea && <path d={refinedArea} fill="url(#cadence-top-fill)" />}
          {refinedPath && (
            <path
              d={refinedPath}
              fill="none"
              stroke="#4cc38a"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}

          {/* Interactive nodes on refined series */}
          {refinedPts.map((pt, i) => (
            <g
              key={i}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={hoverIdx === i ? 4.5 : 2.5}
                fill={pt.risk === 'high' ? '#e11d48' : '#4cc38a'}
                stroke="#19191b"
                strokeWidth="1.5"
              />
              {/* X-axis sentence tick */}
              {(count <= 12 || i % Math.ceil(count / 10) === 0 || i === refinedPts.length - 1) && (
                <text
                  x={pt.x}
                  y={height - 4}
                  textAnchor="middle"
                  fill="#71717a"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  S{i + 1}
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};

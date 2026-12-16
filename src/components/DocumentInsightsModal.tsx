import React, { useEffect, useMemo, useState } from 'react';
import { Download, X, Copy, Check } from 'lucide-react';
import { ProcessedFileItem, triggerDownload } from '../engine/docProcessor';
import { analyzeEntropyAndSignature } from '../engine/entropyChecker';
import { computeWordDiff } from '../engine/humanizer';
import { RiskGauge } from './RiskGauge';
import { CadenceWaveChart } from './CadenceWaveChart';
import { AnimatedNumber } from './AnimatedNumber';

interface DocumentInsightsModalProps {
  item: ProcessedFileItem | null;
  onClose: () => void;
}

type ModalTab = 'side-by-side' | 'unified' | 'waveform';

export const DocumentInsightsModal: React.FC<DocumentInsightsModalProps> = ({ item, onClose }) => {
  const [tab, setTab] = useState<ModalTab>('side-by-side');
  const [changedOnly, setChangedOnly] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  const beforeReport = useMemo(
    () => (item ? analyzeEntropyAndSignature(item.originalText) : null),
    [item]
  );

  const afterReport = useMemo(
    () => (item ? analyzeEntropyAndSignature(item.previewText) : null),
    [item]
  );

  const paragraphDiffs = useMemo(() => {
    if (!item) return [];
    const origParas = item.originalText.split(/\n{2,}/).filter((p) => p.trim().length > 0);
    const revParas = item.previewText.split(/\n{2,}/).filter((p) => p.trim().length > 0);
    const maxLen = Math.max(origParas.length, revParas.length);
    const pairs: Array<{
      index: number;
      tokens: ReturnType<typeof computeWordDiff>;
      changed: boolean;
    }> = [];

    for (let i = 0; i < maxLen; i++) {
      const a = origParas[i] ?? '';
      const b = revParas[i] ?? '';
      const tokens = computeWordDiff(a, b);
      const changed = tokens.some((t) => t.type !== 'same');
      pairs.push({ index: i, tokens, changed });
    }
    return pairs;
  }, [item]);

  const visibleDiffs = useMemo(
    () => (changedOnly ? paragraphDiffs.filter((p) => p.changed) : paragraphDiffs),
    [paragraphDiffs, changedOnly]
  );

  if (!item || !beforeReport || !afterReport) return null;

  const changedCount = paragraphDiffs.filter((p) => p.changed).length;

  const handleCopyText = async () => {
    await navigator.clipboard.writeText(item.previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="doc-insights-title"
      onClick={onClose}
    >
      <div className="modal-panel modal-panel-xl" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="action-group">
            <img
              src="/assets/turnitout-logo-emblem.png"
              alt="Turnitout"
              style={{ width: 28, height: 28, borderRadius: 7, objectFit: 'cover' }}
            />
            <div>
              <div id="doc-insights-title" style={{ fontSize: 15, fontWeight: 600 }}>
                {item.originalName}
              </div>
              <div className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {item.stats.originalWordCount.toLocaleString()} → {item.stats.outputWordCount.toLocaleString()} words ·{' '}
                {item.stats.totalChanges.toLocaleString()} edits · {changedCount}/{paragraphDiffs.length} paragraphs refined
              </div>
            </div>
          </div>

          <div className="action-group">
            {tab !== 'waveform' && (
              <button
                type="button"
                className={`rule-toggle ${changedOnly ? 'on' : ''}`}
                onClick={() => setChangedOnly((v) => !v)}
              >
                <span className="rule-indicator" aria-hidden="true" />
                Changed only ({changedCount})
              </button>
            )}
            <div className="segmented" role="group" aria-label="Diff view mode">
              <button
                type="button"
                className={`seg-btn ${tab === 'side-by-side' ? 'active' : ''}`}
                onClick={() => setTab('side-by-side')}
              >
                Side-by-side
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'unified' ? 'active' : ''}`}
                onClick={() => setTab('unified')}
              >
                Unified diff
              </button>
              <button
                type="button"
                className={`seg-btn ${tab === 'waveform' ? 'active' : ''}`}
                onClick={() => setTab('waveform')}
              >
                Cadence & breakdown
              </button>
            </div>
            <button type="button" className="btn btn-quiet" onClick={onClose} aria-label="Close">
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        </div>

        <div className="modal-body modal-body-flex">
          {/* Compact Top Telemetry Strip */}
          <div className="insights-summary-strip">
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <RiskGauge score={beforeReport.aiRiskScore} label="Before" size={76} />
              <span className="mono" style={{ color: 'var(--text-muted)', fontSize: 16 }}>→</span>
              <RiskGauge score={afterReport.aiRiskScore} label="After" size={76} />
            </div>

            <div className="insights-mini-grid">
              <div className="order-box" style={{ padding: '10px 14px' }}>
                <div className="stat-label">Risk reduction</div>
                <div className="mono c-positive" style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>
                  {afterReport.aiRiskScore - beforeReport.aiRiskScore} pts
                </div>
              </div>
              <div className="order-box" style={{ padding: '10px 14px' }}>
                <div className="stat-label">Burstiness</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>
                  <AnimatedNumber value={afterReport.burstinessScore} />
                </div>
              </div>
              <div className="order-box" style={{ padding: '10px 14px' }}>
                <div className="stat-label">Edits applied</div>
                <div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>
                  <AnimatedNumber value={item.stats.totalChanges} />
                </div>
              </div>
              <div className="order-box" style={{ padding: '10px 14px' }}>
                <div className="stat-label">Watermarks purged</div>
                <div className="mono c-positive" style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>
                  <AnimatedNumber value={item.stats.watermarkAudit.totalRemoved} />
                </div>
              </div>
            </div>
          </div>

          {/* Single-Container Synchronized Row-by-Row Side-by-Side Diff (Native 60fps) */}
          {tab === 'side-by-side' && (
            <div className="visual-diff-col visual-diff-flex">
              <div className="synced-diff-header">
                <div className="synced-diff-head-cell">
                  <span>Original document (removed / replaced)</span>
                  <span className="tag-dot" style={{ backgroundColor: 'var(--accent)' }} />
                </div>
                <div className="synced-diff-head-cell">
                  <span>Refined document (new phrasing)</span>
                  <span className="tag-dot" style={{ backgroundColor: 'var(--positive)' }} />
                </div>
              </div>

              <div className="synced-diff-viewport">
                {visibleDiffs.map((p) => (
                  <div key={p.index} className={`synced-diff-row ${p.changed ? 'is-changed' : ''}`}>
                    <div className="synced-diff-cell">
                      {p.tokens.map((tok, i) => {
                        if (tok.type === 'added') return null;
                        if (tok.type === 'removed') {
                          return (
                            <React.Fragment key={i}>
                              <span className="diff-removed">{tok.text}</span>{' '}
                            </React.Fragment>
                          );
                        }
                        return <React.Fragment key={i}>{tok.text} </React.Fragment>;
                      })}
                    </div>
                    <div className="synced-diff-cell">
                      {p.tokens.map((tok, i) => {
                        if (tok.type === 'removed') return null;
                        if (tok.type === 'added') {
                          return (
                            <React.Fragment key={i}>
                              <span className="diff-added">{tok.text}</span>{' '}
                            </React.Fragment>
                          );
                        }
                        return <React.Fragment key={i}>{tok.text} </React.Fragment>;
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'unified' && (
            <div className="visual-diff-col visual-diff-flex">
              <div className="visual-diff-head">
                <span>Inline proofreader diff (red = removed, green = refined)</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  Showing {visibleDiffs.length} paragraphs
                </span>
              </div>
              <div className="synced-diff-viewport" style={{ padding: 20 }}>
                {visibleDiffs.map((p) => (
                  <p key={p.index} className="diff-para diff-para-virtual">
                    {p.tokens.map((tok, i) => {
                      if (tok.type === 'removed') {
                        return (
                          <React.Fragment key={i}>
                            <span className="diff-removed">{tok.text}</span>{' '}
                          </React.Fragment>
                        );
                      }
                      if (tok.type === 'added') {
                        return (
                          <React.Fragment key={i}>
                            <span className="diff-added">{tok.text}</span>{' '}
                          </React.Fragment>
                        );
                      }
                      return <React.Fragment key={i}>{tok.text} </React.Fragment>;
                    })}
                  </p>
                ))}
              </div>
            </div>
          )}

          {tab === 'waveform' && (
            <div className="asymmetric-grid" style={{ overflowY: 'auto' }}>
              <CadenceWaveChart
                refinedSentences={afterReport.sentences}
                sourceSentences={beforeReport.sentences}
              />
              <div className="card">
                <div className="card-head">
                  <span className="card-title">Pass breakdown</span>
                </div>
                <table className="data-table">
                  <tbody>
                    {item.stats.stageStats.map((st) => (
                      <tr key={st.name}>
                        <td style={{ color: 'var(--text-secondary)', padding: '8px 0' }}>{st.name}</td>
                        <td className="num mono" style={{ padding: '8px 0' }}>{st.changes}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="modal-foot">
          <button type="button" className="btn btn-quiet" onClick={handleCopyText}>
            {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
            {copied ? 'Copied refined text' : 'Copy refined text'}
          </button>
          <div className="action-group">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary btn-shimmer"
              onClick={() => triggerDownload(item.blob, item.outputName)}
            >
              <Download size={16} strokeWidth={1.5} />
              Download {item.outputName}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

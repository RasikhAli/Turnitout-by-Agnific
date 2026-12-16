import React, { useMemo, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { analyzeEntropyAndSignature } from '../engine/entropyChecker';
import { purgeWatermarks } from '../engine/watermarkPurger';
import { CadenceWaveChart } from './CadenceWaveChart';
import { SpotlightCard } from './SpotlightCard';
import { AnimatedNumber } from './AnimatedNumber';

interface CheckerTabProps {
  initialText: string;
  initialReference: string;
}

export const CheckerTab: React.FC<CheckerTabProps> = ({ initialText, initialReference }) => {
  const [text, setText] = useState(
    initialText ||
      `In today's fast-paced world, it is important to note that\u200B automated writing tools play a pivotal role in drafting reports. Furthermore, organizations utilize these models to delve into multifaceted challenges — creating polished summaries — at unprecedented speed.`
  );
  const [referenceText, setReferenceText] = useState(initialReference || '');
  const [copiedClean, setCopiedClean] = useState(false);

  const report = useMemo(
    () => analyzeEntropyAndSignature(text, referenceText),
    [text, referenceText]
  );

  const refReport = useMemo(
    () => (referenceText.trim() ? analyzeEntropyAndSignature(referenceText) : null),
    [referenceText]
  );

  const handleCopyCleaned = async () => {
    const cleaned = purgeWatermarks(text).cleanedText;
    await navigator.clipboard.writeText(cleaned);
    setCopiedClean(true);
    setTimeout(() => setCopiedClean(false), 1600);
  };

  const verdictDot =
    report.verdict === 'Likely Human'
      ? 'var(--positive)'
      : report.verdict === 'Mixed / Uncertain'
      ? 'var(--warning)'
      : 'var(--accent)';

  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">
            Entropy checker<span className="page-title-muted">{report.wordCount} words</span>
          </h1>
          <p className="page-sub">
            Measure zlib compression entropy, sentence burstiness, hidden Unicode watermarks, and 4-gram overlap
          </p>
        </div>
        <span className="tag tabular" style={{ height: 32, padding: '0 12px', fontSize: 13 }}>
          <span className="tag-dot" style={{ backgroundColor: verdictDot }} />
          {report.verdict} · {report.aiRiskScore}% risk
        </span>
      </div>

      {/* Stat Row */}
      <div className="stat-row">
        <SpotlightCard className="stat-card">
          <div className="stat-label">Pattern risk</div>
          <div
            className={`stat-value ${
              report.aiRiskScore >= 60
                ? 'c-accent'
                : report.aiRiskScore >= 32
                ? 'c-warning'
                : 'c-positive'
            }`}
          >
            <AnimatedNumber value={report.aiRiskScore} suffix="%" />
          </div>
          <div className="stat-delta">{report.verdict}</div>
        </SpotlightCard>

        <SpotlightCard className="stat-card">
          <div className="stat-label">Compression entropy</div>
          <div className="stat-value"><AnimatedNumber value={report.entropyScore} /></div>
          <div className="stat-delta">zlib ratio {report.compressionRatio}</div>
        </SpotlightCard>

        <SpotlightCard className="stat-card">
          <div className="stat-label">Sentence burstiness</div>
          <div className="stat-value"><AnimatedNumber value={report.burstinessScore} /></div>
          <div className="stat-delta">Avg {report.avgSentenceLength} words/sentence</div>
        </SpotlightCard>

        <SpotlightCard className="stat-card">
          <div className="stat-label">Hidden watermarks</div>
          <div className={`stat-value ${report.watermarkAudit.totalRemoved > 0 ? 'c-accent' : 'c-positive'}`}>
            <AnimatedNumber value={report.watermarkAudit.totalRemoved} />
          </div>
          <div className="stat-delta">{report.watermarkAudit.totalNormalized} exotic spaces or homoglyphs</div>
        </SpotlightCard>
      </div>

      {/* Mirrored Waveform Chart */}
      {report.sentences.length > 0 && (
        <CadenceWaveChart
          refinedSentences={report.sentences}
          sourceSentences={refReport?.sentences ?? []}
          title="Sentence rhythm profile"
          subtitle={
            refReport
              ? 'Candidate cadence (top) compared against reference draft (bottom)'
              : 'Sentence-by-sentence word count and risk markers across candidate text'
          }
        />
      )}

      {/* Inputs */}
      <div className="split-grid">
        <div className="card">
          <div className="card-head">
            <span className="card-title">Candidate text</span>
            <button type="button" className="btn btn-quiet" onClick={handleCopyCleaned}>
              {copiedClean ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
              {copiedClean ? 'Copied clean' : 'Copy watermark-free'}
            </button>
          </div>
          <textarea
            className="textarea"
            style={{ minHeight: 200 }}
            placeholder="Paste text to inspect"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        <div className="card">
          <div className="card-head">
            <span className="card-title">Reference text (optional)</span>
            {report.similarity && (
              <span className="tag tabular">4-gram overlap {report.similarity.containmentPercent}%</span>
            )}
          </div>
          <textarea
            className="textarea"
            style={{ minHeight: 200 }}
            placeholder="Paste a source draft to measure 4-gram overlap"
            value={referenceText}
            onChange={(e) => setReferenceText(e.target.value)}
          />
        </div>
      </div>

      {/* Asymmetric Diagnostics: Sentence Heatmap (2fr) + Audit Tables (1fr) */}
      <div className="asymmetric-grid">
        <div className="card">
          <div className="card-head">
            <span className="card-title">Sentence diagnostics</span>
            <span className="card-meta">{report.sentenceCount} sentences · {report.wordCount} words</span>
          </div>
          <div className="sentence-list">
            {report.sentences.map((s, idx) => (
              <div key={idx} className={`sentence-row ${s.risk}`}>
                <div>{s.text}</div>
                <div className="sentence-meta">
                  <span>S{idx + 1}</span>
                  <span>{s.wordCount} words</span>
                  <span>{s.risk} risk</span>
                  {s.flaggedAiCliches.length > 0 && (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      Matches: {s.flaggedAiCliches.join(', ')}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="section-stack">
          <div className="card">
            <div className="card-head">
              <span className="card-title">Watermark audit</span>
            </div>
            {report.watermarkAudit.findings.length === 0 ? (
              <div style={{ color: 'var(--positive)', fontSize: 13 }}>
                No invisible characters or homoglyphs detected
              </div>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Character</th>
                    <th>Code</th>
                    <th className="num">Count</th>
                  </tr>
                </thead>
                <tbody>
                  {report.watermarkAudit.findings.map((f, i) => (
                    <tr key={i}>
                      <td>{f.name}</td>
                      <td className="mono" style={{ color: 'var(--text-muted)' }}>{f.codePoint}</td>
                      <td className="num mono">{f.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <div className="card-head">
              <span className="card-title">Flagged phrases</span>
              <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {report.clicheHits.length}
              </span>
            </div>
            {report.clicheHits.length === 0 ? (
              <div style={{ color: 'var(--positive)', fontSize: 13 }}>No cliché phrases found</div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {report.clicheHits.map((c) => (
                  <span key={c} className="tag">
                    {c}
                  </span>
                ))}
              </div>
            )}

            {report.similarity && (
              <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--hairline)' }}>
                <div className="card-title" style={{ marginBottom: 8 }}>Reference overlap</div>
                <div className="mono" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                  Containment {report.similarity.containmentPercent}% · Jaccard {report.similarity.jaccardPercent}%
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

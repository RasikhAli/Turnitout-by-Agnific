import React, { useState } from 'react';
import { Copy, Check, Download } from 'lucide-react';
import {
  CitationResult,
  CitationStyle,
  DISCIPLINE_LABELS,
  DisciplineId,
  generateCitations,
} from '../engine/citationEngine';
import { triggerDownload } from '../engine/docProcessor';
import { trackEvent } from '../lib/analytics';

const SAMPLE_PAPER_TEXT = `Transformer neural architectures have reshaped natural language understanding by replacing recurrent sequence steps with parallel self-attention layers. Deep representation learning allows large-scale models to extract hierarchical features directly from raw text and sensor data. In information-theoretic analysis, compression and entropy provide practical bounds on predictability across long token streams. Meanwhile, empirical validation and careful experimental design remain essential for minimizing statistical bias in published findings.`;

interface CitationTabProps {
  initialText: string;
}

export const CitationTab: React.FC<CitationTabProps> = ({ initialText }) => {
  const [text, setText] = useState(initialText || SAMPLE_PAPER_TEXT);
  const [discipline, setDiscipline] = useState<DisciplineId | 'auto'>('auto');
  const [style, setStyle] = useState<CitationStyle>('apa');
  const [maxCitations, setMaxCitations] = useState<string>('auto');
  const [result, setResult] = useState<CitationResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleGenerate = () => {
    if (!text.trim()) return;
    const res = generateCitations(text, {
      discipline,
      style,
      maxCitations: maxCitations === 'auto' ? 'auto' : Number(maxCitations),
    });
    setResult(res);
    void trackEvent({
      feature: 'citations',
      detail: `${DISCIPLINE_LABELS[res.detectedDiscipline]} · ${style.toUpperCase()}`,
      wordCount: text.trim().split(/\s+/).filter(Boolean).length,
      editsApplied: res.inserted.length,
    });
  };

  const copyContent = async (key: string, content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1600);
  };

  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <h1 className="page-title">Citations</h1>
          <p className="page-sub">
            Match passages to foundational references and export APA, IEEE, LaTeX, BibTeX, and JSON
          </p>
        </div>
      </div>

      <div className="card">
        <div className="controls-bar" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          <div className="field">
            <label className="field-label" htmlFor="disc-select">Discipline</label>
            <select
              id="disc-select"
              className="select"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as DisciplineId | 'auto')}
            >
              <option value="auto">Auto-detect</option>
              {(Object.entries(DISCIPLINE_LABELS) as Array<[DisciplineId, string]>).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="style-select">Format</label>
            <select
              id="style-select"
              className="select"
              value={style}
              onChange={(e) => setStyle(e.target.value as CitationStyle)}
            >
              <option value="apa">APA (Author, Year)</option>
              <option value="ieee">IEEE [1]</option>
              <option value="latex">LaTeX \cite&#123;key&#125;</option>
            </select>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="density-select">Count</label>
            <select
              id="density-select"
              className="select"
              value={maxCitations}
              onChange={(e) => setMaxCitations(e.target.value)}
            >
              <option value="auto">Auto</option>
              <option value="1">1</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
            </select>
          </div>
        </div>

        <div className="split-grid">
          <div>
            <div className="card-head" style={{ marginBottom: 8 }}>
              <span className="card-title">Passage</span>
            </div>
            <textarea
              className="textarea"
              style={{ minHeight: 240 }}
              placeholder="Paste academic text"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>

          <div>
            <div className="card-head" style={{ marginBottom: 8 }}>
              <span className="card-title">Cited text</span>
              {result && (
                <div className="action-group">
                  <span className="tag">{DISCIPLINE_LABELS[result.detectedDiscipline]}</span>
                  <button
                    type="button"
                    className="btn btn-quiet"
                    onClick={() => copyContent('text', result.annotatedText)}
                  >
                    {copiedKey === 'text' ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                    {copiedKey === 'text' ? 'Copied' : 'Copy'}
                  </button>
                </div>
              )}
            </div>
            <textarea
              readOnly
              className="textarea"
              style={{ minHeight: 240 }}
              placeholder="Generated citations appear here"
              value={result ? result.annotatedText : ''}
            />
          </div>
        </div>

        <div className="action-bar">
          <button type="button" className="btn btn-primary" disabled={!text.trim()} onClick={handleGenerate}>
            Generate citations
          </button>
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            Verify every reference against your claim before submission
          </span>
        </div>
      </div>

      {result && (
        <div className="split-grid">
          <div className="card">
            <div className="card-head">
              <span className="card-title">BibTeX</span>
              <div className="action-group">
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => copyContent('bib', result.bibtex)}
                >
                  {copiedKey === 'bib' ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                  Copy
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() =>
                    triggerDownload(
                      new Blob([result.bibtex], { type: 'text/plain;charset=utf-8' }),
                      'Turnitout_by_Agnific_citations.bib'
                    )
                  }
                >
                  <Download size={16} strokeWidth={1.5} />
                  .bib
                </button>
              </div>
            </div>
            <pre className="code-block">{result.bibtex}</pre>
          </div>

          <div className="card">
            <div className="card-head">
              <span className="card-title">JSON</span>
              <div className="action-group">
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => copyContent('json', result.jsonExport)}
                >
                  {copiedKey === 'json' ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                  Copy
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() =>
                    triggerDownload(
                      new Blob([result.jsonExport], { type: 'application/json;charset=utf-8' }),
                      'Turnitout_by_Agnific_citations.json'
                    )
                  }
                >
                  <Download size={16} strokeWidth={1.5} />
                  .json
                </button>
              </div>
            </div>
            <pre className="code-block">{result.jsonExport}</pre>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Download, Upload, Shuffle, Archive, Trash2, RotateCcw } from 'lucide-react';
import {
  DEFAULT_HUMANIZE_OPTIONS,
  HumanizeIntensity,
  HumanizeOptions,
  HumanizeResult,
  HumanizeTone,
  computeWordDiff,
  countWords,
  humanizeText,
} from '../engine/humanizer';
import { DocumentMode } from '../engine/masker';
import { analyzeEntropyAndSignature } from '../engine/entropyChecker';
import {
  createBrandedZipBundle,
  ProcessedFileItem,
  processUploadedFiles,
  triggerDownload,
} from '../engine/docProcessor';
import { CadenceWaveChart } from './CadenceWaveChart';
import { AnimatedNumber } from './AnimatedNumber';
import { SpotlightCard } from './SpotlightCard';
import { RiskGauge } from './RiskGauge';
import { SignalMarquee } from './SignalMarquee';
import { DocumentInsightsModal } from './DocumentInsightsModal';
import { trackEvent } from '../lib/analytics';

const SAMPLE_AI_TEXT = `In today's fast-paced world, it is important to note that artificial intelligence plays a pivotal role in modern academic research. Furthermore, researchers increasingly utilize large language models to delve into multifaceted datasets — uncovering hidden patterns — and generate comprehensive overviews of existing literature. However, it is worth noting that automated outputs often exhibit uniform sentence structures and predictable phrasing. Moreover, this phenomenon underscores the importance of establishing a robust framework to facilitate authentic human expression. In conclusion, it can be seen that thoughtful editorial refinement is of paramount importance for ensuring clarity, originality, and scholarly rigor (Vaswani et al., 2017).`;

const SAMPLE_LATEX = `\\section{Introduction}
In today's fast-paced world, it is important to note that neural architectures play a pivotal role in sequence modeling \\cite{vaswani2017attention}. Furthermore, modern pipelines utilize scaled dot-product attention:
\\begin{equation}
\\mathrm{Attention}(Q, K, V) = \\mathrm{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V
\\end{equation}
Moreover, this comprehensive overview demonstrates how deterministic preprocessing can enhance clarity while preserving $99.4\\%$ of mathematical notation.`;

const SAMPLE_CODE = `# In today's fast-paced world, this module utilizes a robust framework
# to delve into streaming telemetry and ensure optimal throughput.
def normalize_scores(values: list[float]) -> list[float]:
    """Furthermore, it is important to note that this function leverages
    min-max scaling to facilitate consistent downstream evaluation."""
    if not values:
        return []
    low, high = min(values), max(values)
    span = high - low or 1.0
    return [(v - low) / span for v in values]`;

const MODE_LABELS: Record<DocumentMode, string> = {
  text: 'Prose',
  latex: 'LaTeX',
  code: 'Source code',
};

interface HumanizerTabProps {
  externalMode: DocumentMode;
  onModeChange: (mode: DocumentMode) => void;
  onSendToChecker: (text: string, originalText: string) => void;
  onSendToCitations: (text: string) => void;
}

export const HumanizerTab: React.FC<HumanizerTabProps> = ({
  externalMode,
  onModeChange,
  onSendToChecker,
  onSendToCitations,
}) => {
  const [inputText, setInputText] = useState<string>(SAMPLE_AI_TEXT);
  const [options, setOptions] = useState<HumanizeOptions>({
    ...DEFAULT_HUMANIZE_OPTIONS,
    mode: externalMode,
  });
  const [result, setResult] = useState<HumanizeResult | null>(null);
  const [viewMode, setViewMode] = useState<'clean' | 'sync' | 'diff'>('clean');
  const [changedOnly, setChangedOnly] = useState(false);
  const [copied, setCopied] = useState(false);

  const srcTextareaRef = useRef<HTMLTextAreaElement>(null);
  const outTextareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollLockRef = useRef<'src' | 'out' | null>(null);
  const scrollRafRef = useRef<number>(0);

  const handleTextareaScroll = (source: 'src' | 'out') => {
    if (scrollLockRef.current && scrollLockRef.current !== source) return;
    const from = source === 'src' ? srcTextareaRef.current : outTextareaRef.current;
    const to = source === 'src' ? outTextareaRef.current : srcTextareaRef.current;
    if (!from || !to) return;

    const fromMax = from.scrollHeight - from.clientHeight;
    const toMax = to.scrollHeight - to.clientHeight;
    if (fromMax <= 0 || toMax <= 0) return;

    scrollLockRef.current = source;
    to.scrollTop = (from.scrollTop / fromMax) * toMax;
    cancelAnimationFrame(scrollRafRef.current);
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollLockRef.current = null;
    });
  };

  const [dragging, setDragging] = useState(false);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [processedFiles, setProcessedFiles] = useState<ProcessedFileItem[]>([]);
  const [activeFileName, setActiveFileName] = useState<string | null>(null);
  const [modalFileItem, setModalFileItem] = useState<ProcessedFileItem | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOptions((prev) => (prev.mode === externalMode ? prev : { ...prev, mode: externalMode }));
  }, [externalMode]);

  const setMode = (mode: DocumentMode) => {
    setOptions((o) => ({ ...o, mode }));
    onModeChange(mode);
  };

  const runHumanizer = (customSeed?: number, textOverride?: string) => {
    const src = textOverride ?? inputText;
    if (!src.trim()) return;
    const before = analyzeEntropyAndSignature(src);
    const res = humanizeText(src, { ...options, seed: customSeed });
    const after = analyzeEntropyAndSignature(res.output);
    setResult(res);
    void trackEvent({
      feature: 'humanizer',
      detail: `${options.mode} · ${options.intensity} · ${options.tone}`,
      wordCount: res.outputWordCount,
      editsApplied: res.totalChanges,
      riskBefore: before.aiRiskScore,
      riskAfter: after.aiRiskScore,
      watermarksRemoved: res.watermarkAudit.totalRemoved,
    });
  };

  const handleAcceptAndRerun = () => {
    if (!result) return;
    setInputText(result.output);
    runHumanizer(undefined, result.output);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      runHumanizer(options.seed);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleDownloadTxt = () => {
    if (!result) return;
    const ext = options.mode === 'latex' ? 'tex' : 'txt';
    const blob = new Blob([result.output], { type: 'text/plain;charset=utf-8' });
    triggerDownload(blob, `Turnitout_by_Agnific_output.${ext}`);
  };

  const inspectProcessedFile = (item: ProcessedFileItem, openPopup = false) => {
    setInputText(item.originalText);
    setResult(item.stats);
    setActiveFileName(item.originalName);
    if (openPopup) {
      setModalFileItem(item);
    }
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setProcessingFiles(true);
    setFileError(null);
    try {
      const processed = await processUploadedFiles(Array.from(files), options, true);
      setProcessedFiles((prev) => [...processed, ...prev]);
      if (processed.length > 0) {
        inspectProcessedFile(processed[0]);
      }
      const totalWords = processed.reduce((s, p) => s + p.stats.outputWordCount, 0);
      const totalEdits = processed.reduce((s, p) => s + p.stats.totalChanges, 0);
      const totalWatermarks = processed.reduce((s, p) => s + p.stats.watermarkAudit.totalRemoved, 0);
      const firstBefore = processed[0] ? analyzeEntropyAndSignature(processed[0].originalText).aiRiskScore : undefined;
      const firstAfter = processed[0] ? analyzeEntropyAndSignature(processed[0].previewText).aiRiskScore : undefined;
      void trackEvent({
        feature: 'batch_files',
        detail: `${processed.length} file(s) · ${processed[0]?.originalName ?? ''}`,
        wordCount: totalWords,
        editsApplied: totalEdits,
        riskBefore: firstBefore,
        riskAfter: firstAfter,
        watermarksRemoved: totalWatermarks,
      });
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to process file');
    } finally {
      setProcessingFiles(false);
    }
  };

  const handleDownloadAllZip = async () => {
    if (processedFiles.length === 0) return;
    const bundle = await createBrandedZipBundle(
      processedFiles.map((f) => ({ filename: f.outputName, content: f.blob }))
    );
    triggerDownload(bundle.blob, bundle.filename);
  };

  const toggleOption = (key: keyof HumanizeOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const beforeCheck = useMemo(
    () => (inputText.trim() ? analyzeEntropyAndSignature(inputText) : null),
    [inputText]
  );
  const afterCheck = useMemo(
    () => (result ? analyzeEntropyAndSignature(result.output) : null),
    [result]
  );

  // Paragraph-by-paragraph diff so 10,000+ word documents highlight accurately & scroll at 60fps
  const paragraphDiffs = useMemo(() => {
    if (!result) return [];
    const origParas = inputText.split(/\n{2,}/).filter((p) => p.trim().length > 0);
    const revParas = result.output.split(/\n{2,}/).filter((p) => p.trim().length > 0);
    const maxLen = Math.max(origParas.length, revParas.length);
    const rows: Array<{
      index: number;
      tokens: ReturnType<typeof computeWordDiff>;
      changed: boolean;
    }> = [];
    for (let i = 0; i < maxLen; i++) {
      const tokens = computeWordDiff(origParas[i] ?? '', revParas[i] ?? '');
      rows.push({
        index: i,
        tokens,
        changed: tokens.some((t) => t.type !== 'same'),
      });
    }
    return rows;
  }, [inputText, result]);

  const visibleDiffs = useMemo(
    () => (changedOnly ? paragraphDiffs.filter((p) => p.changed) : paragraphDiffs),
    [paragraphDiffs, changedOnly]
  );

  const srcWords = countWords(inputText);
  const readMins = Math.max(1, Math.round(srcWords / 220));

  return (
    <div className="section-stack">
      {/* Flagship Hero Command Bento + Live Risk Instrument */}
      <div className="hero-bento">
        <div className="hero-card beam-frame">
          <div className="hero-brand-head">
            <img
              src="/assets/turnitout-logo-emblem.png"
              alt="Turnitout by Agnific"
              className="hero-emblem"
            />
            <div>
              <h1 className="hero-display">
                Rewrite rhythm. Purge watermarks. Keep every fact.
              </h1>
              <p className="hero-lead">
                Deterministic, zero-AI prose refinement for students and professionals — 100% local in your browser with LaTeX, citation, and DOCX XML protection.
              </p>
            </div>
          </div>

          <div className="mode-bento-grid" role="group" aria-label="Workspace mode presets">
            <button
              type="button"
              className={`mode-tile ${options.mode === 'text' ? 'active' : ''}`}
              onClick={() => {
                setMode('text');
                setInputText(SAMPLE_AI_TEXT);
                setResult(null);
              }}
            >
              <div className="mode-tile-title">
                <span>Prose & Essays</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>.docx</span>
              </div>
              <div className="mode-tile-desc">Best-of-5 seed rhythm & cliché removal</div>
            </button>

            <button
              type="button"
              className={`mode-tile ${options.mode === 'latex' ? 'active' : ''}`}
              onClick={() => {
                setMode('latex');
                setInputText(SAMPLE_LATEX);
                setResult(null);
              }}
            >
              <div className="mode-tile-title">
                <span>LaTeX Manuscript</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>.tex</span>
              </div>
              <div className="mode-tile-desc">Locks equations, macros & \cite&#123;&#125;</div>
            </button>

            <button
              type="button"
              className={`mode-tile ${options.mode === 'code' ? 'active' : ''}`}
              onClick={() => {
                setMode('code');
                setInputText(SAMPLE_CODE);
                setResult(null);
              }}
            >
              <div className="mode-tile-title">
                <span>Source Comments</span>
                <span className="mono" style={{ fontSize: 11, color: 'var(--text-muted)' }}>.py/.ts</span>
              </div>
              <div className="mode-tile-desc">Edits docstrings only, code untouched</div>
            </button>
          </div>
        </div>

        <div className="instrument-card">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <div>
              <div className="card-title">Live detector telemetry</div>
              <div className="card-meta">Real-time zlib entropy & burstiness readout</div>
            </div>
            <span className="tag">{MODE_LABELS[options.mode]}</span>
          </div>

          <div className="gauge-pair">
            <RiskGauge score={beforeCheck?.aiRiskScore ?? 0} label="Source draft" />
            <div style={{ color: 'var(--text-muted)', fontFamily: 'IBM Plex Mono, monospace', fontSize: 16 }}>
              →
            </div>
            <RiskGauge
              score={afterCheck ? afterCheck.aiRiskScore : beforeCheck?.aiRiskScore ?? 0}
              label={afterCheck ? 'Refined output' : 'Run to compare'}
            />
          </div>

          <div className="instrument-foot">
            <div className="mini-metric">
              <span className="mini-metric-label">Burstiness</span>
              <span className="mini-metric-val">
                <AnimatedNumber value={afterCheck?.burstinessScore ?? beforeCheck?.burstinessScore ?? 0} />
              </span>
            </div>
            <div className="mini-metric">
              <span className="mini-metric-label">Entropy</span>
              <span className="mini-metric-val">
                <AnimatedNumber value={afterCheck?.entropyScore ?? beforeCheck?.entropyScore ?? 0} />
              </span>
            </div>
            <div className="mini-metric">
              <span className="mini-metric-label">Watermarks</span>
              <span className="mini-metric-val">
                <AnimatedNumber value={result?.watermarkAudit.totalRemoved ?? beforeCheck?.watermarkAudit.totalRemoved ?? 0} />
              </span>
            </div>
          </div>
        </div>
      </div>

      <SignalMarquee />

      {/* Unified Split Manuscript Workbench */}
      <div className="manuscript-frame beam-frame">
        <div className="manuscript-toolbar">
          <div className="controls-bar">
            <div className="field">
              <label className="field-label" htmlFor="mode-select">Document mode</label>
              <select
                id="mode-select"
                className="select"
                value={options.mode}
                onChange={(e) => setMode(e.target.value as DocumentMode)}
              >
                <option value="text">Prose and essays</option>
                <option value="latex">LaTeX (.tex)</option>
                <option value="code">Source code comments</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="intensity-select">Intensity</label>
              <select
                id="intensity-select"
                className="select"
                value={options.intensity}
                onChange={(e) => setOptions((o) => ({ ...o, intensity: e.target.value as HumanizeIntensity }))}
              >
                <option value="light">Light edit</option>
                <option value="balanced">Balanced</option>
                <option value="academic">Academic</option>
                <option value="deep">Deep restructure</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="tone-select">Register</label>
              <select
                id="tone-select"
                className="select"
                value={options.tone}
                onChange={(e) => setOptions((o) => ({ ...o, tone: e.target.value as HumanizeTone }))}
              >
                <option value="academic">Academic</option>
                <option value="professional">Professional</option>
                <option value="natural">Natural</option>
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="seed-input">Seed</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="seed-input"
                  type="number"
                  className="input mono"
                  style={{ width: '100%' }}
                  placeholder="Auto best-of-5"
                  value={options.seed ?? ''}
                  onChange={(e) =>
                    setOptions((o) => ({
                      ...o,
                      seed: e.target.value ? Number(e.target.value) : undefined,
                    }))
                  }
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ padding: '0 10px' }}
                  title="Run with new random seed"
                  onClick={() => {
                    const nextSeed = Math.floor(Math.random() * 900000 + 100000);
                    setOptions((o) => ({ ...o, seed: nextSeed }));
                    runHumanizer(nextSeed);
                  }}
                >
                  <Shuffle size={16} strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>

          <div className="rules-row">
            {(
              [
                ['purgeWatermarks', 'Purge watermarks'],
                ['removeAiCliches', 'Strip clichés'],
                ['lexicalVariation', 'Lexical variety'],
                ['discourseRotation', 'Rotate transitions'],
                ['cadenceRestructure', 'Vary cadence'],
                ['normalizeEmDashes', 'Normalize em-dashes'],
                ['preserveQuotes', 'Lock quotes'],
                ['preserveCitations', 'Lock citations'],
                ['preserveWordCount', 'Lock word count'],
              ] as Array<[keyof HumanizeOptions, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`rule-toggle ${options[key] ? 'on' : ''}`}
                onClick={() => toggleOption(key)}
              >
                <span className="rule-indicator" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'sync' && result ? (
          <div>
            <div className="pane-head" style={{ padding: '0 20px' }}>
              <div className="action-group">
                <span className="card-title">Synced side-by-side highlights</span>
                {activeFileName && (
                  <span className="tag" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activeFileName}
                  </span>
                )}
                <button
                  type="button"
                  className={`rule-toggle ${changedOnly ? 'on' : ''}`}
                  onClick={() => setChangedOnly((v) => !v)}
                >
                  <span className="rule-indicator" aria-hidden="true" />
                  Changed only ({paragraphDiffs.filter((p) => p.changed).length})
                </button>
              </div>
              <div className="action-group">
                <div className="segmented" role="group" aria-label="Output display mode">
                  <button
                    type="button"
                    className="seg-btn"
                    onClick={() => setViewMode('clean')}
                  >
                    Edit / Clean
                  </button>
                  <button
                    type="button"
                    className="seg-btn active"
                    onClick={() => setViewMode('sync')}
                  >
                    Highlighted sync
                  </button>
                  <button
                    type="button"
                    className="seg-btn"
                    onClick={() => setViewMode('diff')}
                  >
                    Proofreader diff
                  </button>
                </div>
                <button type="button" className="btn btn-quiet" onClick={handleCopy}>
                  {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" className="btn btn-quiet" onClick={handleDownloadTxt}>
                  <Download size={16} strokeWidth={1.5} />
                  Export
                </button>
              </div>
            </div>

            <div className="synced-diff-header">
              <div className="synced-diff-head-cell">
                <span>Source (removed / replaced)</span>
                <span className="tag-dot" style={{ backgroundColor: 'var(--accent)' }} />
              </div>
              <div className="synced-diff-head-cell">
                <span>Refined output (new phrasing)</span>
                <span className="tag-dot" style={{ backgroundColor: 'var(--positive)' }} />
              </div>
            </div>

            <div className="synced-diff-viewport" style={{ maxHeight: 460 }}>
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

            <div className="pane-status">
              <span>{srcWords.toLocaleString()} → {result.outputWordCount.toLocaleString()} words · {result.totalChanges.toLocaleString()} edits</span>
              <span>Seed #{result.seedUsed}</span>
            </div>
          </div>
        ) : (
        <div className="manuscript-panes">
          {/* Left Source Pane */}
          <div className="manuscript-pane">
            <div className="pane-head">
              <div className="action-group">
                <span className="card-title">Source</span>
                {activeFileName && (
                  <span className="tag" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {activeFileName}
                  </span>
                )}
              </div>
              <div className="action-group">
                {beforeCheck && (
                  <span className="tag tabular">
                    <span
                      className="tag-dot"
                      style={{
                        backgroundColor:
                          beforeCheck.aiRiskScore >= 60
                            ? 'var(--accent)'
                            : beforeCheck.aiRiskScore >= 32
                            ? 'var(--warning)'
                            : 'var(--positive)',
                      }}
                    />
                    Risk {beforeCheck.aiRiskScore}%
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => {
                    setInputText('');
                    setResult(null);
                    setActiveFileName(null);
                  }}
                >
                  <Trash2 size={16} strokeWidth={1.5} />
                  Clear
                </button>
              </div>
            </div>

            <textarea
              ref={srcTextareaRef}
              className={`pane-editor ${options.mode !== 'text' ? 'code-font' : ''}`}
              placeholder="Paste text, LaTeX, or source code"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onScroll={() => handleTextareaScroll('src')}
            />

            <div className="pane-status">
              <span>{srcWords} words · {beforeCheck?.sentenceCount ?? 0} sentences</span>
              <span>~{readMins} min read</span>
            </div>
          </div>

          {/* Right Output / Diff Pane */}
          <div className="manuscript-pane">
            <div className="pane-head">
              <div className="segmented" role="group" aria-label="Output display mode">
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'clean' ? 'active' : ''}`}
                  onClick={() => setViewMode('clean')}
                >
                  Edit / Clean
                </button>
                <button
                  type="button"
                  className="seg-btn"
                  disabled={!result}
                  onClick={() => setViewMode('sync')}
                >
                  Highlighted sync
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'diff' ? 'active' : ''}`}
                  disabled={!result}
                  onClick={() => setViewMode('diff')}
                >
                  Proofreader diff
                </button>
              </div>

              <div className="action-group">
                {afterCheck && (
                  <span className="tag tabular">
                    <span
                      className="tag-dot"
                      style={{
                        backgroundColor:
                          afterCheck.aiRiskScore >= 60
                            ? 'var(--accent)'
                            : afterCheck.aiRiskScore >= 32
                            ? 'var(--warning)'
                            : 'var(--positive)',
                      }}
                    />
                    Risk {afterCheck.aiRiskScore}%
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={!result}
                  onClick={handleCopy}
                >
                  {copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  disabled={!result}
                  onClick={handleDownloadTxt}
                >
                  <Download size={16} strokeWidth={1.5} />
                  Export
                </button>
              </div>
            </div>

            {viewMode === 'diff' && result ? (
              <div className="pane-diff">
                {paragraphDiffs.map((p) => (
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
            ) : (
              <textarea
                ref={outTextareaRef}
                readOnly
                className={`pane-editor ${options.mode !== 'text' ? 'code-font' : ''}`}
                placeholder="Run refinement to view output"
                value={result ? result.output : ''}
                onScroll={() => handleTextareaScroll('out')}
              />
            )}

            <div className="pane-status">
              <span>
                {result
                  ? `${result.outputWordCount} words · ${result.totalChanges} edits`
                  : 'Ready'}
              </span>
              <span>
                {result ? `Seed #${result.seedUsed}` : 'Auto best-of-5'}
              </span>
            </div>
          </div>
        </div>
        )}

        <div className="manuscript-footer">
          <div className="action-group">
            <button
              type="button"
              className="btn btn-primary btn-shimmer"
              disabled={!inputText.trim()}
              onClick={() => runHumanizer(options.seed)}
            >
              <span>Run humanizer</span>
              <span className="keycap">Ctrl+↵</span>
            </button>

            {result && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleAcceptAndRerun}
                  title="Promote output to source and run a second pass"
                >
                  <RotateCcw size={16} strokeWidth={1.5} />
                  Refine again
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => onSendToChecker(result.output, inputText)}
                >
                  Entropy report
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => onSendToCitations(result.output)}
                >
                  Add citations
                </button>
              </>
            )}
          </div>

          {result && (
            <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {result.maskedTokensCount} protected tokens locked
            </span>
          )}
        </div>
      </div>

      {/* Results Stat Row + Mirrored Cadence Waveform Moment */}
      {result && beforeCheck && afterCheck && (
        <>
          <div className="stat-row">
            <SpotlightCard className="stat-card">
              <div className="stat-label">Pattern risk</div>
              <div className={`stat-value ${afterCheck.aiRiskScore < beforeCheck.aiRiskScore ? 'c-positive' : ''}`}>
                <AnimatedNumber value={afterCheck.aiRiskScore} suffix="%" />
              </div>
              <div className="stat-delta">
                {afterCheck.aiRiskScore - beforeCheck.aiRiskScore} pts vs source ({beforeCheck.aiRiskScore}%)
              </div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Sentence burstiness</div>
              <div className="stat-value"><AnimatedNumber value={afterCheck.burstinessScore} /></div>
              <div className="stat-delta">
                {afterCheck.burstinessScore >= beforeCheck.burstinessScore ? '+' : ''}
                {afterCheck.burstinessScore - beforeCheck.burstinessScore} vs source ({beforeCheck.burstinessScore})
              </div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Word count</div>
              <div className="stat-value"><AnimatedNumber value={result.outputWordCount} /></div>
              <div className="stat-delta">
                {result.wordDeltaPercent > 0 ? `+${result.wordDeltaPercent}%` : `${result.wordDeltaPercent}%`} vs {result.originalWordCount} words
              </div>
            </SpotlightCard>

            <SpotlightCard className="stat-card">
              <div className="stat-label">Edits applied</div>
              <div className="stat-value"><AnimatedNumber value={result.totalChanges} /></div>
              <div className="stat-delta">
                {result.watermarkAudit.totalRemoved} watermarks stripped
              </div>
            </SpotlightCard>
          </div>

          <div className="asymmetric-grid">
            <CadenceWaveChart
              refinedSentences={afterCheck.sentences}
              sourceSentences={beforeCheck.sentences}
            />

            <div className="card">
              <div className="card-head">
                <span className="card-title">Pass breakdown</span>
                <span className="mono" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  {result.totalChanges} total
                </span>
              </div>
              <table className="data-table">
                <tbody>
                  {result.stageStats.map((st) => (
                    <tr key={st.name}>
                      <td style={{ color: 'var(--text-secondary)', padding: '9px 0' }}>{st.name}</td>
                      <td className="num mono" style={{ padding: '9px 0' }}>{st.changes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Batch Document Processor */}
      <div className="card">
        <div className="card-head">
          <div>
            <div className="card-title">Batch document processor</div>
            <div className="card-meta">
              Edits Word (.docx) XML in-place while preserving layout and stripping author metadata; also accepts .tex, .txt, .md, and source code
            </div>
          </div>
          {processedFiles.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={handleDownloadAllZip}>
              <Archive size={16} strokeWidth={1.5} />
              Download ZIP ({processedFiles.length})
            </button>
          )}
        </div>

        <div
          className={`dropzone ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".docx,.tex,.txt,.md,.py,.js,.ts,.tsx,.jsx,.java,.cpp,.c,.cs,.go,.rs"
            style={{ display: 'none' }}
            onChange={(e) => handleFilesSelected(e.target.files)}
          />
          <Upload size={16} strokeWidth={1.5} style={{ color: 'var(--text-muted)', marginBottom: 8 }} />
          <div style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
            {processingFiles ? 'Processing files locally' : 'Drop files here or click to browse'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
            .docx, .tex, .txt, .md, .py, .js, .ts, .java, .cpp, .cs, .go, .rs
          </div>
        </div>

        {fileError && (
          <div style={{ marginTop: 12, color: 'var(--negative)', fontSize: 13 }}>{fileError}</div>
        )}

        {processedFiles.length > 0 && (
          <div className="file-list">
            {processedFiles.map((item, idx) => (
              <div className="file-row" key={`${item.outputName}-${idx}`}>
                <div>
                  <div style={{ fontWeight: 500, fontSize: 14 }}>{item.outputName}</div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    {item.stats.originalWordCount} → {item.stats.outputWordCount} words · {item.stats.totalChanges} edits · {item.stats.watermarkAudit.totalRemoved} watermarks
                  </div>
                </div>
                <div className="action-group">
                  <button
                    type="button"
                    className={`btn ${activeFileName === item.originalName ? 'btn-primary' : 'btn-secondary'}`}
                    onClick={() => inspectProcessedFile(item, true)}
                  >
                    View insights
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => triggerDownload(item.blob, item.outputName)}
                  >
                    <Download size={16} strokeWidth={1.5} />
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <DocumentInsightsModal item={modalFileItem} onClose={() => setModalFileItem(null)} />
    </div>
  );
};

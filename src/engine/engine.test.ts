import { describe, it, expect } from 'vitest';
import { purgeWatermarks } from './watermarkPurger';
import { humanizeText } from './humanizer';
import { analyzeEntropyAndSignature } from './entropyChecker';
import { generateCitations } from './citationEngine';
import { calculateTurnitinPricing } from '../components/TurnitinReportModal';
import { validateDocumentFile } from './docProcessor';

describe('Turnitout by Agnific — Core Deterministic Engines', () => {
  it('purges zero-width characters, exotic spaces, and homoglyphs', () => {
    const dirty = 'Hello\u200B world\u00A0from\uFEFF \u0410gnific!';
    const audit = purgeWatermarks(dirty);
    expect(audit.totalRemoved).toBe(2); // U+200B and U+FEFF
    expect(audit.totalNormalized).toBe(2); // U+00A0 and Cyrillic A
    expect(audit.cleanedText).toBe('Hello world from Agnific!');
  });

  it('deterministically humanizes AI clichés with the same seed and lowers AI-pattern risk', () => {
    const sample =
      "In today's fast-paced world, it is important to note that researchers utilize multifaceted frameworks to delve into complex data — uncovering insights — and demonstrate significant progress. Furthermore, it is worth noting that this plays a pivotal role in modern work (Vaswani et al., 2017).";
    const run1 = humanizeText(sample, { seed: 424242, intensity: 'deep' });
    const run2 = humanizeText(sample, { seed: 424242, intensity: 'deep' });

    expect(run1.output).toBe(run2.output);
    expect(run1.totalChanges).toBeGreaterThan(5);
    // Preserves APA citation verbatim
    expect(run1.output).toContain('(Vaswani et al., 2017)');

    const before = analyzeEntropyAndSignature(sample);
    const after = analyzeEntropyAndSignature(run1.output);
    expect(after.aiRiskScore).toBeLessThan(before.aiRiskScore);
  });

  it('preserves LaTeX equations, macros, and citations byte-for-byte', () => {
    const latex =
      "\\section{Method}\nIn today's fast-paced world, we utilize \\cite{vaswani2017attention} with accuracy $99.4\\%$:\n\\begin{equation}\nE = mc^2\n\\end{equation}";
    const res = humanizeText(latex, { mode: 'latex', seed: 12345 });
    expect(res.output).toContain('\\section{Method}');
    expect(res.output).toContain('\\cite{vaswani2017attention}');
    expect(res.output).toContain('$99.4\\%$');
    expect(res.output).toContain('\\begin{equation}\nE = mc^2\n\\end{equation}');
  });

  it('only humanizes comments and docstrings in source code mode', () => {
    const code = `# In today's fast-paced world, we utilize fast sorting.\ndef solve(items):\n    """Furthermore, it is important to note this leverages built-in sort."""\n    return sorted(items)\n`;
    const res = humanizeText(code, { mode: 'code', seed: 999 });
    expect(res.output).toContain('def solve(items):');
    expect(res.output).toContain('return sorted(items)');
    expect(res.output).not.toContain("In today's fast-paced world");
  });

  it('computes zlib entropy, burstiness, and 4-gram similarity', () => {
    const a = 'The quick brown fox jumps over the lazy dog in the quiet forest every morning.';
    const b = 'The quick brown fox jumps over the lazy dog near the quiet river each evening.';
    const report = analyzeEntropyAndSignature(a, b);
    expect(report.compressionRatio).toBeGreaterThan(0);
    expect(report.similarity).toBeDefined();
    expect(report.similarity!.containmentPercent).toBeGreaterThan(20);
  });

  it('detects discipline and generates inline citations + BibTeX', () => {
    const text =
      'Transformer neural networks and self-attention layers have transformed natural language processing tasks across modern benchmarks. Information entropy and compression also guide sequence modeling.';
    const cited = generateCitations(text, { discipline: 'auto', style: 'latex', maxCitations: 2 });
    expect(cited.detectedDiscipline).toBe('computer_science');
    expect(cited.inserted.length).toBeGreaterThanOrEqual(1);
    expect(cited.annotatedText).toContain('\\cite{');
    expect(cited.bibtex).toContain('@article{');
  });

  it('produces word-level Proofreader Diff tokens and respects auto-optimize seed mode', () => {
    const sample =
      "In today's fast-paced world, it is important to note that researchers utilize robust frameworks to delve into multifaceted datasets. Furthermore, this is characterized by predictable phrasing.";
    const res = humanizeText(sample, { autoOptimizeSeed: true, intensity: 'deep' });
    expect(res.diff.some((d) => d.type === 'removed')).toBe(true);
    expect(res.diff.some((d) => d.type === 'added')).toBe(true);
    expect(res.output).not.toContain('delve into');
    expect(res.output).not.toContain('robust frameworks');
  });

  it('refines unseen academic essays with nominalization, lexical variety, and opener diversity', () => {
    const essay =
      'In order to conduct an analysis of urban transit systems, planners must take into account a large number of complex factors. The majority of traditional approaches rely on static schedules that frequently fail to provide accurate outcomes during peak demand. The system requires reliable data in the event that delays occur on a daily basis.';
    const res = humanizeText(essay, { intensity: 'deep', tone: 'academic' });
    expect(res.totalChanges).toBeGreaterThanOrEqual(8);
    expect(res.output).not.toContain('In order to');
    expect(res.output).not.toContain('a large number of');
    expect(res.output).not.toContain('on a daily basis');
  });

  it('calculates Turnitin report volume discounts accurately (20% at 2+, 30% at 5+)', () => {
    const one = calculateTurnitinPricing(1);
    expect(one.totalPkr).toBe(550);
    expect(one.totalUsd).toBe(2);
    expect(one.discountPercent).toBe(0);

    const two = calculateTurnitinPricing(2);
    expect(two.discountPercent).toBe(20);
    expect(two.totalPkr).toBe(880);
    expect(two.totalUsd).toBe(3.2);

    const five = calculateTurnitinPricing(5);
    expect(five.discountPercent).toBe(30);
    expect(five.totalPkr).toBe(1925);
    expect(five.totalUsd).toBe(7);
  });

  it('rejects images, PDFs, and unsupported files while allowing docx, tex, and code', () => {
    expect(validateDocumentFile({ name: 'IMG-20261215-WA0012.jpg', type: 'image/jpeg' }).valid).toBe(false);
    expect(validateDocumentFile({ name: 'thesis.pdf', type: 'application/pdf' }).valid).toBe(false);
    expect(validateDocumentFile({ name: 'setup.exe', type: 'application/octet-stream' }).valid).toBe(false);
    expect(validateDocumentFile({ name: 'FYP_Report.docx', size: 1024 * 500 }).valid).toBe(true);
    expect(validateDocumentFile({ name: 'paper.tex', size: 2048 }).valid).toBe(true);
    expect(validateDocumentFile({ name: 'main.py', size: 1024 }).valid).toBe(true);
  });
});

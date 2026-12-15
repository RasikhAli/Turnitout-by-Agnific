import pako from 'pako';
import { purgeWatermarks, WatermarkAuditResult } from './watermarkPurger';

export interface SentenceMetric {
  text: string;
  wordCount: number;
  flaggedAiCliches: string[];
  risk: 'low' | 'medium' | 'high';
}

export interface SimilarityReport {
  jaccardPercent: number;
  containmentPercent: number;
  overlappingShingles: string[];
}

export interface EntropyCheckResult {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  burstinessScore: number;        // 0 - 100 (higher = more human-like variance)
  compressionRatio: number;       // zlib compressed / raw bytes
  entropyScore: number;           // 0 - 100 (higher = richer/more unpredictable)
  lexicalDiversity: number;       // 0 - 100 (unique / total root words)
  aiRiskScore: number;            // 0 - 100 (lower = more human-like)
  verdict: 'Likely Human' | 'Mixed / Uncertain' | 'High AI-Pattern Risk';
  clicheHits: string[];
  emDashCount: number;
  watermarkAudit: WatermarkAuditResult;
  sentences: SentenceMetric[];
  similarity?: SimilarityReport;
}

const AI_MARKER_PHRASES = [
  'delve into',
  'delving into',
  'in today\'s fast-paced world',
  'ever-evolving landscape',
  'it is important to note',
  'it is worth noting',
  'plays a pivotal role',
  'plays a crucial role',
  'a testament to',
  'tapestry of',
  'multifaceted',
  'paramount importance',
  'holistic approach',
  'underscore the importance',
  'pave the way for',
  'serves as a catalyst',
  'serves as a cornerstone',
  'cutting-edge',
  'groundbreaking',
  'realm of',
  'myriad of',
  'transformative impact',
  'comprehensive overview',
  'robust framework',
  'navigating the complexities',
  'foster a sense of',
  'in conclusion, it can be',
  'furthermore,',
  'moreover,',
  'additionally,',
  'utilize',
  'leverage',
];

function computeCompressionRatio(text: string): number {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length === 0) return 0;
  const compressed = pako.deflate(bytes, { level: 9 });
  return compressed.length / bytes.length;
}

function getShingles(text: string, n = 4): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const shingles = new Set<string>();
  if (words.length < n) {
    if (words.length > 0) shingles.add(words.join(' '));
    return shingles;
  }
  for (let i = 0; i <= words.length - n; i++) {
    shingles.add(words.slice(i, i + n).join(' '));
  }
  return shingles;
}

export function compareSimilarity(candidate: string, reference: string): SimilarityReport {
  const a = getShingles(candidate, 4);
  const b = getShingles(reference, 4);
  if (a.size === 0 || b.size === 0) {
    return { jaccardPercent: 0, containmentPercent: 0, overlappingShingles: [] };
  }
  const overlap: string[] = [];
  for (const sh of a) {
    if (b.has(sh)) overlap.push(sh);
  }
  const unionSize = a.size + b.size - overlap.length;
  return {
    jaccardPercent: Math.round((overlap.length / Math.max(1, unionSize)) * 1000) / 10,
    containmentPercent: Math.round((overlap.length / Math.max(1, a.size)) * 1000) / 10,
    overlappingShingles: overlap.slice(0, 20),
  };
}

export function analyzeEntropyAndSignature(
  input: string,
  referenceText?: string
): EntropyCheckResult {
  const watermarkAudit = purgeWatermarks(input, { normalizeSmartQuotes: false, fixHomoglyphs: true });
  const cleaned = watermarkAudit.cleanedText.trim();

  if (!cleaned) {
    return {
      wordCount: 0,
      sentenceCount: 0,
      avgSentenceLength: 0,
      burstinessScore: 0,
      compressionRatio: 0,
      entropyScore: 0,
      lexicalDiversity: 0,
      aiRiskScore: 0,
      verdict: 'Likely Human',
      clicheHits: [],
      emDashCount: 0,
      watermarkAudit,
      sentences: [],
    };
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Segment sentences
  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const sentenceCount = Math.max(1, rawSentences.length);
  const lengths = rawSentences.map((s) => s.split(/\s+/).filter(Boolean).length);
  const avgSentenceLength =
    Math.round((lengths.reduce((a, b) => a + b, 0) / sentenceCount) * 10) / 10;

  // Burstiness: coefficient of variation of sentence lengths (humans vary widely; LLMs cluster tightly)
  const variance =
    lengths.reduce((sum, len) => sum + Math.pow(len - avgSentenceLength, 2), 0) / sentenceCount;
  const stdDev = Math.sqrt(variance);
  const cv = avgSentenceLength > 0 ? stdDev / avgSentenceLength : 0;
  // Map CV ~0.10 (very uniform) -> 15, CV ~0.55+ (rich human cadence) -> 95
  const burstinessScore = Math.min(100, Math.max(5, Math.round(cv * 165)));

  // ZipPy-style zlib compression ratio (adjusted for text length)
  const compressionRatio = Math.round(computeCompressionRatio(cleaned) * 1000) / 1000;
  // Shorter texts compress poorly; normalize mildly by length
  const lengthAdjustment = Math.min(0.14, Math.log10(Math.max(10, cleaned.length)) * 0.035);
  const normalizedEntropy = Math.min(100, Math.max(10, Math.round((compressionRatio + lengthAdjustment) * 135)));

  // Lexical diversity (unique lowercase alpha words / total)
  const alphaWords = words
    .map((w) => w.toLowerCase().replace(/[^a-z]/g, ''))
    .filter((w) => w.length > 2);
  const uniqueAlpha = new Set(alphaWords);
  const lexicalDiversity =
    alphaWords.length > 0 ? Math.min(100, Math.round((uniqueAlpha.size / alphaWords.length) * 100)) : 0;

  // Scan AI clichés & em-dash density
  const lowerFull = cleaned.toLowerCase();
  const clicheHits: string[] = [];
  for (const phrase of AI_MARKER_PHRASES) {
    if (lowerFull.includes(phrase)) {
      clicheHits.push(phrase);
    }
  }
  const emDashCount = (cleaned.match(/—/g) || []).length;

  // Per-sentence risk diagnostics
  const sentences: SentenceMetric[] = rawSentences.map((s) => {
    const sLower = s.toLowerCase();
    const sWords = s.split(/\s+/).filter(Boolean).length;
    const flagged = AI_MARKER_PHRASES.filter((p) => sLower.includes(p));
    const hasEmDash = s.includes('—');
    let risk: 'low' | 'medium' | 'high' = 'low';
    if (flagged.length >= 2 || (flagged.length >= 1 && hasEmDash)) {
      risk = 'high';
    } else if (flagged.length === 1 || (sWords >= 16 && sWords <= 24 && hasEmDash)) {
      risk = 'medium';
    }
    return { text: s, wordCount: sWords, flaggedAiCliches: flagged, risk };
  });

  // Composite AI-Pattern Risk Score (0 - 100)
  const clichéPenalty = Math.min(42, clicheHits.length * 8.5);
  const burstinessPenalty = Math.max(0, (55 - burstinessScore) * 0.65);
  const entropyPenalty = Math.max(0, (68 - normalizedEntropy) * 0.55);
  const emDashPenalty = Math.min(14, emDashCount * 3.5);
  const watermarkPenalty = watermarkAudit.totalRemoved > 0 ? Math.min(18, watermarkAudit.totalRemoved * 4) : 0;

  const aiRiskScore = Math.min(
    99,
    Math.max(3, Math.round(clichéPenalty + burstinessPenalty + entropyPenalty + emDashPenalty + watermarkPenalty))
  );

  let verdict: EntropyCheckResult['verdict'] = 'Likely Human';
  if (aiRiskScore >= 60) verdict = 'High AI-Pattern Risk';
  else if (aiRiskScore >= 32) verdict = 'Mixed / Uncertain';

  const similarity =
    referenceText && referenceText.trim().length > 10
      ? compareSimilarity(cleaned, referenceText)
      : undefined;

  return {
    wordCount,
    sentenceCount,
    avgSentenceLength,
    burstinessScore,
    compressionRatio,
    entropyScore: normalizedEntropy,
    lexicalDiversity,
    aiRiskScore,
    verdict,
    clicheHits,
    emDashCount,
    watermarkAudit,
    sentences,
    similarity,
  };
}

import { purgeWatermarks, WatermarkAuditResult } from './watermarkPurger';
import { DocumentMode, maskProtectedRegions, unmaskProtectedRegions } from './masker';
import { analyzeEntropyAndSignature } from './entropyChecker';
import {
  DISCOURSE_ROTATIONS,
  HumanizeTone,
  LEXICAL_BANKS,
  NATURAL_CONTRACTIONS,
  PHRASE_RULES,
} from './lexicon';

export type { HumanizeTone };
export type HumanizeIntensity = 'light' | 'balanced' | 'academic' | 'deep';

export interface HumanizeOptions {
  mode: DocumentMode;
  intensity: HumanizeIntensity;
  tone: HumanizeTone;
  seed?: number;
  autoOptimizeSeed: boolean;
  purgeWatermarks: boolean;
  removeAiCliches: boolean;
  lexicalVariation: boolean;
  discourseRotation: boolean;
  cadenceRestructure: boolean;
  normalizeEmDashes: boolean;
  preserveQuotes: boolean;
  preserveCitations: boolean;
  preserveWordCount: boolean;
}

export interface StageStat {
  name: string;
  changes: number;
}

export interface DiffToken {
  type: 'same' | 'added' | 'removed';
  text: string;
}

export interface HumanizeResult {
  output: string;
  originalWordCount: number;
  outputWordCount: number;
  wordDeltaPercent: number;
  totalChanges: number;
  maskedTokensCount: number;
  watermarkAudit: WatermarkAuditResult;
  stageStats: StageStat[];
  seedUsed: number;
  diff: DiffToken[];
}

export const DEFAULT_HUMANIZE_OPTIONS: HumanizeOptions = {
  mode: 'text',
  intensity: 'balanced',
  tone: 'academic',
  autoOptimizeSeed: true,
  purgeWatermarks: true,
  removeAiCliches: true,
  lexicalVariation: true,
  discourseRotation: true,
  cadenceRestructure: true,
  normalizeEmDashes: true,
  preserveQuotes: true,
  preserveCitations: true,
  preserveWordCount: false,
};

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function matchCase(original: string, replacement: string): string {
  if (!original || !replacement) return replacement;
  if (original === original.toUpperCase() && original.length > 1) {
    return replacement.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase() && original[0] !== original[0].toLowerCase()) {
    return replacement[0].toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function intensityProbability(intensity: HumanizeIntensity): number {
  switch (intensity) {
    case 'light':
      return 0.42;
    case 'balanced':
      return 0.74;
    case 'academic':
      return 0.8;
    case 'deep':
      return 0.96;
  }
}

function humanizePlainSegment(
  segment: string,
  options: HumanizeOptions,
  rng: () => number,
  counters: Record<string, number>
): string {
  let text = segment;
  const prob = intensityProbability(options.intensity);

  // Stage A: Phrase, Cliché, Nominalization & Passive De-patterning
  if (options.removeAiCliches) {
    for (const [pattern, replacements] of PHRASE_RULES) {
      text = text.replace(pattern, (match, ...args) => {
        let pool = replacements;
        if (options.preserveWordCount) {
          const origLen = match.split(/\s+/).length;
          const sorted = [...replacements].sort(
            (a, b) => Math.abs(a.split(/\s+/).length - origLen) - Math.abs(b.split(/\s+/).length - origLen)
          );
          pool = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2)));
        }
        const chosen = pick(pool, rng);
        counters.cliches++;
        if (typeof args[0] === 'string' && chosen.includes('$1')) {
          return matchCase(match, chosen.replace('$1', args[0]));
        }
        return matchCase(match, chosen);
      });
    }
  }

  // Stage B: Em-dash De-AI Normalization
  if (options.normalizeEmDashes) {
    text = text.replace(/\s*[—–]\s*([^—–\n]{3,80}?)\s*[—–]\s*/g, (_m, inner: string) => {
      counters.punctuation++;
      return rng() < 0.65 ? `, ${inner.trim()}, ` : ` (${inner.trim()}) `;
    });
    text = text.replace(/\s*—\s*/g, () => {
      counters.punctuation++;
      return rng() < 0.7 ? ', ' : '; ';
    });
  }

  // Stage C: Discourse Opener Rotation
  if (options.discourseRotation) {
    text = text.replace(
      /(^|[.!?]\s+)(Furthermore|Moreover|Additionally|However|Therefore|Consequently|Nevertheless|Specifically|Notably|Ultimately)(,\s*)/gi,
      (full, prefix: string, word: string, trailing: string) => {
        if (rng() > prob + 0.15) return full;
        const lower = word.toLowerCase();
        const bank = DISCOURSE_ROTATIONS[lower]?.[options.tone];
        if (!bank || bank.length === 0) return full;
        counters.discourse++;
        const rep = matchCase(word, pick(bank, rng));
        return `${prefix}${rep}${trailing}`;
      }
    );
  }

  // Stage D: Lexical Variation (skipping __TIO_MASK_N__ tokens)
  if (options.lexicalVariation) {
    text = text.replace(/\b[A-Za-z]{4,}\b/g, (word) => {
      if (word.startsWith('TIO_MASK_')) return word;
      const lower = word.toLowerCase();
      const bank = LEXICAL_BANKS[lower]?.[options.tone];
      if (!bank || bank.length === 0) return word;
      if (rng() > prob) return word;
      counters.lexical++;
      return matchCase(word, pick(bank, rng));
    });
  }

  // Stage D2: Natural contractions for natural register only
  if (options.tone === 'natural' && options.lexicalVariation) {
    for (const [pat, rep] of NATURAL_CONTRACTIONS) {
      text = text.replace(pat, (m) => {
        if (rng() > prob * 0.65) return m;
        counters.lexical++;
        return matchCase(m, rep);
      });
    }
  }

  // Stage E: Syntactic Cadence, Splitting, Fusion, Clause Rotation & Opener Diversification
  if (options.cadenceRestructure) {
    const paragraphs = text.split(/\n{2,}/);
    const restructured = paragraphs.map((para) => {
      if (para.length < 70 || !/[.!?]/.test(para)) return para;
      const sentences = para.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
      if (!sentences || sentences.length < 2) return para;

      const outSentences: string[] = [];
      for (let i = 0; i < sentences.length; i++) {
        let s = sentences[i].trim();
        if (!s) continue;
        const words = s.split(/\s+/);

        // 1. Split overly long compound sentences (> 21 words) for natural rhythm variety
        if (words.length > 21 && rng() < prob) {
          const splitMatch = s.match(/^(.{36,}?),\s+(and|but|while|whereas)\s+([a-z].{18,})$/);
          if (splitMatch) {
            const [, left, conj, right] = splitMatch;
            const lead =
              conj === 'but' ? 'Still, ' : conj === 'while' || conj === 'whereas' ? 'At the same time, ' : '';
            const rightCap = lead ? `${lead}${right}` : right[0].toUpperCase() + right.slice(1);
            outSentences.push(`${left}.`);
            outSentences.push(rightCap);
            counters.cadence++;
            continue;
          }
        }

        // 2. Clause front-back rotation ("Because X, Y." -> "Y, because X.")
        if (words.length >= 9 && words.length <= 26 && rng() < prob * 0.72) {
          const subMatch = s.match(/^(Because|Although|Since|While)\s+([^,]{10,80}),\s+([A-Za-z][^!?]{10,95})([.!?])$/);
          if (subMatch) {
            const [, sub, cond, main, endPunct] = subMatch;
            const mainCap = main[0].toUpperCase() + main.slice(1);
            outSentences.push(`${mainCap}, ${sub.toLowerCase()} ${cond}${endPunct}`);
            counters.cadence++;
            continue;
          }
        }

        // 3. Fuse two consecutive choppy short sentences (< 10 words each) to boost burstiness
        if (
          words.length <= 10 &&
          i + 1 < sentences.length &&
          sentences[i + 1].trim().split(/\s+/).length <= 10 &&
          s.endsWith('.') &&
          rng() < prob * 0.58
        ) {
          const nextS = sentences[i + 1].trim();
          const nextLower = nextS[0].toLowerCase() + nextS.slice(1);
          const joiner = rng() < 0.5 ? '; ' : ', and ';
          outSentences.push(`${s.slice(0, -1)}${joiner}${nextLower}`);
          counters.cadence++;
          i++;
          continue;
        }

        // 4. Diversify repeated consecutive openers ("The ... The ..." or "This ... This ...")
        const prev = outSentences[outSentences.length - 1];
        if (prev && words.length > 8 && rng() < prob * 0.5) {
          const prevFirst = prev.split(/\s+/)[0]?.toLowerCase();
          const currFirst = words[0]?.toLowerCase();
          if (prevFirst && prevFirst === currFirst && (currFirst === 'this' || currFirst === 'it' || currFirst === 'the')) {
            const leadIn = pick(
              options.tone === 'academic'
                ? ['In practice, ', 'In turn, ', 'In this context, ']
                : ['In practice, ', 'In turn, ', 'From there, '],
              rng
            );
            s = `${leadIn}${s[0].toLowerCase()}${s.slice(1)}`;
            counters.cadence++;
          }
        }

        outSentences.push(s);
      }

      return outSentences.join(' ');
    });
    text = restructured.join('\n\n');
  }

  // Stage F: Polish spacing, punctuation & pronoun echoes
  text = text
    .replace(/\bBeyond this,\s+this\b/g, 'In addition, this')
    .replace(/\bAlongside this,\s+this\b/g, 'Along with it, this')
    .replace(/\bIn practice,\s+in practice,/gi, 'In practice,')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([,.;:!?])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/\.\s*\./g, '.');

  return text;
}

function humanizeSourceCode(
  code: string,
  options: HumanizeOptions,
  rng: () => number,
  counters: Record<string, number>
): string {
  const commentPattern = /(\/\*[\s\S]*?\*\/|"""[\s\S]*?"""|'''[\s\S]*?'''|(?:^|[^:])\/\/[^\n]*|#[^\n]*)/gm;
  return code.replace(commentPattern, (match) => {
    if (match.startsWith('/*')) {
      return `/*${humanizePlainSegment(match.slice(2, -2), options, rng, counters)}*/`;
    }
    if (match.startsWith('"""') || match.startsWith("'''")) {
      const delim = match.slice(0, 3);
      return `${delim}${humanizePlainSegment(match.slice(3, -3), options, rng, counters)}${delim}`;
    }
    const slashIdx = match.indexOf('//');
    if (slashIdx !== -1) {
      return `${match.slice(0, slashIdx + 2)}${humanizePlainSegment(match.slice(slashIdx + 2), options, rng, counters)}`;
    }
    if (match.startsWith('#')) {
      if (
        match.startsWith('#!') ||
        match.startsWith('#include') ||
        match.startsWith('#define') ||
        match.startsWith('#pragma')
      ) {
        return match;
      }
      return `#${humanizePlainSegment(match.slice(1), options, rng, counters)}`;
    }
    return match;
  });
}

export function computeWordDiff(original: string, revised: string): DiffToken[] {
  const a = original.trim() ? original.trim().split(/\s+/) : [];
  const b = revised.trim() ? revised.trim().split(/\s+/) : [];

  if (a.length > 900 || b.length > 900) {
    return [{ type: 'same', text: revised }];
  }

  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const raw: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      raw.push({ type: 'added', text: b[j] });
      j++;
    }
  }
  while (i < m) raw.push({ type: 'removed', text: a[i++] });
  while (j < n) raw.push({ type: 'added', text: b[j++] });

  const merged: DiffToken[] = [];
  for (const tok of raw) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type) {
      prev.text += ' ' + tok.text;
    } else {
      merged.push({ ...tok });
    }
  }
  return merged;
}

function runSinglePass(input: string, options: HumanizeOptions, seedUsed: number): HumanizeResult {
  const rng = createRng(seedUsed);
  const originalWordCount = countWords(input);

  const watermarkAudit = options.purgeWatermarks
    ? purgeWatermarks(input, { normalizeSmartQuotes: true, fixHomoglyphs: true })
    : {
        cleanedText: input,
        totalRemoved: 0,
        totalNormalized: 0,
        findings: [],
        hasWatermarks: false,
      };

  let working = watermarkAudit.cleanedText;
  const counters = {
    cliches: 0,
    punctuation: 0,
    discourse: 0,
    lexical: 0,
    cadence: 0,
  };

  let maskedTokensCount = 0;

  if (options.mode === 'code') {
    working = humanizeSourceCode(working, options, rng, counters);
  } else {
    const masked = maskProtectedRegions(working, {
      mode: options.mode,
      preserveQuotes: options.preserveQuotes,
      preserveCitations: options.preserveCitations,
      preserveNumbers: true,
    });
    maskedTokensCount = masked.count;
    const transformed = humanizePlainSegment(masked.maskedText, options, rng, counters);
    working = unmaskProtectedRegions(transformed, masked.tokens);
  }

  const outputWordCount = countWords(working);
  const wordDeltaPercent =
    originalWordCount > 0
      ? Math.round(((outputWordCount - originalWordCount) / originalWordCount) * 1000) / 10
      : 0;

  const stageStats: StageStat[] = [
    { name: 'Watermarks purged', changes: watermarkAudit.totalRemoved + watermarkAudit.totalNormalized },
    { name: 'Phrases & clichés', changes: counters.cliches },
    { name: 'Lexical variety', changes: counters.lexical },
    { name: 'Transitions rotated', changes: counters.discourse },
    { name: 'Cadence & openers', changes: counters.cadence },
    { name: 'Punctuation fixes', changes: counters.punctuation },
  ];

  const totalChanges = stageStats.reduce((sum, s) => sum + s.changes, 0);

  return {
    output: working,
    originalWordCount,
    outputWordCount,
    wordDeltaPercent,
    totalChanges,
    maskedTokensCount,
    watermarkAudit,
    stageStats,
    seedUsed,
    diff: computeWordDiff(watermarkAudit.cleanedText, working),
  };
}

export function humanizeText(input: string, partialOptions: Partial<HumanizeOptions> = {}): HumanizeResult {
  const options: HumanizeOptions = { ...DEFAULT_HUMANIZE_OPTIONS, ...partialOptions };

  if (options.seed !== undefined) {
    return runSinglePass(input, options, options.seed);
  }

  // Best-of-5 auto-seed optimizer for prose: minimizes AI-pattern risk while maximizing burstiness & entropy
  if (options.autoOptimizeSeed && options.mode === 'text' && input.trim().length > 40) {
    const baseSeed = Math.floor(Math.random() * 800000 + 100000);
    const offsets = [0, 137, 409, 733, 991];
    const candidates = offsets.map((off) => runSinglePass(input, options, baseSeed + off));
    let best = candidates[0];
    let bestScore = Infinity;
    for (const c of candidates) {
      const check = analyzeEntropyAndSignature(c.output);
      const composite = check.aiRiskScore - check.burstinessScore * 0.28 - check.entropyScore * 0.12;
      if (composite < bestScore) {
        bestScore = composite;
        best = c;
      }
    }
    return best;
  }

  const seedUsed = Math.floor(Math.random() * 900000 + 100000);
  return runSinglePass(input, options, seedUsed);
}

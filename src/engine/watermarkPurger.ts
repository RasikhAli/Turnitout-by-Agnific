export interface WatermarkFinding {
  category: string;
  codePoint: string;
  name: string;
  count: number;
}

export interface WatermarkAuditResult {
  cleanedText: string;
  totalRemoved: number;
  totalNormalized: number;
  findings: WatermarkFinding[];
  hasWatermarks: boolean;
}

const INVISIBLE_CHARS: Array<{ char: string; code: string; name: string; category: string }> = [
  { char: '\u200B', code: 'U+200B', name: 'Zero-Width Space', category: 'Zero-Width' },
  { char: '\u200C', code: 'U+200C', name: 'Zero-Width Non-Joiner', category: 'Zero-Width' },
  { char: '\u200D', code: 'U+200D', name: 'Zero-Width Joiner', category: 'Zero-Width' },
  { char: '\u2060', code: 'U+2060', name: 'Word Joiner', category: 'Zero-Width' },
  { char: '\uFEFF', code: 'U+FEFF', name: 'Zero-Width No-Break Space (BOM)', category: 'Zero-Width' },
  { char: '\u00AD', code: 'U+00AD', name: 'Soft Hyphen', category: 'Invisible Format' },
  { char: '\u180E', code: 'U+180E', name: 'Mongolian Vowel Separator', category: 'Invisible Format' },
  { char: '\u200E', code: 'U+200E', name: 'Left-to-Right Mark', category: 'Bidi Control' },
  { char: '\u200F', code: 'U+200F', name: 'Right-to-Left Mark', category: 'Bidi Control' },
  { char: '\u202A', code: 'U+202A', name: 'LRE Bidi Override', category: 'Bidi Control' },
  { char: '\u202B', code: 'U+202B', name: 'RLE Bidi Override', category: 'Bidi Control' },
  { char: '\u202C', code: 'U+202C', name: 'PDF Bidi Control', category: 'Bidi Control' },
  { char: '\u202D', code: 'U+202D', name: 'LRO Bidi Override', category: 'Bidi Control' },
  { char: '\u202E', code: 'U+202E', name: 'RLO Bidi Override', category: 'Bidi Control' },
  { char: '\u2061', code: 'U+2061', name: 'Function Application', category: 'Invisible Math' },
  { char: '\u2062', code: 'U+2062', name: 'Invisible Times', category: 'Invisible Math' },
  { char: '\u2063', code: 'U+2063', name: 'Invisible Separator', category: 'Invisible Math' },
  { char: '\u2064', code: 'U+2064', name: 'Invisible Plus', category: 'Invisible Math' },
];

const SPECIAL_SPACES: Array<{ char: string; code: string; name: string }> = [
  { char: '\u00A0', code: 'U+00A0', name: 'Non-Breaking Space' },
  { char: '\u202F', code: 'U+202F', name: 'Narrow No-Break Space' },
  { char: '\u2000', code: 'U+2000', name: 'En Quad' },
  { char: '\u2001', code: 'U+2001', name: 'Em Quad' },
  { char: '\u2002', code: 'U+2002', name: 'En Space' },
  { char: '\u2003', code: 'U+2003', name: 'Em Space' },
  { char: '\u2004', code: 'U+2004', name: 'Three-Per-Em Space' },
  { char: '\u2005', code: 'U+2005', name: 'Four-Per-Em Space' },
  { char: '\u2006', code: 'U+2006', name: 'Six-Per-Em Space' },
  { char: '\u2007', code: 'U+2007', name: 'Figure Space' },
  { char: '\u2008', code: 'U+2008', name: 'Punctuation Space' },
  { char: '\u2009', code: 'U+2009', name: 'Thin Space' },
  { char: '\u200A', code: 'U+200A', name: 'Hair Space' },
  { char: '\u205F', code: 'U+205F', name: 'Medium Mathematical Space' },
  { char: '\u3000', code: 'U+3000', name: 'Ideographic Space' },
];

// Cyrillic/Greek homoglyphs commonly abused in watermark or evasion schemes
const HOMOGLYPH_MAP: Record<string, string> = {
  '\u0410': 'A', '\u0430': 'a',
  '\u0412': 'B', '\u0421': 'C', '\u0441': 'c',
  '\u0415': 'E', '\u0435': 'e',
  '\u041D': 'H', '\u0406': 'I', '\u0456': 'i',
  '\u041A': 'K', '\u041C': 'M',
  '\u041E': 'O', '\u043E': 'o',
  '\u0420': 'P', '\u0440': 'p',
  '\u0422': 'T', '\u0445': 'x', '\u0425': 'X',
  '\u0443': 'y', '\u0423': 'Y',
};

export function purgeWatermarks(
  input: string,
  options: { normalizeSmartQuotes?: boolean; fixHomoglyphs?: boolean } = {}
): WatermarkAuditResult {
  const { normalizeSmartQuotes = true, fixHomoglyphs = true } = options;
  const findings: WatermarkFinding[] = [];
  let text = input;
  let totalRemoved = 0;
  let totalNormalized = 0;

  // 1. Strip invisible characters
  for (const item of INVISIBLE_CHARS) {
    const parts = text.split(item.char);
    const count = parts.length - 1;
    if (count > 0) {
      totalRemoved += count;
      findings.push({
        category: item.category,
        codePoint: item.code,
        name: item.name,
        count,
      });
      text = parts.join('');
    }
  }

  // 2. Strip Unicode Tag characters (U+E0000 - U+E007F) used in covert LLM watermarking
  const tagRegex = /[\u{E0000}-\u{E007F}]/gu;
  const tagMatches = text.match(tagRegex);
  if (tagMatches && tagMatches.length > 0) {
    totalRemoved += tagMatches.length;
    findings.push({
      category: 'Unicode Tag Watermark',
      codePoint: 'U+E0000..7F',
      name: 'Covert Unicode Tag Characters',
      count: tagMatches.length,
    });
    text = text.replace(tagRegex, '');
  }

  // 3. Normalize exotic whitespace to standard ASCII space
  for (const sp of SPECIAL_SPACES) {
    const parts = text.split(sp.char);
    const count = parts.length - 1;
    if (count > 0) {
      totalNormalized += count;
      findings.push({
        category: 'Exotic Whitespace',
        codePoint: sp.code,
        name: sp.name,
        count,
      });
      text = parts.join(' ');
    }
  }

  // 4. Fix Latin homoglyphs
  if (fixHomoglyphs) {
    let homoglyphCount = 0;
    let out = '';
    for (const ch of text) {
      if (HOMOGLYPH_MAP[ch]) {
        out += HOMOGLYPH_MAP[ch];
        homoglyphCount++;
      } else {
        out += ch;
      }
    }
    if (homoglyphCount > 0) {
      totalNormalized += homoglyphCount;
      findings.push({
        category: 'Homoglyph Spoofing',
        codePoint: 'Cyrillic/Latin',
        name: 'Confusable Homoglyph Characters',
        count: homoglyphCount,
      });
      text = out;
    }
  }

  // 5. Normalize typographic smart quotes & apostrophes if requested
  if (normalizeSmartQuotes) {
    const smartQuoteMatches = text.match(/[\u2018\u2019\u201C\u201D\u2026]/g);
    if (smartQuoteMatches && smartQuoteMatches.length > 0) {
      totalNormalized += smartQuoteMatches.length;
      findings.push({
        category: 'Typographic Marker',
        codePoint: 'U+2018..2026',
        name: 'Smart Quotes / Ellipsis',
        count: smartQuoteMatches.length,
      });
      text = text
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/\u2026/g, '...');
    }
  }

  return {
    cleanedText: text,
    totalRemoved,
    totalNormalized,
    findings,
    hasWatermarks: totalRemoved > 0 || totalNormalized > 0,
  };
}

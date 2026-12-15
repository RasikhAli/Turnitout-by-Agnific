export type DocumentMode = 'text' | 'latex' | 'code';

export interface MaskResult {
  maskedText: string;
  tokens: Map<string, string>;
  count: number;
}

export interface MaskOptions {
  mode: DocumentMode;
  preserveQuotes?: boolean;
  preserveCitations?: boolean;
  preserveNumbers?: boolean;
}

export function maskProtectedRegions(input: string, options: MaskOptions): MaskResult {
  const tokens = new Map<string, string>();
  let idx = 0;

  const stash = (match: string): string => {
    const key = `__TIO_MASK_${idx++}__`;
    tokens.set(key, match);
    return key;
  };

  let text = input;

  // Always protect fenced code blocks & inline code
  text = text.replace(/```[\s\S]*?```/g, stash);
  text = text.replace(/`[^`\n]+`/g, stash);

  // Protect URLs and email addresses
  text = text.replace(/https?:\/\/[^\s)\]]+/g, stash);
  text = text.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, stash);

  if (options.mode === 'latex') {
    // Protect math environments & display/inline equations
    text = text.replace(
      /\\begin\{(equation\*?|align\*?|gather\*?|multline\*?|eqnarray\*?|lstlisting|verbatim|minted|tabular|tikzpicture)\}[\s\S]*?\\end\{\1\}/g,
      stash
    );
    text = text.replace(/\$\$[\s\S]*?\$\$/g, stash);
    text = text.replace(/\\\[[\s\S]*?\\\]/g, stash);
    text = text.replace(/\\\([\s\S]*?\\\)/g, stash);
    text = text.replace(/\$[^$\n]+\$/g, stash);
    // Protect LaTeX comments (lines starting with %)
    text = text.replace(/(^|[^\\])%[^\n]*/g, (m, prefix) => `${prefix}${stash(m.slice(prefix.length))}`);
    // Protect LaTeX commands with arguments like \cite{...}, \ref{...}, \label{...}, \usepackage[...]{...}, \begin{...}, \end{...}
    text = text.replace(
      /\\(?:cite[a-z]*|ref|eqref|pageref|label|usepackage|documentclass|input|include|includegraphics|bibliography|bibliographystyle|begin|end|newcommand|renewcommand|url|href)(?:\[[^\]]*\])?(?:\{[^}]*\})+/g,
      stash
    );
    // Protect standalone LaTeX macros while keeping text inside \textbf{...} or \emph{...}
    text = text.replace(/\\[A-Za-z@]+\*?(?=\s|[^A-Za-z@]|$)/g, stash);
  }

  if (options.preserveCitations !== false) {
    // Protect APA/Harvard parenthetical citations e.g. (Smith et al., 2023) and IEEE numeric citations [1], [2-5]
    text = text.replace(/\([A-Z][A-Za-z-]+(?:\s+(?:et\s+al\.|&\s+[A-Z][A-Za-z-]+|and\s+[A-Z][A-Za-z-]+))?,\s*\d{4}[a-z]?(?:;\s*[A-Z][^)]+\d{4}[a-z]?)*\)/g, stash);
    text = text.replace(/\[\d+(?:\s*[-–,]\s*\d+)*\]/g, stash);
  }

  if (options.preserveQuotes) {
    text = text.replace(/"[^"\n]{3,}"/g, stash);
  }

  if (options.preserveNumbers !== false) {
    // Protect numeric measurements, percentages, currencies, version numbers
    text = text.replace(/(?:[$€£¥]?\d+(?:[.,]\d+)*(?:%|\s?(?:ms|s|kg|mg|km|m|cm|mm|GB|MB|KB|Hz|MHz|GHz|°C|°F|K))?)/g, (m) => {
      // Only mask if it has digits with symbols/decimals/units or >= 3 digits
      if (/[.,%$€£¥°]|^\d{3,}$|[A-Za-z]$/.test(m)) {
        return stash(m);
      }
      return m;
    });
  }

  return { maskedText: text, tokens, count: tokens.size };
}

export function unmaskProtectedRegions(text: string, tokens: Map<string, string>): string {
  // Unmask in reverse insertion order to handle nested masks cleanly
  let result = text;
  const entries = Array.from(tokens.entries()).reverse();
  for (const [key, value] of entries) {
    result = result.split(key).join(value);
  }
  return result;
}

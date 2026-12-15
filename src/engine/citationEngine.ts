export type DisciplineId =
  | 'computer_science'
  | 'engineering_physics'
  | 'mathematics_statistics'
  | 'quantitative_finance'
  | 'medical_life_sciences'
  | 'social_sciences';

export type CitationStyle = 'apa' | 'ieee' | 'latex';

export interface AcademicReference {
  key: string;
  discipline: DisciplineId;
  authors: string;
  shortAuthor: string;
  year: number;
  title: string;
  venue: string;
  doi: string;
  keywords: string[];
}

export interface InsertedCitation {
  sentenceIndex: number;
  ref: AcademicReference;
  inlineTag: string;
}

export interface CitationResult {
  annotatedText: string;
  inserted: InsertedCitation[];
  bibtex: string;
  jsonExport: string;
  detectedDiscipline: DisciplineId;
}

export const DISCIPLINE_LABELS: Record<DisciplineId, string> = {
  computer_science: 'Computer Science & AI',
  engineering_physics: 'Engineering & Physics',
  mathematics_statistics: 'Mathematics & Statistics',
  quantitative_finance: 'Quantitative Finance & Economics',
  medical_life_sciences: 'Medical & Life Sciences',
  social_sciences: 'Social Sciences & Education',
};

// Curated foundational, real landmark references across disciplines for structured citation scaffolding
export const ACADEMIC_TAXONOMY: AcademicReference[] = [
  // Computer Science & AI
  {
    key: 'vaswani2017attention',
    discipline: 'computer_science',
    authors: 'Vaswani, Ashish and Shazeer, Noam and Parmar, Niki and Uszkoreit, Jakob and Jones, Llion and Gomez, Aidan N. and Kaiser, Lukasz and Polosukhin, Illia',
    shortAuthor: 'Vaswani et al.',
    year: 2017,
    title: 'Attention Is All You Need',
    venue: 'Advances in Neural Information Processing Systems (NeurIPS)',
    doi: '10.48550/arXiv.1706.03762',
    keywords: ['transformer', 'attention', 'neural', 'language model', 'nlp', 'deep learning', 'sequence', 'llm', 'ai'],
  },
  {
    key: 'lecun2015deep',
    discipline: 'computer_science',
    authors: 'LeCun, Yann and Bengio, Yoshua and Hinton, Geoffrey',
    shortAuthor: 'LeCun et al.',
    year: 2015,
    title: 'Deep learning',
    venue: 'Nature',
    doi: '10.1038/nature14539',
    keywords: ['deep learning', 'machine learning', 'representation', 'neural network', 'classification', 'algorithm', 'model'],
  },
  {
    key: 'devlin2019bert',
    discipline: 'computer_science',
    authors: 'Devlin, Jacob and Chang, Ming-Wei and Lee, Kenton and Toutanova, Kristina',
    shortAuthor: 'Devlin et al.',
    year: 2019,
    title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
    venue: 'Proceedings of NAACL-HLT',
    doi: '10.18653/v1/N19-1423',
    keywords: ['text', 'language', 'semantic', 'embedding', 'token', 'pre-training', 'classification', 'nlp'],
  },
  {
    key: 'shannon1948mathematical',
    discipline: 'computer_science',
    authors: 'Shannon, Claude E.',
    shortAuthor: 'Shannon',
    year: 1948,
    title: 'A Mathematical Theory of Communication',
    venue: 'The Bell System Technical Journal',
    doi: '10.1002/j.1538-7305.1948.tb01338.x',
    keywords: ['entropy', 'information', 'compression', 'encoding', 'signal', 'channel', 'data', 'bit'],
  },

  // Engineering & Physics
  {
    key: 'feynman1965character',
    discipline: 'engineering_physics',
    authors: 'Feynman, Richard P.',
    shortAuthor: 'Feynman',
    year: 1965,
    title: 'The Character of Physical Law',
    venue: 'MIT Press',
    doi: '10.7551/mitpress/11068.001.0001',
    keywords: ['physics', 'law', 'energy', 'symmetry', 'mechanics', 'quantum', 'system', 'experiment'],
  },
  {
    key: 'kalman1960new',
    discipline: 'engineering_physics',
    authors: 'Kalman, Rudolf E.',
    shortAuthor: 'Kalman',
    year: 1960,
    title: 'A New Approach to Linear Filtering and Prediction Problems',
    venue: 'Journal of Basic Engineering',
    doi: '10.1115/1.3662552',
    keywords: ['control', 'filter', 'sensor', 'estimation', 'signal', 'engineering', 'dynamics', 'robotics', 'system'],
  },
  {
    key: 'ashby2011materials',
    discipline: 'engineering_physics',
    authors: 'Ashby, Michael F.',
    shortAuthor: 'Ashby',
    year: 2011,
    title: 'Materials Selection in Mechanical Design',
    venue: 'Butterworth-Heinemann',
    doi: '10.1016/C2009-0-25539-5',
    keywords: ['material', 'structural', 'thermal', 'mechanical', 'design', 'stress', 'manufacturing', 'alloy'],
  },

  // Mathematics & Statistics
  {
    key: 'breiman2001statistical',
    discipline: 'mathematics_statistics',
    authors: 'Breiman, Leo',
    shortAuthor: 'Breiman',
    year: 2001,
    title: 'Statistical Modeling: The Two Cultures',
    venue: 'Statistical Science',
    doi: '10.1214/ss/1009213726',
    keywords: ['statistics', 'model', 'prediction', 'inference', 'data', 'distribution', 'regression', 'variance'],
  },
  {
    key: 'tibshirani1996regression',
    discipline: 'mathematics_statistics',
    authors: 'Tibshirani, Robert',
    shortAuthor: 'Tibshirani',
    year: 1996,
    title: 'Regression Shrinkage and Selection via the Lasso',
    venue: 'Journal of the Royal Statistical Society: Series B',
    doi: '10.1111/j.2517-6161.1996.tb02080.x',
    keywords: ['regression', 'optimization', 'regularization', 'variable', 'sparse', 'linear', 'estimator', 'matrix'],
  },

  // Quantitative Finance
  {
    key: 'markowitz1952portfolio',
    discipline: 'quantitative_finance',
    authors: 'Markowitz, Harry',
    shortAuthor: 'Markowitz',
    year: 1952,
    title: 'Portfolio Selection',
    venue: 'The Journal of Finance',
    doi: '10.2307/2975974',
    keywords: ['portfolio', 'risk', 'return', 'asset', 'finance', 'market', 'investment', 'diversification'],
  },
  {
    key: 'black1973pricing',
    discipline: 'quantitative_finance',
    authors: 'Black, Fischer and Scholes, Myron',
    shortAuthor: 'Black & Scholes',
    year: 1973,
    title: 'The Pricing of Options and Corporate Liabilities',
    venue: 'Journal of Political Economy',
    doi: '10.1086/260062',
    keywords: ['option', 'pricing', 'volatility', 'derivative', 'market', 'valuation', 'capital', 'financial'],
  },

  // Medical & Life Sciences
  {
    key: 'jumper2021highly',
    discipline: 'medical_life_sciences',
    authors: 'Jumper, John and Evans, Richard and Pritzel, Alexander and Green, Tim and Figurnov, Michael and Hassabis, Demis',
    shortAuthor: 'Jumper et al.',
    year: 2021,
    title: 'Highly accurate protein structure prediction with AlphaFold',
    venue: 'Nature',
    doi: '10.1038/s41586-021-03819-2',
    keywords: ['protein', 'biology', 'structure', 'molecular', 'cell', 'genomic', 'folding', 'biomedical'],
  },
  {
    key: 'ioannidis2005why',
    discipline: 'medical_life_sciences',
    authors: 'Ioannidis, John P. A.',
    shortAuthor: 'Ioannidis',
    year: 2005,
    title: 'Why Most Published Research Findings Are False',
    venue: 'PLoS Medicine',
    doi: '10.1371/journal.pmed.0020124',
    keywords: ['clinical', 'patient', 'study', 'trial', 'health', 'medical', 'bias', 'evidence', 'research'],
  },

  // Social Sciences & Education
  {
    key: 'kahneman2011thinking',
    discipline: 'social_sciences',
    authors: 'Kahneman, Daniel',
    shortAuthor: 'Kahneman',
    year: 2011,
    title: 'Thinking, Fast and Slow',
    venue: 'Farrar, Straus and Giroux',
    doi: '10.1037/a0026925',
    keywords: ['behavior', 'decision', 'cognitive', 'human', 'psychology', 'bias', 'judgment', 'social'],
  },
  {
    key: 'bloom1956taxonomy',
    discipline: 'social_sciences',
    authors: 'Bloom, Benjamin S. and Engelhart, Max D. and Furst, Edward J. and Hill, Walker H. and Krathwohl, David R.',
    shortAuthor: 'Bloom et al.',
    year: 1956,
    title: 'Taxonomy of Educational Objectives',
    venue: 'Longmans, Green',
    doi: '10.1177/001316445601600409',
    keywords: ['student', 'education', 'learning', 'academic', 'curriculum', 'pedagogy', 'writing', 'assessment'],
  },
];

export function detectDiscipline(text: string): DisciplineId {
  const lower = text.toLowerCase();
  const scores: Record<DisciplineId, number> = {
    computer_science: 0,
    engineering_physics: 0,
    mathematics_statistics: 0,
    quantitative_finance: 0,
    medical_life_sciences: 0,
    social_sciences: 0,
  };

  for (const ref of ACADEMIC_TAXONOMY) {
    for (const kw of ref.keywords) {
      if (lower.includes(kw)) {
        scores[ref.discipline] += 1;
      }
    }
  }

  let best: DisciplineId = 'computer_science';
  let bestScore = -1;
  for (const [disc, sc] of Object.entries(scores) as Array<[DisciplineId, number]>) {
    if (sc > bestScore) {
      bestScore = sc;
      best = disc;
    }
  }
  return best;
}

function formatInlineTag(ref: AcademicReference, style: CitationStyle, indexNum: number): string {
  switch (style) {
    case 'apa':
      return `(${ref.shortAuthor}, ${ref.year})`;
    case 'ieee':
      return `[${indexNum}]`;
    case 'latex':
      return `\\cite{${ref.key}}`;
  }
}

function toBibTeX(refs: AcademicReference[]): string {
  const unique = Array.from(new Map(refs.map((r) => [r.key, r])).values());
  return unique
    .map(
      (r) => `@article{${r.key},
  author  = {${r.authors}},
  title   = {${r.title}},
  journal = {${r.venue}},
  year    = {${r.year}},
  doi     = {${r.doi}}
}`
    )
    .join('\n\n');
}

export function generateCitations(
  text: string,
  options: {
    discipline?: DisciplineId | 'auto';
    style?: CitationStyle;
    maxCitations?: number | 'auto';
  } = {}
): CitationResult {
  const style = options.style ?? 'apa';
  const detectedDiscipline =
    options.discipline && options.discipline !== 'auto'
      ? options.discipline
      : detectDiscipline(text);

  const sentences = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) ?? [text];
  const targetCount =
    options.maxCitations === 'auto' || !options.maxCitations
      ? Math.max(1, Math.min(5, Math.ceil(sentences.length / 3)))
      : Math.max(1, Math.min(sentences.length, options.maxCitations));

  // Rank references prioritizing selected discipline + keyword overlap
  const pool = ACADEMIC_TAXONOMY.filter((r) => r.discipline === detectedDiscipline);
  const fallbackPool = ACADEMIC_TAXONOMY.filter((r) => r.discipline !== detectedDiscipline);
  const orderedPool = [...pool, ...fallbackPool];

  const inserted: InsertedCitation[] = [];
  const usedKeys = new Map<string, number>();
  let refCounter = 1;

  // Score sentences by claim-worthiness (length + academic keywords)
  const scoredIndices = sentences
    .map((s, idx) => {
      const lower = s.toLowerCase();
      const words = s.trim().split(/\s+/).length;
      if (words < 7) return { idx, score: -1 };
      let score = Math.min(5, words / 6);
      for (const ref of orderedPool) {
        for (const kw of ref.keywords) {
          if (lower.includes(kw)) score += 2;
        }
      }
      return { idx, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, targetCount)
    .sort((a, b) => a.idx - b.idx);

  const outputSentences = [...sentences];

  for (const target of scoredIndices) {
    const s = outputSentences[target.idx];
    const lower = s.toLowerCase();

    // Pick best matching ref for this sentence
    let bestRef = orderedPool[inserted.length % orderedPool.length];
    let bestOverlap = -1;
    for (const ref of orderedPool) {
      let overlap = ref.discipline === detectedDiscipline ? 2 : 0;
      for (const kw of ref.keywords) {
        if (lower.includes(kw)) overlap += 3;
      }
      if (overlap > bestOverlap) {
        bestOverlap = overlap;
        bestRef = ref;
      }
    }

    let num = usedKeys.get(bestRef.key);
    if (!num) {
      num = refCounter++;
      usedKeys.set(bestRef.key, num);
    }

    const tag = formatInlineTag(bestRef, style, num);
    // Insert right before sentence-ending punctuation
    outputSentences[target.idx] = s.replace(/([.!?])(\s*)$/, ` ${tag}$1$2`);
    inserted.push({ sentenceIndex: target.idx, ref: bestRef, inlineTag: tag });
  }

  const usedRefs = inserted.map((i) => i.ref);
  const uniqueRefs = Array.from(new Map(usedRefs.map((r) => [r.key, r])).values());

  return {
    annotatedText: outputSentences.join(''),
    inserted,
    bibtex: toBibTeX(uniqueRefs),
    jsonExport: JSON.stringify(
      {
        generator: 'Turnitout by Agnific',
        discipline: DISCIPLINE_LABELS[detectedDiscipline],
        style: style.toUpperCase(),
        references: uniqueRefs,
      },
      null,
      2
    ),
    detectedDiscipline,
  };
}

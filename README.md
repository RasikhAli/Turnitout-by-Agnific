<p align="center">
  <img src="public/assets/turnitout-wordmark.svg" alt="Turnitout by Agnific" width="320" />
</p>

<h1 align="center">Turnitout by Agnific</h1>

<p align="center">
  <strong>Local, deterministic manuscript workbench for students, researchers, and professionals.</strong><br />
  Refine prose, strip invisible Unicode watermarks and document metadata, measure compression entropy and sentence burstiness, and format academic citations — 100% inside your browser with zero server uploads and zero generative AI.
</p>

---

## Features

### 1. Programmatic Humanizer
- **Deterministic, Seeded Linguistic Pipeline** — Reproducible results with explicit seeds or automatic **Best-of-5** seed optimization that minimizes AI-pattern risk while maximizing sentence burstiness and entropy.
- **Deep Linguistic Lexicon** — 115+ phrase, cliché, nominalization, and stiff-passive rules paired with register-aware lexical variation (`Academic`, `Professional`, `Natural`) and consecutive sentence-opener diversification.
- **Syntax-Safe Masking** — Automatically locks and restores LaTeX equations & macros (`\begin{equation}`, `\cite{}`, `$...$`), APA/IEEE citations, direct quotes, URLs, and numeric measurements byte-for-byte.
- **Source Code Mode** — Refines comments and docstrings across `.py`, `.js`, `.ts`, `.java`, `.cpp`, `.c`, `.cs`, `.go`, and `.rs` files while leaving 100% of executable code untouched.
- **Proofreader Diff & Multi-Pass Chaining** — Toggle between clean output and inline red-pencil diff view, or promote output back to source for a second refinement pass (`Ctrl+Enter`).
- **In-Place Batch Document Processor** — Processes Word `.docx` XML directly in browser memory (preserving tables, images, and typography while stripping author metadata from `docProps/core.xml`) and packages batch runs into a branded `.zip` archive.

### 2. Entropy, Watermark & Similarity Checker
- **Mirrored Sentence Cadence Waveform** — Custom SVG Bézier chart comparing refined sentence-length rhythm against the original source draft.
- **ZipPy-Style Compression Entropy** — Real `zlib`/deflate compression-ratio perplexity via `pako`, paired with sentence-length burstiness and lexical diversity scores.
- **Invisible Unicode & Watermark Audit** — Detects and purges zero-width spaces (`U+200B`, `U+200C`, `U+200D`, `U+FEFF`), covert Unicode tag characters (`U+E0000–U+E007F`), bidi overrides, exotic whitespace, and Cyrillic/Latin homoglyphs.
- **Reference Similarity Diff** — Optional 4-gram Jaccard and containment overlap comparison against any source passage.

### 3. Academic Citation Engine
- **Discipline Auto-Detection** — Matches passages across 6 academic taxonomies (Computer Science & AI, Engineering & Physics, Mathematics & Statistics, Quantitative Finance, Medical & Life Sciences, Social Sciences).
- **Multi-Format Export** — Injects inline **APA**, **IEEE**, or **LaTeX (`\cite{}`) ** citations and exports ready-to-use `citations.bib` and `citations.json`.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6
- **Local Processing:** `jszip` (in-place `.docx` XML & `.zip` bundling), `pako` (`zlib` compression entropy), `lucide-react`
- **Testing:** Vitest

---

## Project Structure

```text
├── public/assets/              # Turnitout & Agnific brand SVGs/PNGs
├── src/
│   ├── engine/
│   │   ├── lexicon.ts          # Phrase, nominalization, passive & lexical rule banks
│   │   ├── humanizer.ts        # Multi-stage deterministic pipeline, best-of-5 seed & diff
│   │   ├── masker.ts           # LaTeX, citation, quote, number & code masking
│   │   ├── watermarkPurger.ts  # Zero-width, tag watermark & homoglyph scanner/purger
│   │   ├── entropyChecker.ts   # zlib entropy, burstiness, cliché & 4-gram overlap
│   │   ├── citationEngine.ts   # Discipline matcher & BibTeX/LaTeX/JSON exporter
│   │   ├── docProcessor.ts     # In-place .docx XML processor & ZIP bundler
│   │   └── engine.test.ts      # Vitest unit test suite
│   ├── components/
│   │   ├── HumanizerTab.tsx
│   │   ├── CheckerTab.tsx
│   │   ├── CitationTab.tsx
│   │   ├── WorkflowTab.tsx
│   │   └── CadenceWaveChart.tsx
│   ├── App.tsx
│   └── styles.css
└── package.json
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start local development server (http://localhost:5173)
npm run dev

# Run deterministic engine unit tests
npm test

# Type-check and build static production bundle into dist/
npm run build
```

## Firebase Realtime Database & `/admin` Dashboard

Turnitout uses **Firebase Realtime Database only** (`firebase/database`) to log anonymous usage events to `/turnitout_events` for the `/admin` analytics console.

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. In Firebase Console → **Realtime Database**, create a database and copy its URL into `VITE_FIREBASE_DATABASE_URL`, plus your Web App keys (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`), and set `VITE_ADMIN_USERNAME` / `VITE_ADMIN_PASSWORD`.
3. Set Realtime Database Rules for `/turnitout_events` so the app can append events and `/admin` can read them.
4. Visit `/admin` in your browser to inspect live analytics (falls back to `localStorage` automatically when `.env` is unset).

## Deployment

Turnitout by Agnific runs **100% client-side** with zero backend requirements. Deploy the `dist/` folder directly to **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages** (configure SPA fallback rewrite to `index.html` so `/admin` resolves directly).

---

<p align="center">
  <img src="public/assets/agnific-sidelogo.png" alt="Agnific — Intelligence Built for Impact" width="180" />
</p>

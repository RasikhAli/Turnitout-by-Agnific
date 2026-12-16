<p align="center">
  <img src="screens/turnitout-linkedin-featured.png" alt="Turnitout by Agnific — Zero-AI Manuscript Workbench" width="100%" />
</p>

<h1 align="center">Turnitout by Agnific</h1>

<p align="center">
  <a href="https://turnitout.agnific.com/"><strong>Live App: turnitout.agnific.com</strong></a> ·
  <a href="https://www.agnific.com"><strong>Agnific</strong></a> ·
  <a href="https://github.com/RasikhAli/Turnitout-by-Agnific"><strong>GitHub</strong></a>
</p>

<p align="center">
  <strong>Free, privacy-first, deterministic manuscript workbench for students, researchers, and professionals.</strong><br />
  Rewrite rhythm, strip invisible Unicode watermarks &amp; document metadata, inspect zlib compression entropy and burstiness, compare visual side-by-side diffs, and generate academic citations — 100% locally in your browser with zero generative AI and zero server uploads.
</p>

---

## Screenshots

### Humanizer Workbench &amp; Live Detector Telemetry
<p align="center">
  <img src="screens/02-humanizer-workbench.png" alt="Humanizer Workbench with Dual Risk Gauges and Mirrored Cadence Waveform" width="100%" />
</p>

### 60fps Synced Side-by-Side Highlighted Diff
<p align="center">
  <img src="screens/03-humanizer-highlighted-sync.png" alt="Synced Side-by-Side Highlighted Diff" width="100%" />
</p>

### Entropy, Burstiness &amp; Watermark Checker
<p align="center">
  <img src="screens/05-entropy-checker.png" alt="Entropy and Watermark Checker" width="100%" />
</p>

### Academic Citation Engine (APA / IEEE / LaTeX + BibTeX &amp; JSON)
<p align="center">
  <img src="screens/06-citations-engine.png" alt="Academic Citation Engine" width="100%" />
</p>

### Official Turnitin Report Checkout (IBAN + Dynamic QR)
<p align="center">
  <img src="screens/04-turnitin-report-checkout.png" alt="Official Turnitin Report Checkout Modal" width="100%" />
</p>

---

## Key Capabilities

### 1. Programmatic Humanizer &amp; Batch Document Processor
- **Zero-AI Deterministic Engine** — Seeded linguistic pipeline with **Best-of-5** automatic seed optimization that minimizes AI-pattern risk while maximizing sentence burstiness and entropy.
- **Deep Linguistic Lexicon** — 115+ cliché, nominalization, and stiff-passive rules paired with register-aware lexical variation (`Academic`, `Professional`, `Natural`), cadence restructuring, and consecutive sentence-opener diversification.
- **Syntax-Safe Masking** — Protects LaTeX equations &amp; macros (`\begin{equation}`, `\cite{}`, `$...$`), APA/IEEE citations, direct quotes, URLs, and numeric measurements byte-for-byte.
- **Source Code Mode** — Refines comments and docstrings across `.py`, `.js`, `.ts`, `.java`, `.cpp`, `.c`, `.cs`, `.go`, and `.rs` files while keeping executable code 100% untouched.
- **In-Place `.docx` XML &amp; Batch ZIP Bundler** — Edits Word `.docx` paragraphs in browser memory while preserving tables, images, headings, margins, headers, and footers, stripping author metadata from `docProps/core.xml`, and exporting branded `.zip` archives.
- **Document Insights Visual Diff Modal** — Click **View insights** on any uploaded document to inspect a full-screen, 60fps row-aligned **Side-by-Side Highlighted Diff** (with **Changed only** filter), **Unified Proofreader Diff**, dual **Before → After Risk Gauges**, and **Cadence Waveform**.

### 2. Entropy, Watermark &amp; Similarity Checker
- **Mirrored Sentence Cadence Waveform** — Custom SVG Bézier chart comparing refined sentence rhythm (top) against the original source draft (bottom).
- **ZipPy-Style Compression Entropy** — Real `zlib` compression-ratio perplexity via `pako`, paired with sentence-length burstiness and lexical diversity.
- **Invisible Unicode &amp; Watermark Scanner** — Detects and purges zero-width spaces (`U+200B`, `U+200C`, `U+200D`, `U+FEFF`), covert Unicode tag characters (`U+E0000–U+E007F`), bidi overrides, exotic whitespace, and Cyrillic/Latin homoglyphs.
- **4-Gram Reference Overlap** — Optional Jaccard and containment similarity diff against any reference draft.

### 3. Academic Citation Engine
- Auto-detects discipline across 6 taxonomies, places inline **APA**, **IEEE**, or **LaTeX (`\cite{}`)** citations, and exports `citations.bib` and `citations.json`.

### 4. Official Turnitin Reports &amp; `/admin` Realtime Analytics
- **Official Turnitin Report Ordering** — Transparent volume pricing (`PKR 550 / $2` per document, `20% off` at `2+` docs, `30% off` at `5+` docs), **IBAN** &amp; live **Dynamic QR Code** payment options, and one-click pre-filled **WhatsApp** submission.
- **`/admin` Analytics Console** — Protected by `.env` credentials and powered by **Firebase Realtime Database** (with automatic `localStorage` fallback): 6 KPI cards, 7-day SVG usage trend chart, time/feature filters, mode &amp; community attribution, Turnitin order ledger, and CSV export.

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 6
- **Local Document &amp; Signal Engines:** `jszip`, `pako`, `qrcode`, `lucide-react`
- **Analytics:** `firebase/database` (Firebase Realtime Database only)
- **Testing:** Vitest

---

## Getting Started

```bash
# Install dependencies
npm install

# Copy environment template
cp .env.example .env

# Start local dev server (http://localhost:5173)
npm run dev

# Run unit tests
npm test

# Type-check and build static production bundle into dist/
npm run build
```

---

## Connecting Firebase Realtime Database (`/admin`)

Turnitout uses **Firebase Realtime Database only** (`firebase/database`) to store anonymous usage events under `/turnitout_events`.

1. Open [Firebase Console](https://console.firebase.google.com/) → **Build → Realtime Database** → **Create Database** and copy the database URL (`https://<project>-default-rtdb.firebaseio.com`).
2. Open **Project Settings → Your apps → Web App (`</>`)** and copy `apiKey`, `authDomain`, `projectId`, and `appId`.
3. Add them to `.env` (see `.env.example`):
   ```env
   VITE_FIREBASE_API_KEY=
   VITE_FIREBASE_AUTH_DOMAIN=
   VITE_FIREBASE_DATABASE_URL=
   VITE_FIREBASE_PROJECT_ID=
   VITE_FIREBASE_APP_ID=

   VITE_ADMIN_USERNAME=admin
   VITE_ADMIN_PASSWORD=your-strong-password
   ```
4. Set your Realtime Database Rules:
   ```json
   {
     "rules": {
       "turnitout_events": {
         ".read": true,
         ".write": true,
         ".indexOn": ["createdAt"]
       }
     }
   }
   ```
5. Visit `/admin` to sign in and monitor live usage.

---

## Deploying Free on Cloudflare Pages (Recommended)

1. Push this repo to GitHub and connect it in **Cloudflare Dashboard → Workers &amp; Pages → Create → Pages**.
2. Configure build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Add your `VITE_FIREBASE_*`, `VITE_ADMIN_USERNAME`, and `VITE_ADMIN_PASSWORD` environment variables in Cloudflare Pages settings and deploy.

---

<p align="center">
  <img src="public/assets/agnific-sidelogo.png" alt="Agnific — Intelligence Built for Impact" width="180" />
</p>

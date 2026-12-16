import JSZip from 'jszip';
import { humanizeText, HumanizeOptions, HumanizeResult } from './humanizer';
import { DocumentMode } from './masker';

export interface ProcessedFileItem {
  originalName: string;
  outputName: string;
  extension: string;
  blob: Blob;
  originalText: string;
  previewText: string;
  stats: HumanizeResult;
}

const CODE_EXTENSIONS = new Set([
  'py', 'js', 'jsx', 'ts', 'tsx', 'java', 'cpp', 'cc', 'c', 'h', 'hpp', 'cs', 'go', 'rs', 'php', 'rb', 'swift', 'kt',
]);

export function detectModeFromFilename(filename: string): DocumentMode {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'tex' || ext === 'bib') return 'latex';
  if (CODE_EXTENSIONS.has(ext)) return 'code';
  return 'text';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Processes a .docx file in-place inside browser memory, preserving tables,
 * images, styles, headers, and footers while humanizing paragraph text and
 * stripping identifying metadata from docProps/core.xml.
 */
export async function processDocxFile(
  file: File,
  options: Partial<HumanizeOptions>,
  stripMetadata = true
): Promise<ProcessedFileItem> {
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error(`Invalid DOCX archive: word/document.xml not found in ${file.name}`);
  }

  const xml = await docXmlFile.async('string');
  const extractedParagraphs: string[] = [];
  const humanizedParagraphs: string[] = [];

  // Process paragraph-by-paragraph (<w:p>...</w:p>) to preserve XML structure
  const updatedXml = xml.replace(/<w:p\b[^>]*>[\s\S]*?<\/w:p>/g, (paraXml) => {
    const tMatches: Array<{ full: string; inner: string; openTag: string }> = [];
    const tRegex = /(<w:t(?:\s[^>]*)?>)([\s\S]*?)(<\/w:t>)/g;
    let match: RegExpExecArray | null;
    while ((match = tRegex.exec(paraXml)) !== null) {
      tMatches.push({ full: match[0], openTag: match[1], inner: match[2] });
    }
    if (tMatches.length === 0) return paraXml;

    const rawParaText = tMatches.map((t) => unescapeXml(t.inner)).join('');
    if (rawParaText.trim().length < 4) return paraXml;

    extractedParagraphs.push(rawParaText);
    const res = humanizeText(rawParaText, { ...options, mode: 'text' });
    humanizedParagraphs.push(res.output);

    // Put humanized text into the first <w:t> run (with xml:space="preserve") and clear subsequent text runs
    // to preserve paragraph styling cleanly without breaking XML tags.
    let runIndex = 0;
    return paraXml.replace(tRegex, (_m, openTag: string, _inner: string, closeTag: string) => {
      if (runIndex === 0) {
        runIndex++;
        const safeOpen = openTag.includes('xml:space') ? openTag : '<w:t xml:space="preserve">';
        return `${safeOpen}${escapeXml(res.output)}${closeTag}`;
      }
      runIndex++;
      return `${openTag}${closeTag}`;
    });
  });

  zip.file('word/document.xml', updatedXml);

  // Strip identifying & generator metadata from docProps/core.xml
  if (stripMetadata) {
    const coreFile = zip.file('docProps/core.xml');
    if (coreFile) {
      let coreXml = await coreFile.async('string');
      coreXml = coreXml
        .replace(/<dc:creator>[\s\S]*?<\/dc:creator>/g, '<dc:creator></dc:creator>')
        .replace(/<cp:lastModifiedBy>[\s\S]*?<\/cp:lastModifiedBy>/g, '<cp:lastModifiedBy></cp:lastModifiedBy>');
      zip.file('docProps/core.xml', coreXml);
    }
  }

  const outBlob = await zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  const combinedOriginal = extractedParagraphs.join('\n\n');
  const combinedHumanized = humanizedParagraphs.join('\n\n');
  const summaryStats = humanizeText(combinedOriginal, { ...options, mode: 'text' });
  summaryStats.output = combinedHumanized;

  const baseName = file.name.replace(/\.docx$/i, '');
  return {
    originalName: file.name,
    outputName: `${baseName}_turnitout.docx`,
    extension: 'docx',
    blob: outBlob,
    originalText: combinedOriginal,
    previewText: combinedHumanized,
    stats: summaryStats,
  };
}

export async function processTextBasedFile(
  file: File,
  options: Partial<HumanizeOptions>
): Promise<ProcessedFileItem> {
  const raw = await file.text();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'txt';
  const mode = detectModeFromFilename(file.name);
  const stats = humanizeText(raw, { ...options, mode });

  const blob = new Blob([stats.output], { type: 'text/plain;charset=utf-8' });
  const dotIdx = file.name.lastIndexOf('.');
  const outputName =
    dotIdx > 0
      ? `${file.name.slice(0, dotIdx)}_turnitout${file.name.slice(dotIdx)}`
      : `${file.name}_turnitout.txt`;

  return {
    originalName: file.name,
    outputName,
    extension: ext,
    blob,
    originalText: raw,
    previewText: stats.output,
    stats,
  };
}

export async function processUploadedFiles(
  files: File[],
  options: Partial<HumanizeOptions>,
  stripDocxMetadata = true
): Promise<ProcessedFileItem[]> {
  const results: ProcessedFileItem[] = [];
  for (const file of files) {
    if (file.name.toLowerCase().endsWith('.docx')) {
      results.push(await processDocxFile(file, options, stripDocxMetadata));
    } else {
      results.push(await processTextBasedFile(file, options));
    }
  }
  return results;
}

export async function createBrandedZipBundle(
  items: Array<{ filename: string; content: Blob | string }>
): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.filename, item.content);
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const blob = await zip.generateAsync({ type: 'blob' });
  return {
    blob,
    filename: `Turnitout_by_Agnific_${timestamp}.zip`,
  };
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

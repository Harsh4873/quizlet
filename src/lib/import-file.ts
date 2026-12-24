import type JSZipType from 'jszip';
import { readCardText, type ReadText } from './deck-text';
import { parseXml, textOf, type XmlElement } from './xml';

export const FILE_TYPES = '.pptx,.docx,.csv,.tsv,.txt,.md,.markdown';

export interface FileCards extends ReadText {
  note?: string;
}

/** A Word document as lines of text. A table row becomes one line with tabs between its cells. */
export function wordText(documentXml: string): string {
  const root = parseXml(documentXml);
  if (!root) return '';
  const lines: string[] = [];
  const paragraphText = (node: XmlElement) => textOf(node).replace(/\s+/g, ' ').trim();
  const cellText = (cell: XmlElement): string =>
    cell.children.flatMap((child) => (child.kind === 'element' && child.local === 'p' ? [paragraphText(child)] : [])).filter(Boolean).join(' ');
  const walk = (node: XmlElement) => {
    for (const child of node.children) {
      if (child.kind !== 'element') continue;
      if (child.local === 'tr') {
        const cells = child.children.flatMap((cell) => (cell.kind === 'element' && cell.local === 'tc' ? [cellText(cell)] : []));
        if (cells.some(Boolean)) lines.push(cells.join('\t'));
      } else if (child.local === 'p') {
        const text = paragraphText(child);
        if (text) lines.push(text);
      } else walk(child);
    }
  };
  walk(root);
  return lines.join('\n');
}

/** Finds the cards in a file. Nothing leaves the browser. */
export async function readCardFile(file: File, onProgress?: (text: string) => void): Promise<FileCards> {
  const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  if (/\.pptx$/i.test(file.name)) {
    const { cardsFromSlides } = await import('./pptx-import');
    const converted = await cardsFromSlides(file, {
      fallbackTitle: name,
      maxChars: 520_000,
      onProgress: ({ slide, slides }) => onProgress?.(`Reading slide ${slide} of ${slides}…`),
    });
    const { skippedFigures } = converted.stats;
    return {
      title: converted.title,
      cards: converted.cards,
      skipped: [],
      note: skippedFigures ? `${skippedFigures} ${skippedFigures === 1 ? 'picture was' : 'pictures were'} too big to include.` : undefined,
    };
  }

  if (/\.docx$/i.test(file.name)) {
    const { default: JSZip } = (await import('jszip')) as unknown as { default: typeof JSZipType };
    const zip = await JSZip.loadAsync(await file.arrayBuffer()).catch(() => null);
    const xml = await zip?.file('word/document.xml')?.async('string');
    if (!xml) throw new Error('That Word file could not be read. Save it again as .docx, or copy the text and paste it here.');
    const read = readCardText(wordText(xml));
    return { ...read, title: read.title ?? name };
  }

  if (/\.(?:csv|tsv|txt|md|markdown)$/i.test(file.name)) {
    const read = readCardText(await file.text(), { csv: /\.csv$/i.test(file.name) });
    return { ...read, title: read.title ?? name };
  }

  throw new Error('Choose a PowerPoint, Word, spreadsheet (.csv) or text file.');
}

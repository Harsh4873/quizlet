import type { TermCard } from '../model';
import { extractStudyMaterial, hashId, normalizeKey } from './extract';
import { normalizeHtmlInMarkdown } from './html-text';

/** One card as a person writes it. */
export interface DeckCard {
  front: string;
  back: string;
  section?: string;
  images?: TermCard['images'];
}

export interface ReadText {
  title?: string;
  cards: DeckCard[];
  /** Lines that had only one side. */
  skipped: string[];
}

/* ------------------------------------------------------------------ *
 * Saved form: a Markdown list, one line per card
 * ------------------------------------------------------------------ */

const FRONT_MATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const CARD_LINE_RE = /^- \*\*((?:\\.|[^*\\])*)\*\*: (.*)$/;
const IMAGE_LINE_RE = /^\s+!\[([^\]]*)\]\((data:image\/[^)\s]+|https?:\/\/[^)\s]+)\)$/;

function escapeSide(text: string): string {
  return text.trim().replace(/\\/g, '\\\\').replace(/\*/g, '\\*').replace(/\r?\n/g, '\\n');
}

function unescapeSide(text: string): string {
  return text.replace(/\\([\\*n])/g, (_match, c: string) => (c === 'n' ? '\n' : c)).trim();
}

export function deckMarkdown(title: string, cards: DeckCard[]): string {
  const lines = ['---', 'deck: cards', '---', '', `# ${title.replace(/\s+/g, ' ').trim()}`, ''];
  let section = '';
  for (const card of cards) {
    if (!card.front.trim() || !card.back.trim()) continue;
    const next = (card.section ?? '').replace(/\s+/g, ' ').trim();
    if (next !== section) {
      lines.push('', `## ${next || 'Cards'}`, '');
      section = next;
    }
    lines.push(`- **${escapeSide(card.front)}**: ${escapeSide(card.back)}`);
    for (const image of card.images ?? []) lines.push(`  ![${image.alt.replace(/[[\]\n]/g, ' ')}](${image.src})`);
  }
  return `${lines.join('\n')}\n`;
}

/** A deck whose cards were written one by one, as opposed to notes that cards are read from. */
export function isCardDeck(markdown: string): boolean {
  const front = markdown.match(FRONT_MATTER_RE);
  return Boolean(front && /^deck:\s*cards\s*$/m.test(front[1]));
}

/** Cards of a saved deck. The id depends on the front, so fixing an answer keeps its progress. */
export function readDeckCards(markdown: string): TermCard[] {
  const cards: TermCard[] = [];
  const seen = new Map<string, number>();
  let section = '';
  for (const line of markdown.replace(FRONT_MATTER_RE, '').split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      section = heading[1].trim();
      continue;
    }
    const image = line.match(IMAGE_LINE_RE);
    if (image && cards.length > 0) {
      const last = cards[cards.length - 1];
      last.images = [...(last.images ?? []), { alt: image[1], src: image[2] }];
      continue;
    }
    const match = line.match(CARD_LINE_RE);
    if (!match) continue;
    const term = unescapeSide(match[1]);
    const definition = unescapeSide(match[2]);
    if (!term || !definition) continue;
    const copies = seen.get(term) ?? 0;
    seen.set(term, copies + 1);
    cards.push({ id: hashId(`card|${term}|${copies}`), term, definition, section, source: 'card' });
  }
  return cards;
}

/* ------------------------------------------------------------------ *
 * Pasted lists and notes
 * ------------------------------------------------------------------ */

/** Splits spreadsheet text, including quoted cells with commas and line breaks. */
export function readRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell.trim() === '') {
      quoted = true;
      cell = '';
    } else if (c === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (c === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else if (c !== '\r') cell += c;
  }
  row.push(cell.trim());
  rows.push(row);
  return rows.filter((cells) => cells.some(Boolean));
}

const HEADER_RE = /^(?:terms?|fronts?|questions?|words?|prompts?|definitions?|backs?|answers?|meanings?|translations?)$/i;

function rowsToCards(rows: string[][]): ReadText {
  let body = rows;
  let title: string | undefined;
  if (body.length > 2 && body[0].filter(Boolean).length === 1 && body[1].filter(Boolean).length > 1) {
    title = body[0].find(Boolean);
    body = body.slice(1);
  }
  if (body[0]?.length > 1 && body[0].slice(0, 2).every((cell) => HEADER_RE.test(cell))) body = body.slice(1);
  const cards: DeckCard[] = [];
  const skipped: string[] = [];
  for (const [front = '', ...rest] of body) {
    const back = rest.filter(Boolean).join(', ');
    if (front && back) cards.push({ front, back });
    else skipped.push(front || back);
  }
  return { title, cards, skipped };
}

/** What may stand between the two sides, most telling first. */
const SEPARATORS = [/\t+/, /\s+[–—]\s*/, /\s+-{1,2}\s+/, /\s*[:：]\s+/, /\s+=\s+/, /\s*\|\s*/, /\s*;\s+/, /(?<!\d)[:：](?![\d/])/];
const BULLET_RE = /^\s*(?:[-*•◦▪]|\d{1,3}[.)])\s+/;

function split(line: string, separator: RegExp): [string, string] | null {
  const match = line.match(separator);
  if (!match || match.index === undefined) return null;
  const front = line.slice(0, match.index).trim();
  const back = line.slice(match.index + match[0].length).trim();
  return front && back ? [front, back] : null;
}

const Q_LINE_RE = /^\s*(?:q|question)\s*\d*\s*[:.)]\s*(.+)$/i;
const A_LINE_RE = /^\s*(?:a|answer)\s*\d*\s*[:.)]\s*(.*)$/i;

function questionPairs(lines: string[]): ReadText {
  const cards: DeckCard[] = [];
  const skipped: string[] = [];
  let front = '';
  let back: string[] | null = null;
  const flush = () => {
    const answer = back?.join('\n').trim() ?? '';
    if (front && answer) cards.push({ front, back: answer });
    else if (front) skipped.push(front);
    front = '';
    back = null;
  };
  for (const line of lines) {
    const question = line.match(Q_LINE_RE);
    const answer = line.match(A_LINE_RE);
    if (question) {
      flush();
      front = question[1].trim();
    } else if (answer && front && back === null) back = [answer[1].trim()];
    else if (back && line.trim()) back.push(line.trim());
    else if (front && back === null && line.trim()) front = `${front} ${line.trim()}`;
  }
  flush();
  return { cards, skipped };
}

function looksLikeNotes(text: string): boolean {
  return /^#{1,6}\s+\S/m.test(text) || /\*\*[^*\n]+\*\*/.test(text) || /^\s*\|?\s*:?-{3,}:?\s*\|/m.test(text);
}

function dedupe(cards: DeckCard[]): DeckCard[] {
  const seen = new Set<string>();
  return cards.filter((card) => {
    const key = `${card.front}\n${card.back}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Reads cards out of whatever a person pastes: a list, spreadsheet cells, Q and A lines, or Markdown notes. */
export function readCardText(source: string, options: { csv?: boolean } = {}): ReadText {
  const text = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!text.trim()) return { cards: [], skipped: [] };

  if (isCardDeck(text)) {
    return { cards: readDeckCards(text).map(({ term, definition, section, images }) => ({ front: term, back: definition, section, images })), skipped: [] };
  }

  const lines = text.split('\n');
  const filled = lines.filter((line) => line.trim());

  if (filled.filter((line) => line.includes('\t')).length >= filled.length * 0.6) {
    const read = rowsToCards(readRows(text, '\t'));
    return { ...read, cards: dedupe(read.cards) };
  }
  if (options.csv) {
    const semicolons = (filled[0].match(/;/g) ?? []).length > (filled[0].match(/,/g) ?? []).length;
    const read = rowsToCards(readRows(text, semicolons ? ';' : ','));
    return { ...read, cards: dedupe(read.cards) };
  }
  if (filled.some((line) => Q_LINE_RE.test(line)) && filled.some((line) => A_LINE_RE.test(line)) && !looksLikeNotes(text)) {
    const read = questionPairs(lines);
    if (read.cards.length > 0) return { ...read, cards: dedupe(read.cards) };
  }
  if (looksLikeNotes(text)) {
    const notes = cardsFromNotes(text);
    if (notes.cards.length > 0) return notes;
  }

  // One card per line. The separator most lines share is tried first, so a dash inside an answer doesn't split it.
  const clean = filled.map((line) => line.replace(BULLET_RE, '').trim());
  const order = SEPARATORS
    .map((separator, rank) => ({ separator, rank, hits: clean.filter((line) => split(line, separator)).length }))
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.rank - b.rank)
    .map((entry) => entry.separator);
  if (order.length === 0) {
    if (clean.length > 1 && clean.every((line) => (line.match(/,/g) ?? []).length === 1)) order.push(/\s*,\s*/);
    else {
      const blocks = text.split(/\n\s*\n/).map((block) => block.split('\n').map((line) => line.trim()).filter(Boolean)).filter((block) => block.length > 0);
      if (blocks.length > 0 && blocks.every((block) => block.length === 2)) return { cards: blocks.map(([front, back]) => ({ front, back })), skipped: [] };
      return { cards: [], skipped: clean };
    }
  }

  const cards: DeckCard[] = [];
  const skipped: string[] = [];
  let title: string | undefined;
  clean.forEach((line, index) => {
    for (const separator of order) {
      const sides = split(line, separator);
      if (sides) {
        cards.push({ front: sides[0], back: sides[1] });
        return;
      }
    }
    if (index === 0 && clean.length > 2) title = line.replace(/[:：]\s*$/, '');
    else skipped.push(line);
  });
  return { title, cards: dedupe(cards), skipped };
}

const GENERIC_PROMPT_RE = /^What is the key idea in “(.+)”\?$/;

/** Cards from headed notes: defined terms, tables, question and answer lines, then whole sections. */
export function cardsFromNotes(source: string): ReadText {
  const markdown = normalizeHtmlInMarkdown(source);
  const { terms, doc } = extractStudyMaterial(markdown);
  const covered = new Set(terms.filter((term) => term.source !== 'section').map((term) => normalizeKey(term.section)));
  const cards: DeckCard[] = [];
  for (const term of terms) {
    if (term.source === 'section') {
      if (covered.has(normalizeKey(term.section))) continue;
      cards.push({ front: term.term.match(GENERIC_PROMPT_RE)?.[1] ?? term.term, back: term.definition, section: term.section });
      continue;
    }
    cards.push({ front: term.term, back: term.definition, section: term.section, images: term.images });
  }
  return { title: doc.title, cards: dedupe(cards), skipped: [] };
}

/** Two columns for a spreadsheet or another flashcard app. */
export function deckCsv(cards: Pick<TermCard, 'term' | 'definition'>[]): string {
  const cell = (text: string) => (/[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text);
  return ['Front,Back', ...cards.map((card) => `${cell(card.term)},${cell(card.definition)}`)].join('\r\n') + '\r\n';
}

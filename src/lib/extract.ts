import type { Block, Inline, ParsedDoc, StudyMaterial, TermCard, TermSource } from '../model';
import { isCardDeck, readDeckCards } from './deck-text';
import { parseMarkdown, plainText } from './markdown';

const MAX_TERMS = 2_000;
const MAX_SECTION_CARDS = 24;
const SEPARATOR_RE = /^\s*(?:[:：]|[—–―]|::|[-=]{1,2})\s*/;
const DEFINITION_CONNECTOR_RE = /^\s*(?:is|are|means?|refers? to|describes?|represents?|equals?|=)\s+/i;
const IMPLICIT_DEFINITION_RE = /^\s*(?:an?\s+|the\s+|how\s+|whether\s+|probability\b|ratio\b)/i;
function bareHeading(section: string): string {
  return section.replace(/^\d+(?:\.\d+)*[.)]?\s*/, '').trim();
}

/**
 * Sections that are publishing apparatus rather than subject matter. Mining
 * them yields cards about citations and funding statements, not the material.
 */
const NON_STUDY_SECTION_RE =
  /^(?:references?|bibliography|literature cited|works cited|acknowledgements?|acknowledgments?|funding(?: statement| information)?|competing interests?|conflicts? of interest|author contributions?|declarations?|data availability(?: statement)?|code availability|ethics(?: statement| approval)?)$/i;

/** No cards of any kind come from these sections. */
export function isNonStudySection(section: string): boolean {
  return NON_STUDY_SECTION_RE.test(bareHeading(section));
}

/**
 * Sections whose *contents* are worth studying but whose heading makes a poor
 * question — a glossary's entries are cards, "What is the key idea in
 * Glossary?" is not.
 */
const NON_QUESTION_SECTION_RE = /^(?:contents?|glossary|index|abbreviations|supplementary material|supporting information|equations)$/i;

export function isNonQuestionSection(section: string): boolean {
  return isNonStudySection(section) || NON_QUESTION_SECTION_RE.test(bareHeading(section));
}

const QUESTION_RE = /^(?:q|question)\s*(?:\d+)?\s*[:.)\-–—]\s*(.+)$/i;
const ANSWER_RE = /^(?:a|answer)\s*(?:\d+)?\s*[:.)\-–—]\s*(.+)$/i;

/** Stable content id: djb2 hash rendered in base 36. */
export function hashId(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

export function normalizeKey(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface Unit {
  text: string;
  inlines: Inline[];
  section: string;
  isItem: boolean;
}

function collectUnits(blocks: Block[], section: string, units: Unit[], tables: { block: Extract<Block, { type: 'table' }>; section: string }[]): string {
  let current = section;
  for (const block of blocks) {
    if (block.type === 'heading') {
      current = block.text || current;
    } else if (block.type === 'para') {
      units.push({ text: block.text, inlines: block.inlines, section: current, isItem: false });
    } else if (block.type === 'list') {
      collectListUnits(block, current, units);
    } else if (block.type === 'quote') {
      current = collectUnits(block.blocks, current, units, tables);
    } else if (block.type === 'table') {
      tables.push({ block, section: current });
    }
  }
  return current;
}

function collectListUnits(list: Extract<Block, { type: 'list' }>, section: string, units: Unit[]): void {
  for (const item of list.items) {
    units.push({ text: item.text, inlines: item.inlines, section, isItem: true });
    if (item.children) collectListUnits(item.children, section, units);
  }
}

function isReasonableTerm(term: string): boolean {
  if (term.length < 2 || term.length > 80) return false;
  if (!/[a-zA-ZÀ-ɏͰ-῿぀-鿿]/.test(term)) return false;
  if (term.includes('://') || term.includes('|')) return false;
  if (term.trim().split(/\s+/).length > 8) return false;
  if (/[.!?]$/.test(term.trim())) return false;
  return true;
}

function termFromBoldStart(unit: Unit): { term: string; definition: string } | null {
  const [first, ...rest] = unit.inlines;
  if (!first || first.kind !== 'bold') return null;
  let term = first.text.trim();
  let definition = plainText(rest);
  const endsWithColon = /[:：]\s*$/.test(term);
  if (endsWithColon) {
    term = term.replace(/[:：]\s*$/, '').trim();
    definition = definition.replace(/^\s*[—–\-]\s*/, '').trim();
  } else {
    const m = definition.match(SEPARATOR_RE);
    if (m) definition = definition.slice(m[0].length).trim();
    else {
      const connector = definition.match(DEFINITION_CONNECTOR_RE);
      if (connector) definition = definition.slice(connector[0].length).trim();
      else if (!IMPLICIT_DEFINITION_RE.test(definition)) return null;
    }
  }
  if (!isReasonableTerm(term) || definition.length < 4) return null;
  return { term, definition };
}

function termFromColonLine(unit: Unit): { term: string; definition: string } | null {
  if (unit.inlines[0]?.kind === 'bold') return null; // handled by the bold rule
  if (unit.inlines[0]?.kind === 'link') return null; // usually a linked table of contents entry
  if (!unit.isItem && unit.text.length > 120) return null;
  const idx = unit.text.indexOf(': ');
  if (idx <= 0) return null;
  const term = unit.text.slice(0, idx).trim();
  const definition = unit.text.slice(idx + 2).trim();
  if (!isReasonableTerm(term) || definition.length < 8) return null;
  if (/\d$/.test(term) && /^\d/.test(definition)) return null; // looks like a time or ratio
  if (QUESTION_RE.test(unit.text) || ANSWER_RE.test(unit.text)) return null;
  return { term, definition };
}

const FIGURE_RE = /\[\[fig:([a-z0-9-]+)\]\]/g;

/** Pull a diagram id out of an answer and keep the words. */
export function splitFigure(text: string): { definition: string; figure?: string } {
  let figure: string | undefined;
  const definition = text
    .replace(FIGURE_RE, (_match, id: string) => {
      figure = id;
      return ' ';
    })
    .replace(/\s+/g, ' ')
    .trim();
  return { definition, figure };
}

function concise(text: string, maximum = 420): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maximum) return clean;
  const clipped = clean.slice(0, maximum + 1);
  const sentenceEnd = Math.max(clipped.lastIndexOf('. '), clipped.lastIndexOf('? '), clipped.lastIndexOf('! '));
  const wordEnd = clipped.lastIndexOf(' ');
  const end = sentenceEnd >= Math.floor(maximum * 0.55) ? sentenceEnd + 1 : wordEnd;
  return `${clipped.slice(0, Math.max(1, end)).trim()}…`;
}

function labeledAnswer(definition: string, inlines: Inline[]): TermCard['answerParts'] {
  const labels = inlines.flatMap((run, index) =>
    run.kind === 'bold' && run.text.endsWith('.') ? [index] : []);
  const first = labels.findIndex(index => definition.startsWith(inlines[index].text));
  if (first < 0 || labels.length - first < 2) return;
  const parts = labels.slice(first).map((index, offset) => ({
    label: inlines[index].text,
    text: splitFigure(plainText(inlines.slice(index + 1, labels[first + offset + 1]))).definition,
  }));
  // Keep the plain answer authoritative, even when a question also contains bold text.
  if (parts.every(part => part.text) &&
      parts.map(part => `${part.label} ${part.text}`).join(' ') === splitFigure(definition).definition) {
    return parts;
  }
}

function questionFromHeading(heading: string): string {
  const clean = heading.replace(/^\d+(?:\.\d+)*[.)]?\s*/, '').trim();
  if (/[?？]/.test(clean)) return clean;
  const inverted = clean.match(/^(why|how)\s+(.+?)\s+(is|are|was|were|can|could|should|would|does|do|did)\s+(.+)$/i);
  if (inverted) return `${inverted[1]} ${inverted[3]} ${inverted[2]} ${inverted[4]}?`;
  if (/^how\s+(?:these|those)\b/i.test(clean)) return clean.replace(/^how\s+/i, 'How do ') + '?';
  if (/^what\s+it\s+is$/i.test(clean)) return 'What is it?';
  if (/^what\s+it\s+produces$/i.test(clean)) return 'What does it produce?';
  if (/^(?:why|how|what|when|where|which|who|can|does|do|is|are|should|could|would)\b/i.test(clean)) return `${clean}?`;
  return `What is the key idea in “${clean}”?`;
}

function firstSectionAnswer(blocks: Block[], headingIndex: number, depth: number): string | undefined {
  const pieces: string[] = [];
  for (let index = headingIndex + 1; index < blocks.length; index += 1) {
    const block = blocks[index];
    if (block.type === 'heading' && block.depth <= depth) break;
    // Q/A pairs under a heading are already cards; a heading over them is a grouping, not a question.
    if (block.type === 'para' && (QUESTION_RE.test(block.text) || ANSWER_RE.test(block.text))) continue;
    if (block.type === 'para' && block.text.length >= 28) pieces.push(block.text);
    else if (block.type === 'list' && pieces.length === 0) {
      pieces.push(...block.items.slice(0, 3).map((item) => item.text));
    } else if (block.type === 'quote' && pieces.length === 0) {
      const nested = block.blocks.find((item) => item.type === 'para');
      if (nested?.type === 'para') pieces.push(nested.text);
    }
    if (pieces.join(' ').length >= 180) break;
  }
  const answer = concise(pieces.join(' '));
  return answer.length >= 35 ? answer : undefined;
}

function sectionCards(doc: ParsedDoc): Array<{ term: string; definition: string; section: string }> {
  const cards: Array<{ term: string; definition: string; section: string }> = [];
  for (let index = 0; index < doc.blocks.length && cards.length < MAX_SECTION_CARDS; index += 1) {
    const block = doc.blocks[index];
    if (block.type !== 'heading' || block.depth < 2 || block.depth > 3) continue;
    const heading = block.text.replace(/^\d+(?:\.\d+)*[.)]?\s*/, '').trim();
    if (!heading || isNonQuestionSection(heading)) continue;
    const definition = firstSectionAnswer(doc.blocks, index, block.depth);
    if (!definition) continue;
    cards.push({ term: questionFromHeading(heading), definition, section: heading });
  }
  return cards;
}

/** Reads the cards out of a saved deck, or out of notes written in Markdown. */
export function extractStudyMaterial(markdown: string): StudyMaterial {
  if (isCardDeck(markdown)) return { doc: { title: markdown.match(/^# (.+)$/m)?.[1], blocks: [] }, terms: readDeckCards(markdown) };
  const doc: ParsedDoc = parseMarkdown(markdown);
  const units: Unit[] = [];
  const tables: { block: Extract<Block, { type: 'table' }>; section: string }[] = [];
  collectUnits(doc.blocks, 'Overview', units, tables);

  const terms: TermCard[] = [];
  const seenTerms = new Map<string, number>();

  const addTerm = (
    term: string,
    definition: string,
    section: string,
    source: TermSource,
    images?: TermCard['images'],
    answerInlines?: Inline[],
  ) => {
    if (terms.length >= MAX_TERMS) return;
    const termKey = normalizeKey(term);
    if (!termKey) return;
    const answerParts = answerInlines && labeledAnswer(definition, answerInlines);
    const split = splitFigure(answerParts ? definition : concise(definition));
    const cleanDef = split.definition;
    if (cleanDef.length < 4 && !(source === 'qa' && /^[A-Z0-9]{2,4}$/.test(cleanDef))) return;
    // Authored Q/A may ask the same prompt for two separate facts. Keep both;
    // other term sources still collapse repeated definitions by term name.
    const key = source === 'qa' ? `${termKey}|${normalizeKey(cleanDef)}` : termKey;
    const existing = seenTerms.get(key);
    if (existing !== undefined) {
      if (cleanDef.length > terms[existing].definition.length || (images?.length && !terms[existing].images?.length)) {
        terms[existing] = {
          ...terms[existing],
          definition: cleanDef.length > terms[existing].definition.length ? cleanDef : terms[existing].definition,
          images: images?.length ? images : terms[existing].images,
        };
      }
      return;
    }
    seenTerms.set(key, terms.length);
    terms.push({
      id: hashId(`term|${key}|${normalizeKey(cleanDef).slice(0, 40)}`),
      term: term.trim(),
      definition: cleanDef,
      answerParts,
      section,
      source,
      figure: split.figure,
      images,
    });
  };

  const imagesOf = (inlines: Inline[]): TermCard['images'] => {
    const images = inlines
      .filter((run): run is Extract<Inline, { kind: 'image' }> => run.kind === 'image')
      .map((run) => ({ src: run.href, alt: run.text }));
    return images.length ? images : undefined;
  };

  // 1) Bold-start and colon definitions, plus Q/A pairs over adjacent units.
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    if (isNonStudySection(unit.section)) continue;
    const q = unit.text.match(QUESTION_RE);
    if (q) {
      // "Q: ...? A: ..." on adjacent lines gets merged into one paragraph.
      const inline = q[1].match(/^(.*?[?.!])\s+(?:a|answer)\s*(?:\d+)?\s*[:.)\-–—]\s*(.+)$/i);
      if (inline) {
        addTerm(ensureQuestionMark(inline[1]), inline[2].trim(), unit.section, 'qa', imagesOf(unit.inlines), unit.inlines);
        continue;
      }
      // Same merge, but the prompt has extra text after ? / . / ! (for example an ASR hint).
      const trailing = q[1].match(/^(.*?)\s+(?:a|answer)\s*(?:\d+)?\s*[:.)\-–—]\s*(.+)$/i);
      if (trailing && trailing[2].trim().length >= 4) {
        addTerm(ensureQuestionMark(trailing[1]), trailing[2].trim(), unit.section, 'qa', imagesOf(unit.inlines), unit.inlines);
        continue;
      }
      const next = units[i + 1];
      const a = next?.text.match(ANSWER_RE);
      if (a) {
        addTerm(ensureQuestionMark(q[1]), a[1].trim(), unit.section, 'qa', imagesOf(next.inlines), next.inlines);
        i += 1;
        continue;
      }
    }
    const bold = termFromBoldStart(unit);
    if (bold) {
      addTerm(bold.term, bold.definition, unit.section, 'bold', imagesOf(unit.inlines));
      continue;
    }
    const colon = termFromColonLine(unit);
    if (colon) {
      addTerm(colon.term, colon.definition, unit.section, 'colon', imagesOf(unit.inlines));
    }
  }

  // 2) Tables: first column is the term, remaining columns the definition.
  for (const { block, section } of tables) {
    if (block.header.length < 2 || isNonStudySection(section)) continue;
    for (const row of block.rows) {
      const term = row[0]?.trim() ?? '';
      const rest = row.slice(1).filter((cell) => cell.trim());
      if (!term || rest.length === 0 || !isReasonableTerm(term)) continue;
      const definition =
        block.header.length > 2
          ? rest
              .map((cell, idx) => {
                const label = block.header[idx + 1]?.trim();
                return label ? `${label}: ${cell}` : cell;
              })
              .join('; ')
          : rest.join('; ');
      addTerm(term, definition, section, 'table');
    }
  }

  // 3) Section-level recall prompts make prose-heavy documents studyable even
  //    when the author did not write every concept as “Term: definition”.
  for (const card of sectionCards(doc)) {
    addTerm(card.term, card.definition, card.section, 'section');
  }

  return { doc, terms };
}

function ensureQuestionMark(q: string): string {
  const t = q.trim();
  if (/[?？.!]$/.test(t) || /[?？]/.test(t)) return t;
  return `${t}?`;
}

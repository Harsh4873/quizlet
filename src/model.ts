/** Inline run inside a block of text. */
export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'link'; text: string; href: string }
  /** `text` is the alt text, and the caption shown if the image will not load. */
  | { kind: 'image'; text: string; href: string };

export interface ListItem {
  inlines: Inline[];
  text: string;
  children?: ListBlock;
}

export interface HeadingBlock {
  type: 'heading';
  depth: 1 | 2 | 3 | 4 | 5 | 6;
  inlines: Inline[];
  text: string;
  id: string;
}

export interface ParaBlock {
  type: 'para';
  inlines: Inline[];
  text: string;
}

export interface ListBlock {
  type: 'list';
  ordered: boolean;
  items: ListItem[];
}

export interface TableBlock {
  type: 'table';
  header: string[];
  rows: string[][];
}

export interface QuoteBlock {
  type: 'quote';
  blocks: Block[];
}

export interface CodeBlock {
  type: 'code';
  lang: string;
  code: string;
}

export interface RuleBlock {
  type: 'rule';
}

export type Block =
  | HeadingBlock
  | ParaBlock
  | ListBlock
  | TableBlock
  | QuoteBlock
  | CodeBlock
  | RuleBlock;

export interface ParsedDoc {
  title?: string;
  /** Lower-cased YAML front matter keys, when the document has any. */
  meta?: Record<string, string>;
  blocks: Block[];
}

/** Where a term card was harvested from. */
export type TermSource = 'card' | 'bold' | 'colon' | 'table' | 'qa' | 'section';

export interface TermCard {
  id: string;
  term: string;
  definition: string;
  /** Labeled steps of an authored answer, in reading order. */
  answerParts?: Array<{ label: string; text: string }>;
  section: string;
  source: TermSource;
  /** Built-in state diagram id, when the card has a picture. */
  figure?: string;
  /** Embedded/imported figure from markdown; data URLs stay in the saved set. */
  images?: Array<{ src: string; alt: string }>;
}

export interface StudyMaterial {
  doc: ParsedDoc;
  terms: TermCard[];
}

export interface StudySet {
  id: string;
  title: string;
  markdown: string;
  createdAt: number;
  updatedAt: number;
}

/** 0 = not seen, 1 = missed last time, 2 = right last time, 3 = right more than once in a row. */
export type Box = 0 | 1 | 2 | 3;

export interface CardProgress {
  box: Box;
  seen: number;
  correct: number;
  wrong: number;
  starred: boolean;
  last: number;
}

export interface SetProgress {
  cards: Record<string, CardProgress>;
  bestMatchMs?: number;
  /** Logical timestamp for progress-level fields such as `bestMatchMs`. */
  updatedAt?: number;
}

export type Theme = 'auto' | 'light' | 'dark';

export interface AppData {
  version: 1;
  sets: StudySet[];
  progress: Record<string, SetProgress>;
  /** Deleted set ids → deletion time, so deletions propagate through sync. */
  tombstones: Record<string, number>;
  theme: Theme;
}

export type SyncState = 'off' | 'connecting' | 'syncing' | 'synced' | 'error';

export interface SyncStatus {
  state: SyncState;
  email?: string;
  error?: string;
  /** Set when the error is fixable by signing in with a different Google account. */
  wrongAccount?: boolean;
}

/** Ways to study a deck. */
export const MODES = ['cards', 'quiz', 'type', 'match', 'list'] as const;
export type Mode = (typeof MODES)[number];

export function emptyCardProgress(): CardProgress {
  return { box: 0, seen: 0, correct: 0, wrong: 0, starred: false, last: 0 };
}

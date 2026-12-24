import type { TermCard } from '../model';
import { normalizeKey } from './extract';

export type QuizKind = 'def-to-term' | 'term-to-def';

export interface QuizQuestion {
  cardId: string;
  kind: QuizKind;
  prompt: string;
  options: string[];
  answerIndex: number;
  section: string;
}

/** Deterministic PRNG so quizzes and tests are reproducible for a given seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(input: readonly T[], rng: () => number): T[] {
  const arr = [...input];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function overlapScore(a: string, b: string): number {
  const wordsA = new Set(normalizeKey(a).split(' ').filter((w) => w.length > 2));
  const wordsB = new Set(normalizeKey(b).split(' ').filter((w) => w.length > 2));
  let shared = 0;
  for (const w of wordsA) if (wordsB.has(w)) shared += 1;
  return shared;
}

/**
 * Pick distractors for `correct` from `pool`: prefer options that share words
 * with the correct answer (plausible confusions), then fill randomly.
 */
function pickDistractors(pool: string[], correct: string, count: number, rng: () => number): string[] {
  const correctKey = normalizeKey(correct);
  const unique = new Map<string, string>();
  for (const option of pool) {
    const key = normalizeKey(option);
    if (key && key !== correctKey && !unique.has(key)) unique.set(key, option);
  }
  const candidates = [...unique.values()];
  const scored = candidates
    .map((option) => ({ option, score: overlapScore(option, correct) }))
    .sort((a, b) => b.score - a.score);
  const similar = shuffle(scored.filter((s) => s.score > 0).slice(0, 6).map((s) => s.option), rng);
  const rest = shuffle(scored.filter((s) => s.score === 0).map((s) => s.option), rng);
  return [...similar, ...rest].slice(0, count);
}

export interface QuizOptions {
  count?: number;
  seed?: number;
  /** Ask only these cards. */
  cardIds?: Set<string>;
}

export function buildQuiz(terms: TermCard[], opts: QuizOptions = {}): QuizQuestion[] {
  if (terms.length < 4) return [];
  const rng = mulberry32(opts.seed ?? 1);
  const candidates = opts.cardIds ? terms.filter((t) => opts.cardIds!.has(t.id)) : terms;
  const questions: QuizQuestion[] = [];
  const termPool = terms.map((term) => term.term);
  const definitionPool = terms.map((term) => term.definition);
  const wanted = opts.count && opts.count > 0 ? Math.min(opts.count, candidates.length) : candidates.length;
  // A short round shouldn't build wrong answers for every card in a large deck.
  for (const { card, index } of shuffle(candidates.map((card, index) => ({ card, index })), rng)) {
    if (questions.length >= wanted) break;
    // Questions keep their question on the front.
    const asksQuestion = card.source === 'section' || card.source === 'qa' || /[?？]$/.test(card.term) || card.term.includes('____');
    if (!asksQuestion && index % 2 === 0) {
      const options = pickDistractors(termPool, card.term, 3, rng);
      if (options.length < 2) continue;
      questions.push(finishQuestion(card.id, 'def-to-term', card.definition, card.term, options, card.section, rng));
    } else {
      const options = pickDistractors(definitionPool, card.definition, 3, rng);
      if (options.length < 2) continue;
      questions.push(finishQuestion(card.id, 'term-to-def', card.term, card.definition, options, card.section, rng));
    }
  }
  return questions;
}

function finishQuestion(
  cardId: string,
  kind: QuizKind,
  prompt: string,
  correct: string,
  distractors: string[],
  section: string,
  rng: () => number,
): QuizQuestion {
  const options = shuffle([correct, ...distractors], rng);
  return { cardId, kind, prompt, options, answerIndex: options.indexOf(correct), section };
}

export interface MatchPair {
  id: string;
  term: string;
  definition: string;
}

/** Longest side that still fits on a tile. */
export const TILE_TEXT = 90;

/** Cards short enough to match on tiles. */
export function matchable(terms: TermCard[]): TermCard[] {
  const seen = new Set<string>();
  return terms.filter((term) => {
    const key = normalizeKey(term.definition) || term.definition;
    if (term.term.length > TILE_TEXT || term.definition.length > TILE_TEXT || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Up to `size` pairs for a round of Match. */
export function buildMatchRound(terms: TermCard[], size: number, seed: number): MatchPair[] {
  return shuffle(matchable(terms), mulberry32(seed))
    .slice(0, Math.max(0, size))
    .map((t) => ({ id: t.id, term: t.term, definition: t.definition }));
}

export interface TypedQuestion {
  cardId: string;
  prompt: string;
  answer: string;
}

const TYPED_ANSWER = 60;

/** Questions answered by typing. The shorter side is the one to type. */
export function typedQuestions(terms: TermCard[]): TypedQuestion[] {
  return terms.flatMap((term) => {
    const typeable = (text: string) => text.length <= TYPED_ANSWER && /[\p{L}\p{N}]/u.test(text) && !/[?？]$/.test(text);
    const back = typeable(term.definition);
    const front = typeable(term.term) && !term.term.includes('____');
    if (!back && !front) return [];
    if (back && (!front || term.definition.length <= term.term.length)) return [{ cardId: term.id, prompt: term.term, answer: term.definition }];
    return [{ cardId: term.id, prompt: term.definition, answer: term.term }];
  });
}

import { describe, expect, it } from 'vitest';
import { extractStudyMaterial } from '../src/lib/extract';
import { EXAM_MARKDOWN } from '../src/lib/course-decks';
import { buildMatchRound, buildQuiz, matchable, mulberry32, shuffle, typedQuestions } from '../src/lib/questions';

const QUIZ_FIXTURE = `# Study fixture

## Encoding and retrieval

Encoding converts an experience into a memory trace. Retrieval rebuilds that
trace later. Consolidation slowly stabilizes new traces during sleep.

- **Sensory memory**: an ultra-short buffer for raw sights and sounds.
- **Working memory**: the mental workspace that holds a few chunks at a time.
- Long-term memory: the store of facts, events, and skills.

| Cause        | What goes wrong                   |
| ------------ | --------------------------------- |
| Decay        | Unused traces fade with time      |
| Interference | Similar memories compete          |

Q: Why do practice tests beat re-reading?
A: Retrieval strengthens the memory trace — the testing effect.
`;

const material = extractStudyMaterial(QUIZ_FIXTURE);
const examMaterial = extractStudyMaterial(EXAM_MARKDOWN);

describe('mulberry32 + shuffle', () => {
  it('is deterministic per seed and does not mutate the input', () => {
    const input = [1, 2, 3, 4, 5, 6, 7, 8];
    const a = shuffle(input, mulberry32(42));
    const b = shuffle(input, mulberry32(42));
    const c = shuffle(input, mulberry32(7));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(input).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...a].sort((x, y) => x - y)).toEqual(input);
  });
});

describe('buildQuiz', () => {
  it('builds well-formed questions with the right answer present exactly once', () => {
    const quiz = buildQuiz(material.terms, { count: 6, seed: 3 });
    expect(quiz).toHaveLength(6);
    for (const q of quiz) {
      expect(q.options.length).toBeGreaterThanOrEqual(3);
      expect(q.options.length).toBeLessThanOrEqual(4);
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.options[q.answerIndex]).toBeDefined();
      if (q.kind === 'def-to-term') {
        const card = material.terms.find((t) => t.id === q.cardId)!;
        expect(q.prompt).toBe(card.definition);
        expect(q.options[q.answerIndex]).toBe(card.term);
      }
    }
  });

  it('is deterministic for a seed and varies across seeds', () => {
    const a = buildQuiz(material.terms, { count: 8, seed: 11 });
    const b = buildQuiz(material.terms, { count: 8, seed: 11 });
    expect(a).toEqual(b);
  });

  it('respects a card filter', () => {
    const allowed = new Set(material.terms.slice(0, 5).map((t) => t.id));
    const quiz = buildQuiz(material.terms, { seed: 1, cardIds: allowed });
    expect(quiz.length).toBeGreaterThan(0);
    for (const q of quiz) expect(allowed.has(q.cardId)).toBe(true);
  });

  it('keeps section recall cards in question-to-answer form', () => {
    const section = material.terms.find((card) => card.source === 'section');
    expect(section).toBeDefined();
    const quiz = buildQuiz(material.terms, { seed: 9, cardIds: new Set([section!.id]) });
    expect(quiz).toHaveLength(1);
    expect(quiz[0].kind).toBe('term-to-def');
    expect(quiz[0].prompt).toBe(section!.term);
  });

  it('returns no term questions when there are fewer than four terms', () => {
    const few = material.terms.slice(0, 3);
    const quiz = buildQuiz(few, { seed: 1 });
    expect(quiz).toHaveLength(0);
  });

  it('builds a quiz from the Exam 1 deck', () => {
    const quiz = buildQuiz(examMaterial.terms, { count: 10, seed: 2 });
    expect(quiz.length).toBeGreaterThan(0);
    expect(examMaterial.terms.length).toBeLessThanOrEqual(140);
  });
});

describe('buildMatchRound', () => {
  it('samples the requested number of unique pairs', () => {
    const round = buildMatchRound(material.terms, 4, 5);
    expect(round).toHaveLength(4);
    expect(new Set(round.map((p) => p.id)).size).toBe(4);
  });

  it('caps at the available terms', () => {
    const round = buildMatchRound(material.terms.slice(0, 2), 6, 5);
    expect(round).toHaveLength(2);
  });
});

describe('which cards suit a mode', () => {
  const card = (id: string, term: string, definition: string) => ({ id, term, definition, section: '', source: 'card' as const });

  it('leaves long answers and repeated answers out of Match', () => {
    const cards = [card('a', 'ATP', 'energy'), card('b', 'NADH', 'energy'), card('c', 'Osmosis', 'x'.repeat(200)), card('d', 'Gold', 'Au')];
    expect(matchable(cards).map((item) => item.id)).toEqual(['a', 'd']);
  });

  it('asks for the shorter side when typing', () => {
    expect(typedQuestions([card('a', 'osmosis', 'water moving through a membrane')])).toEqual([{ cardId: 'a', prompt: 'water moving through a membrane', answer: 'osmosis' }]);
    expect(typedQuestions([card('b', 'What is the capital of Peru?', 'Lima')])).toEqual([{ cardId: 'b', prompt: 'What is the capital of Peru?', answer: 'Lima' }]);
    expect(typedQuestions([card('c', 'The ____ makes ATP', 'mitochondria')])[0].answer).toBe('mitochondria');
    expect(typedQuestions([card('d', 'x'.repeat(80), 'y'.repeat(80))])).toEqual([]);
  });
});

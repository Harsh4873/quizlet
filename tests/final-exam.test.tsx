import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CardsHome } from '../src/components/CardsHome';
import { Library } from '../src/components/Library';
import { extractStudyMaterial } from '../src/lib/extract';
import { ensureQuizletLibrary } from '../src/lib/quizlet-library';
import { FINAL_MARKDOWN, FINAL_SET_ID, FINAL_SET_TITLE } from '../src/lib/sample';
import { defaultData } from '../src/lib/store';

const questions = [...FINAL_MARKDOWN.matchAll(/^Q: (.+)$/gm)].map((match) => match[1]);
const answers = [...FINAL_MARKDOWN.matchAll(/^A: (.+)$/gm)].map((match) =>
  match[1].replace(/\*\*(.*?)\*\*/g, '$1').replace(/\[\[fig:[a-z0-9-]+\]\]/g, ' ').replace(/\s+/g, ' ').trim());

const parts: Record<string, string> = {
  '2': 'abc',
  '5': 'abcde',
  '6': 'abcdefghijkl',
  '7': 'abcde',
  '12': 'abc',
  '13': 'abcd',
  '16': 'abcde',
  '17': 'abcdef',
  '18': 'abcdefghijklmnop',
  '19': 'abcd',
  '20': 'ab',
  '22': 'abcdef',
};

describe('Final exam', () => {
  it('turns every sheet part from questions 1-22 into one full card', () => {
    const { terms } = extractStudyMaterial(FINAL_MARKDOWN);
    expect(questions.length).toBe(answers.length);
    expect(terms).toHaveLength(questions.length);
    expect(new Set(questions).size).toBe(questions.length);
    terms.forEach((term, index) => {
      expect(term.source).toBe('qa');
      expect(term.term).toBe(questions[index]);
      expect(term.definition).toBe(answers[index]);
      expect(term.definition.endsWith('…')).toBe(false);
      if (term.answerParts) {
        expect(term.answerParts.map((part) => `${part.label} ${part.text}`).join(' ')).toBe(answers[index]);
      }
    });
    for (const [number, letters] of Object.entries(parts)) {
      for (const letter of letters) {
        expect(questions.some((question) => question.startsWith(`${number}(${letter}).`)), `${number}(${letter})`).toBe(true);
      }
    }
    for (const number of ['1', '4', '8', '9', '10', '11', '14', '15', '21']) {
      expect(questions.some((question) => question.startsWith(`${number}.`) || question.startsWith(`${number} `)), number).toBe(true);
    }
    expect(questions.filter((question) => question.startsWith('3 '))).toHaveLength(2);
    expect(questions.some((question) => /^2[34]\b/.test(question))).toBe(false);
    expect(FINAL_MARKDOWN).not.toMatch(/Turing-recognizable, decidable, running time/);
    expect(FINAL_MARKDOWN.replaceAll('**', '').includes('*')).toBe(false);
    const draw = terms.find((term) => term.term.startsWith('14.'));
    expect(draw?.definition).toContain('Branch i = j.');
    expect(draw?.definition).toContain('Branch j = k.');
  });

  it('lists Final exam with the other CSCE 627 decks', () => {
    const data = ensureQuizletLibrary(defaultData(), 100);
    expect(data.sets.some((set) => set.id === FINAL_SET_ID && set.title === FINAL_SET_TITLE)).toBe(true);
    const materialFor = (set: { markdown: string }) => extractStudyMaterial(set.markdown);
    const sets = data.sets.map((set) => ({ set, material: materialFor(set) }));
    const cards = renderToStaticMarkup(createElement(CardsHome, { sets, onStudy: () => {} }));
    expect(cards).toContain(FINAL_SET_TITLE);
    expect(cards).toContain('CSCE 627');
    const library = renderToStaticMarkup(createElement(Library, {
      data, materialFor, onImport: () => {}, onOpen: () => {}, onDelete: () => {},
      onExport: () => {}, allowOwnerSets: true, canImport: true,
    }));
    expect(library).toContain('Open Final exam');
    expect(library).toMatch(/<input[^>]*name="import-target"[^>]*\/>Final exam<\/label>/);
    expect(library).not.toContain('Remove Final exam');
  });
});

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Home } from '../src/components/Home';
import { extractStudyMaterial } from '../src/lib/extract';
import { markExamImport } from '../src/lib/library-rules';
import { ensureQuizletLibrary } from '../src/lib/quizlet-library';
import { EXAM_2_SET_ID, EXAM_3_MARKDOWN, EXAM_3_SET_ID, EXAM_3_SET_TITLE } from '../src/lib/course-decks';
import { defaultData, upsertSet } from '../src/lib/store';

describe('Exam 3', () => {
  it('adds the bundled deck to an existing library and preserves either exam when customized', () => {
    const imported = { id: EXAM_2_SET_ID, title: 'My notes', markdown: markExamImport('Q: Keep?\nA: Keep this.'), createdAt: 1, updatedAt: 2 };
    const updated = ensureQuizletLibrary(upsertSet(defaultData(), imported), 100);
    expect(updated.sets.find(set => set.id === EXAM_2_SET_ID)).toEqual(imported);
    expect(updated.sets.find(set => set.id === EXAM_3_SET_ID)).toMatchObject({ title: EXAM_3_SET_TITLE, markdown: EXAM_3_MARKDOWN });
    const custom = { ...imported, id: EXAM_3_SET_ID, updatedAt: 200 };
    const reloaded = ensureQuizletLibrary(upsertSet(updated, custom), 201);
    expect(reloaded.sets.find(set => set.id === EXAM_3_SET_ID)).toEqual(custom);
  });

  it('delivers every authored flashcard with its full answer', () => {
    const fronts = [...EXAM_3_MARKDOWN.matchAll(/^Q: (.+)$/gm)].map(match => match[1]);
    const backs = [...EXAM_3_MARKDOWN.matchAll(/^A: (.+)$/gm)].map(match =>
      match[1].replace(/\*\*(.*?)\*\*/g, '$1').replace(/\[\[fig:[a-z0-9-]+\]\]/g, ' ').replace(/\s+/g, ' ').trim());
    const { terms } = extractStudyMaterial(EXAM_3_MARKDOWN);
    expect(new Set(fronts).size).toBe(28);
    expect(terms.filter(term => term.answerParts)).toHaveLength(7);
    expect(terms.filter(term => term.figure)).toHaveLength(3);
    expect(terms.map(term => term.definition)).toEqual(backs);
    expect(terms).toHaveLength(fronts.length);
    for (const [index, term] of terms.entries()) {
      expect(term.source).toBe('qa');
      expect([fronts[index], `${fronts[index]}?`]).toContain(term.term);
      if (term.answerParts) {
        expect(term.answerParts.map(part => `${part.label} ${part.text}`).join(' ')).toBe(backs[index]);
      }
    }
  });

  it('lists Exam 3 on the home page under the course name', () => {
    const data = ensureQuizletLibrary(defaultData(), 100);
    const html = renderToStaticMarkup(createElement(Home, {
      data, decks: data.sets, cardsOf: (set) => extractStudyMaterial(set.markdown).terms, onOpen() {}, onNew() {}, onEdit() {}, onShare() {}, onDownload() {}, onRemove() {}, onBackup() {}, onRestore() {},
    }));
    expect(html).toContain('>Exam 3<');
    expect(html).toContain('CSCE 627, ');
  });
});

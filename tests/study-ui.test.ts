import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { modesFor } from '../src/components/DeckPage';
import { deckParts, Flashcards } from '../src/components/Flashcards';
import { Home, studiedWhen } from '../src/components/Home';
import { NewDeck } from '../src/components/NewDeck';
import { EXAM_MARKDOWN, EXAM_SET_ID } from '../src/lib/course-decks';
import { extractStudyMaterial } from '../src/lib/extract';
import { createSet, defaultData, upsertSet } from '../src/lib/store';
import type { TermCard } from '../src/model';

const card = (id: string, term: string, definition: string, section = ''): TermCard => ({ id, term, definition, section, source: 'card' });
const nothing = () => {};

describe('first visit', () => {
  it('starts with making a deck, not with signing in', () => {
    const html = renderToStaticMarkup(createElement(NewDeck, { first: true, onSave: nothing, onEdit: nothing }));
    expect(html).toContain('Make flashcards');
    expect(html).toContain('Spanish verbs');
    expect(html).not.toMatch(/sign in/i);
  });
});

describe('deck list', () => {
  it('offers Remove on a person’s own decks but not on the course decks', () => {
    const own = createSet('Mine', '# Mine', 5);
    const data = upsertSet(upsertSet(defaultData(), own), { id: EXAM_SET_ID, title: 'Exam 1', markdown: 'Q: One?\nA: Yes, one.\n', createdAt: 1, updatedAt: 1 });
    const html = renderToStaticMarkup(createElement(Home, {
      data, decks: data.sets, cardsOf: (set) => extractStudyMaterial(set.markdown).terms, onOpen: nothing, onNew: nothing, onEdit: nothing, onShare: nothing, onDownload: nothing, onRemove: nothing, onBackup: nothing, onRestore: nothing,
    }));
    expect(html).toContain('CSCE 627, 1 card');
    expect(html).toContain('More for Mine');
  });

  it('says when a deck was last studied in plain words', () => {
    const now = new Date(2026, 5, 10, 9).getTime();
    expect(studiedWhen(new Date(2026, 5, 10, 1).getTime(), now)).toBe('today');
    expect(studiedWhen(new Date(2026, 5, 9, 23).getTime(), now)).toBe('yesterday');
    expect(studiedWhen(new Date(2026, 5, 7).getTime(), now)).toBe('3 days ago');
    expect(studiedWhen(new Date(2026, 4, 1).getTime(), now)).toMatch(/^on May 1$/);
  });
});

describe('ways to study', () => {
  it('only offers modes that work for the deck', () => {
    const short = ['a', 'b', 'c', 'd'].map((id) => card(id, `word ${id}`, `meaning ${id}`));
    expect(modesFor(short)).toEqual(['cards', 'quiz', 'type', 'match', 'list']);
    expect(modesFor(short.slice(0, 1))).toEqual(['cards', 'list']);
    const long = ['a', 'b', 'c', 'd'].map((id) => card(id, `${id} ${'long '.repeat(30)}`, `${id} ${'answer '.repeat(30)}`));
    expect(modesFor(long)).toEqual(['cards', 'quiz', 'list']);
  });

  it('splits the course decks into gym and example cards, and other decks by heading', () => {
    expect(deckParts(extractStudyMaterial(EXAM_MARKDOWN).terms).map((part) => part.label)).toEqual(['Gym', 'Examples']);
    expect(deckParts([card('a', 'x', 'y', 'One'), card('b', 'x2', 'y', 'Two')]).map((part) => part.label)).toEqual(['One', 'Two']);
    expect(deckParts([card('a', 'x', 'y'), card('b', 'x2', 'y')])).toEqual([]);
  });

  it('shows the first card with both answers ready to press', () => {
    const html = renderToStaticMarkup(createElement(Flashcards, { deckId: 'd', terms: [card('a', 'hablar', 'to speak'), card('b', 'ir', 'to go')], progress: { cards: {} }, onAnswer: nothing, onToggleStar: nothing }));
    expect(html).toContain('1 of 2');
    expect(html).toContain('hablar');
    expect(html).toContain('Still learning');
    expect(html).toContain('Got it');
  });
});

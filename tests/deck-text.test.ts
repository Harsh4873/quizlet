import { describe, expect, it } from 'vitest';
import { cardsFromNotes, deckCsv, deckMarkdown, isCardDeck, readCardText, readDeckCards } from '../src/lib/deck-text';
import { extractStudyMaterial } from '../src/lib/extract';
import { wordText } from '../src/lib/import-file';
import { SAMPLE_DECKS } from '../src/lib/samples';
import { packDeck, unpackDeck } from '../src/lib/share';

const pairs = (text: string, options?: { csv?: boolean }) => readCardText(text, options).cards.map(({ front, back }) => [front, back]);

describe('pasted lists', () => {
  it('reads one card per line with a colon, dash, equals sign or tab', () => {
    expect(pairs('hola: hello\nadiós: goodbye')).toEqual([['hola', 'hello'], ['adiós', 'goodbye']]);
    expect(pairs('hola - hello\nadiós – goodbye')).toEqual([['hola', 'hello'], ['adiós', 'goodbye']]);
    expect(pairs('hola = hello\nadiós = goodbye')).toEqual([['hola', 'hello'], ['adiós', 'goodbye']]);
    expect(pairs('hola\thello\nadiós\tgoodbye')).toEqual([['hola', 'hello'], ['adiós', 'goodbye']]);
    expect(pairs('hola:hello\nadiós:goodbye')).toEqual([['hola', 'hello'], ['adiós', 'goodbye']]);
  });

  it('keeps short answers, numbers and symbols that notes would skip', () => {
    expect(pairs('Gold: Au\n7 x 8: 56\n1776: Declaration of Independence')).toEqual([['Gold', 'Au'], ['7 x 8', '56'], ['1776', 'Declaration of Independence']]);
  });

  it('splits on the separator most lines share, so a dash in an answer stays put', () => {
    expect(pairs('ratio: 3 - 1\nspan: 10 - 20\nmean: average')).toEqual([['ratio', '3 - 1'], ['span', '10 - 20'], ['mean', 'average']]);
  });

  it('drops bullets and numbers, uses a lone first line as the name, and reports lines with one side', () => {
    const read = readCardText('Unit 3\n1. mitosis: division\n2) meiosis: two divisions\n• allele: a version of a gene\nloose line');
    expect(read.title).toBe('Unit 3');
    expect(read.cards.map((card) => card.front)).toEqual(['mitosis', 'meiosis', 'allele']);
    expect(read.skipped).toEqual(['loose line']);
  });

  it('reads question and answer lines, two-line blocks and comma pairs', () => {
    expect(pairs('Q: What powers it?\nA: A gradient\nacross the membrane\nQ: Who?\nA: Me')).toEqual([['What powers it?', 'A gradient\nacross the membrane'], ['Who?', 'Me']]);
    expect(pairs('Lima\nPeru\n\nOslo\nNorway')).toEqual([['Lima', 'Peru'], ['Oslo', 'Norway']]);
    expect(pairs('Lima, Peru\nOslo, Norway')).toEqual([['Lima', 'Peru'], ['Oslo', 'Norway']]);
  });

  it('has nothing to say about empty text or lines with one side', () => {
    expect(readCardText('  \n ')).toEqual({ cards: [], skipped: [] });
    expect(readCardText('just a sentence').cards).toEqual([]);
  });

  it('reads spreadsheets with a header row, quoted cells and extra columns', () => {
    const csv = 'Term,Definition,Note\n"cell, plant","has a wall\nand chloroplasts",\nroot,takes up water,underground\n';
    expect(pairs(csv, { csv: true })).toEqual([['cell, plant', 'has a wall\nand chloroplasts'], ['root', 'takes up water, underground']]);
    expect(pairs('Kidney\nTerm\tDefinition\nnephron\tfilters blood\nureter\tcarries urine')).toEqual([['nephron', 'filters blood'], ['ureter', 'carries urine']]);
  });

  it('reads headed notes, and uses a heading as the front when a section has no terms of its own', () => {
    const read = cardsFromNotes('# Bio\n\n## Cells\n\n- **ATP**: energy for the cell\n\n## Osmosis\n\nWater moves through a membrane toward the side with more dissolved material in it.\n');
    expect(read.title).toBe('Bio');
    expect(read.cards.map((card) => [card.front, card.section])).toEqual([['ATP', 'Cells'], ['Osmosis', 'Osmosis']]);
  });
});

describe('saved decks', () => {
  it('brings every card back exactly, with sections, pictures and awkward characters', () => {
    const cards = [
      { front: 'a*b', back: 'line one\nline two \\n not a break', section: 'Math' },
      { front: 'x', back: '**bold**: yes', section: 'Math', images: [{ alt: 'plot', src: 'data:image/png;base64,AAAA' }] },
      { front: 'dup', back: 'one', section: 'Other' },
      { front: 'dup', back: 'two', section: 'Other' },
    ];
    const markdown = deckMarkdown('My deck', cards);
    expect(isCardDeck(markdown)).toBe(true);
    const read = readDeckCards(markdown);
    expect(read.map(({ term, definition, section, images }) => ({ front: term, back: definition, section, ...(images ? { images } : {}) }))).toEqual(cards);
    expect(new Set(read.map((card) => card.id)).size).toBe(4);
    expect(extractStudyMaterial(markdown).terms).toEqual(read);
  });

  it('keeps a card’s id when only its answer changes', () => {
    const id = (back: string) => readDeckCards(deckMarkdown('d', [{ front: 'hablar', back }]))[0].id;
    expect(id('to speak')).toBe(id('to talk'));
  });

  it('writes a spreadsheet other apps can read', () => {
    expect(deckCsv([{ term: 'a, b', definition: 'say "hi"' }])).toBe('Front,Back\r\n"a, b","say ""hi"""\r\n');
  });

  it('packs a deck into a link and back', async () => {
    const packed = await packDeck('Verbes', [{ term: 'être', definition: 'to be' }, { term: '食べる', definition: 'to eat' }]);
    expect(packed).toMatch(/^[\w-]+$/);
    expect(await unpackDeck(packed)).toEqual({ title: 'Verbes', cards: [{ front: 'être', back: 'to be' }, { front: '食べる', back: 'to eat' }] });
    await expect(unpackDeck('nonsense')).rejects.toThrow();
  });
});

describe('Word files', () => {
  it('turns table rows into tabbed lines and keeps other paragraphs', () => {
    const cell = (text: string) => `<w:tc><w:p><w:r><w:t>${text}</w:t></w:r></w:p></w:tc>`;
    const xml = `<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Kidney</w:t></w:r></w:p><w:tbl><w:tr>${cell('nephron')}${cell('filters blood')}</w:tr></w:tbl></w:body></w:document>`;
    expect(wordText(xml)).toBe('Kidney\nnephron\tfilters blood');
  });
});

describe('sample decks', () => {
  it('have two filled sides on every card and no repeats', () => {
    for (const deck of SAMPLE_DECKS) {
      expect(deck.cards.every((card) => card.front && card.back)).toBe(true);
      expect(new Set(deck.cards.map((card) => card.front)).size).toBe(deck.cards.length);
    }
  });
});

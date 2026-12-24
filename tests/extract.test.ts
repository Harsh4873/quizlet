import { describe, expect, it } from 'vitest';
import { extractStudyMaterial, hashId, normalizeKey } from '../src/lib/extract';
import { EXAM_MARKDOWN } from '../src/lib/course-decks';

describe('term extraction', () => {
  it('harvests bold-term bullets with ":" and "—" separators', () => {
    const md = '## Cells\n\n- **Mitochondria**: the powerhouse of the cell\n- **Ribosome** — builds proteins from RNA instructions\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms.slice(0, 2).map((t) => t.term)).toEqual(['Mitochondria', 'Ribosome']);
    expect(terms[0].definition).toBe('the powerhouse of the cell');
    expect(terms[1].definition).toBe('builds proteins from RNA instructions');
    expect(terms[0].section).toBe('Cells');
    expect(terms[0].source).toBe('bold');
  });

  it('supports the "**Term:** definition" style with the colon inside the bold', () => {
    const { terms } = extractStudyMaterial('- **Osmosis:** diffusion of water across a membrane\n');
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('Osmosis');
    expect(terms[0].definition).toBe('diffusion of water across a membrane');
  });

  it('harvests plain "Term: definition" bullets but rejects URLs and long sentences as terms', () => {
    const md = [
      '- Photosynthesis: turning light into chemical energy',
      '- https://example.com: not a term',
      '- This whole sentence is far too long to be a reasonable flashcard term honestly: definition',
      '',
    ].join('\n');
    const { terms } = extractStudyMaterial(md);
    expect(terms.map((t) => t.term)).toEqual(['Photosynthesis']);
  });

  it('harvests two-column tables and labels extra columns with their headers', () => {
    const md = [
      '| Term | Meaning | Year |',
      '| --- | --- | --- |',
      '| Forgetting curve | Memory decays over time | 1885 |',
      '',
    ].join('\n');
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('Forgetting curve');
    expect(terms[0].definition).toBe('Meaning: Memory decays over time; Year: 1885');
    expect(terms[0].source).toBe('table');
  });

  it('harvests Q:/A: pairs as question cards', () => {
    const md = 'Q: What enzyme unzips DNA?\n\nA: Helicase separates the two strands.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('What enzyme unzips DNA?');
    expect(terms[0].definition).toBe('Helicase separates the two strands.');
    expect(terms[0].source).toBe('qa');
  });

  it('keeps a bracket tag at the start of a Q prompt', () => {
    const md = 'Q: [MCMC] Define MCMC in one sentence?\nA: A sampler that walks a Markov chain toward the target posterior.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('[MCMC] Define MCMC in one sentence?');
    expect(terms[0].source).toBe('qa');
  });

  it('keeps a Q prompt that ends in a period instead of adding a question mark', () => {
    const md = 'Q: State the three pumping rules.\nA: |xy| is at most p, y is not empty, and every pumped string stays in.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('State the three pumping rules.');
  });

  it('harvests Q/A written on adjacent lines that merge into one paragraph', () => {
    const md = 'Q: Why do practice tests beat re-reading?\nA: Retrieval strengthens the trace.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('Why do practice tests beat re-reading?');
    expect(terms[0].definition).toBe('Retrieval strengthens the trace.');
  });

  it('keeps a parenthetical after ? when Q and A merge into one paragraph', () => {
    const md = 'Q: [MCMC] What is MCMC? (ASR: Montclair)\nA: A sampler that walks a Markov chain toward the target posterior.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].term).toBe('[MCMC] What is MCMC? (ASR: Montclair)');
    expect(terms[0].definition).toBe('A sampler that walks a Markov chain toward the target posterior.');
    expect(terms[0].source).toBe('qa');
  });

  it('dedupes repeated terms, keeping the longest definition', () => {
    const md = '- **ATP**: energy\n- **ATP**: the energy currency of the cell\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].definition).toBe('the energy currency of the cell');
  });

  it('keeps embedded images on Q/A cards without putting base64 in the answer text', () => {
    const md = 'Q: What does Figure 1 show?\nA: The membrane. ![Membrane](data:image/png;base64,AAAA)\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(1);
    expect(terms[0].definition).toBe('The membrane. Membrane');
    expect(terms[0].images).toEqual([{ src: 'data:image/png;base64,AAAA', alt: 'Membrane' }]);
  });

  it('keeps distinct answers to the same authored question', () => {
    const md = 'Q: What does the pump move?\nA: Protons across the membrane.\n\nQ: What does the pump move?\nA: Electrons to the next complex.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(2);
    expect(new Set(terms.map((card) => card.id)).size).toBe(2);
  });

  it('exposes more than 140 imported Q/A cards to study modes', () => {
    const md = Array.from({ length: 160 }, (_, i) => `Q: What is concept ${i + 1}?\nA: Definition for concept ${i + 1}.`)
      .join('\n\n');
    expect(extractStudyMaterial(md).terms).toHaveLength(160);
  });

  it('does not ask a key-idea question about a heading that only groups Q/A cards', () => {
    const md = '## Rules\n\nQ: When does an NFA accept?\nA: When at least one path ends in an accept state.\n\nQ: When does it reject?\nA: Only when every path fails.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toHaveLength(2);
    expect(terms.every((term) => term.source === 'qa' && term.section === 'Rules')).toBe(true);
  });

  it('builds a coherent section question from prose-heavy notes', () => {
    const md = '## Why the cohorts are compared\n\nThe two cohorts are compared directly so the statistic isolates the diabetes-associated difference rather than general selection.\n';
    const { terms } = extractStudyMaterial(md);
    expect(terms).toContainEqual(expect.objectContaining({
      term: 'Why are the cohorts compared?',
      definition: expect.stringContaining('compared directly'),
      source: 'section',
    }));
  });
});

describe('sample deck', () => {
  it('extracts Q/A terms from the bundled Exam 1 deck', () => {
    const { terms } = extractStudyMaterial(EXAM_MARKDOWN);
    expect(terms.length).toBeGreaterThan(20);
    expect(terms.length).toBeLessThanOrEqual(140);
    expect(terms.some((t) => t.source === 'qa')).toBe(true);
    const drawn = terms.find((t) => t.figure === 'product');
    expect(drawn?.definition.includes('[[fig:')).toBe(false);
    expect(terms.filter((t) => t.figure).length).toBeGreaterThan(8);
  });
});

describe('ids and keys', () => {
  it('hashId is stable and normalizeKey folds case, accents, punctuation', () => {
    expect(hashId('abc')).toBe(hashId('abc'));
    expect(normalizeKey('  Émile — Zola!! ')).toBe('emile zola');
  });
});

describe('sections that should not become cards', () => {
  const md = [
    '# Paper',
    '',
    '## Methods',
    '',
    'We used a **chemostat** to hold the culture at a steady density for many hours.',
    '',
    '## Glossary',
    '',
    '- **OD**: optical density',
    '- **CFU**: colony forming unit',
    '',
    '## Acknowledgements',
    '',
    'We thank the Wilson lab for the strains and the reviewers for their comments on the manuscript.',
    '',
    '## References',
    '',
    '1. Klein A. Human triallelic sites: evidence for a new mechanism. Genetics. 2001.',
    '2. Ng B. Another growth study of interest. Journal of Testing. 2005.',
    '',
  ].join('\n');
  const material = extractStudyMaterial(md);

  it('still mines glossary entries, which are prime study material', () => {
    const terms = new Map(material.terms.map((t) => [t.term, t.definition]));
    expect(terms.get('OD')).toBe('optical density');
    expect(terms.get('CFU')).toBe('colony forming unit');
  });

  it('never turns reference entries into cards', () => {
    const text = material.terms.map((t) => `${t.term} ${t.definition}`).join(' ');
    expect(text).not.toContain('Human triallelic sites');
    expect(text).not.toContain('Journal of Testing');
  });

  it('skips acknowledgements and funding prose', () => {
    expect(material.terms.some((t) => t.section === 'Acknowledgements')).toBe(false);
  });

  it('asks no "key idea" question about a glossary or contents heading', () => {
    expect(material.terms.some((t) => /Glossary/i.test(t.term))).toBe(false);
    expect(material.terms.some((t) => /References/i.test(t.term))).toBe(false);
  });

  it('still studies the real sections', () => {
    expect(material.terms.some((t) => t.section === 'Methods')).toBe(true);
  });
});

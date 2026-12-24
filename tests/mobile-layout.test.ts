import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Rendered output is never used to verify this app, so guard the phone rules
 * that the flashcard page depends on at the CSS level, like the header test does.
 */
const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

function mediaBlock(query: string): string {
  const at = css.indexOf(`@media ${query}`);
  expect(at, `missing @media ${query}`).toBeGreaterThan(-1);
  const open = css.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`unterminated @media ${query}`);
}

function declarations(selector: string, source: string): string {
  return [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((match) =>
      match[1]
        .split(',')
        .map((part) => part.trim())
        .includes(selector),
    )
    .map((match) => match[2])
    .join(';');
}

const phone = mediaBlock('(max-width: 620px)');
const desktop = css.replace(phone, '');

describe('flashcards on a phone', () => {
  it('keeps text fields at 16px so iOS does not zoom the page', () => {
    expect(declarations('body', desktop)).toMatch(/font:\s*16px/);
    expect(declarations('.input', css)).not.toMatch(/font-size/);
  });

  it('sizes the card from the visible screen height, with room left for the buttons', () => {
    const rule = declarations('.flashcard', phone);
    expect(Number(rule.match(/height:\s*min\((\d+)dvh/)?.[1])).toBeLessThanOrEqual(56);
    expect(declarations('.flashcard.has-figure', phone)).toBe(rule);
  });

  it('gives buttons, tabs and choices a full thumb-sized target', () => {
    for (const selector of ['.btn', '.chip', '.tabs button', '.link-btn', '.input', '.more-items button']) {
      expect(Number(declarations(selector, desktop).match(/min-height:\s*(\d+)px/)?.[1]), selector).toBeGreaterThanOrEqual(44);
    }
    expect(declarations('.grade', phone)).toMatch(/flex:\s*1/);
  });

  it('pads the header below the status bar when installed to the home screen', () => {
    expect(declarations('.top', desktop)).toMatch(/padding-top:\s*env\(safe-area-inset-top/);
  });
});

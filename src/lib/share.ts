import type { TermCard } from '../model';
import type { DeckCard } from './deck-text';

/** Longer links get cut off by some chat and mail apps. */
export const MAX_LINK = 8_000;

const MAX_CARDS = 2_000;

async function pipe(data: Uint8Array, stream: { readable: ReadableStream; writable: WritableStream }): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array {
  return Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
}

/** The whole deck packed into the end of a link, so there is nothing to upload. Pictures are left out. */
export async function packDeck(title: string, cards: Pick<TermCard, 'term' | 'definition'>[]): Promise<string> {
  const json = JSON.stringify([title, cards.map((card) => [card.term, card.definition])]);
  return toBase64Url(await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw')));
}

export async function unpackDeck(packed: string): Promise<{ title: string; cards: DeckCard[] }> {
  const parsed: unknown = JSON.parse(new TextDecoder().decode(await pipe(fromBase64Url(packed), new DecompressionStream('deflate-raw'))));
  if (!Array.isArray(parsed) || typeof parsed[0] !== 'string' || !Array.isArray(parsed[1])) throw new Error('That link has no deck in it.');
  const cards = (parsed[1] as unknown[]).slice(0, MAX_CARDS).flatMap((row): DeckCard[] =>
    Array.isArray(row) && typeof row[0] === 'string' && typeof row[1] === 'string' && row[0].trim() && row[1].trim() ? [{ front: row[0], back: row[1] }] : []);
  if (cards.length === 0) throw new Error('That link has no deck in it.');
  return { title: parsed[0].slice(0, 200).trim() || 'Shared deck', cards };
}

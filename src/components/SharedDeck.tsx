import { useEffect, useState } from 'react';
import type { DeckCard } from '../lib/deck-text';
import { unpackDeck } from '../lib/share';
import { PreviewTable } from './NewDeck';

/** A deck that arrived in a link. It's saved only if the person wants it. */
export function SharedDeck({ packed, onAdd, onCancel }: { packed: string; onAdd: (title: string, cards: DeckCard[]) => void; onCancel: () => void }) {
  const [deck, setDeck] = useState<{ title: string; cards: DeckCard[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setDeck(null);
    setFailed(false);
    unpackDeck(packed).then((found) => live && setDeck(found), () => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [packed]);

  if (failed) {
    return (
      <section className="new-deck">
        <h1>This link doesn’t work</h1>
        <p className="lead">Part of it is missing. Ask for the link again, or for the deck as a file.</p>
        <button type="button" className="btn btn-primary" onClick={onCancel}>Go to your decks</button>
      </section>
    );
  }
  if (!deck) return <p role="status">Opening the deck…</p>;
  return (
    <section className="new-deck">
      <h1>{deck.title}</h1>
      <p className="lead">Someone shared this deck with you. It has {deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}.</p>
      <div className="panel">
        <div className="preview"><PreviewTable cards={deck.cards} /></div>
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => onAdd(deck.title, deck.cards)}>Add to my decks</button>
          <button type="button" className="btn btn-plain" onClick={onCancel}>No thanks</button>
        </div>
      </div>
    </section>
  );
}

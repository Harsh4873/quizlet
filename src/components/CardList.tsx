import { useState } from 'react';
import { Star } from 'lucide-react';
import type { SetProgress, TermCard } from '../model';
import { CardMedia } from './Figure';

interface CardListProps {
  terms: TermCard[];
  progress: SetProgress;
  onOpen: (index: number) => void;
  onToggleStar: (cardId: string) => void;
}

const STATUS = ['New', 'Still learning', 'Known', 'Known'] as const;

export function CardList({ terms, progress, onOpen, onToggleStar }: CardListProps) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const rows = terms
    .map((card, index) => ({ card, index }))
    .filter(({ card }) => !needle || `${card.term} ${card.definition}`.toLowerCase().includes(needle));
  return (
    <div className="card-list">
      <div className="row list-tools">
        <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a card" aria-label="Find a card" />
        <button type="button" className="btn" onClick={() => window.print()}>Print</button>
      </div>
      {rows.length === 0 && <p className="empty">No card has “{query.trim()}” in it.</p>}
      <ul>
        {rows.map(({ card, index }) => {
          const saved = progress.cards[card.id];
          return (
            <li key={card.id}>
              <button type="button" className="list-front" onClick={() => onOpen(index)} title="Study from this card">{card.term}</button>
              <div className="list-back">
                {card.definition}
                <CardMedia card={card} />
              </div>
              <span className={`list-status ${saved?.box === 1 ? 'bad' : (saved?.box ?? 0) >= 2 ? 'good' : ''}`}>{STATUS[saved?.box ?? 0]}</span>
              <button type="button" className={`icon-btn ${saved?.starred ? 'is-on' : ''}`} onClick={() => onToggleStar(card.id)} aria-pressed={saved?.starred === true} aria-label={`Star: ${card.term}`}>
                <Star size={16} aria-hidden fill={saved?.starred ? 'currentColor' : 'none'} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

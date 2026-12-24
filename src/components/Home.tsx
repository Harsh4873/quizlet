import { useMemo, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { AppData, StudySet, TermCard } from '../model';
import { COURSE, isExamSetId } from '../lib/course-ids';
import { knownCount, lastStudied } from '../lib/store';
import { MoreMenu } from './MoreMenu';

interface HomeProps {
  data: AppData;
  decks: StudySet[];
  cardsOf: (deck: StudySet) => TermCard[];
  onOpen: (deck: StudySet) => void;
  onNew: () => void;
  onEdit: (deck: StudySet) => void;
  onShare: (deck: StudySet) => void;
  onDownload: (deck: StudySet) => void;
  onRemove: (deck: StudySet) => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
}

/** "today", "yesterday", "3 days ago" or a date. */
export function studiedWhen(at: number, now = Date.now()): string {
  const day = (time: number) => {
    const date = new Date(time);
    return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
  };
  const days = day(now) - day(at);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return `on ${new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(at).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric' })}`;
}

export function Home({ data, decks, cardsOf, onOpen, onNew, onEdit, onShare, onDownload, onRemove, onBackup, onRestore }: HomeProps) {
  const [query, setQuery] = useState('');
  const picker = useRef<HTMLInputElement>(null);

  const rows = useMemo(
    () => decks
      .map((deck) => ({ deck, cards: cardsOf(deck), studied: lastStudied(data.progress[deck.id]) }))
      .sort((a, b) => b.studied - a.studied || a.deck.title.localeCompare(b.deck.title, undefined, { numeric: true })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [decks, data.progress],
  );
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? rows.filter(({ deck, cards }) => `${deck.title} ${cards.map((card) => `${card.term} ${card.definition}`).join(' ')}`.toLowerCase().includes(needle))
    : rows;

  return (
    <section className="home">
      <div className="home-head">
        <h1>Your decks</h1>
        <button type="button" className="btn btn-primary" onClick={onNew}>
          <Plus size={16} aria-hidden /> New deck
        </button>
      </div>
      {decks.length > 5 && (
        <input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search decks and cards" aria-label="Search decks and cards" />
      )}
      {visible.length === 0 && <p className="empty">No deck has “{query.trim()}” in it.</p>}
      <ul className="deck-list">
        {visible.map(({ deck, cards, studied }) => {
          const known = knownCount(data.progress[deck.id] ?? { cards: {} }, cards.map((card) => card.id));
          return (
            <li key={deck.id}>
              <button type="button" className="deck-open" onClick={() => onOpen(deck)}>
                <span className="deck-name">{deck.title}</span>
                <span className="deck-info">
                  {isExamSetId(deck.id) && `${COURSE}, `}
                  {cards.length} {cards.length === 1 ? 'card' : 'cards'}
                  {studied > 0 && `, ${known} known. Studied ${studiedWhen(studied)}.`}
                </span>
                {studied > 0 && <span className="known-bar" aria-hidden><span style={{ width: `${cards.length ? (known / cards.length) * 100 : 0}%` }} /></span>}
              </button>
              <MoreMenu
                label={`More for ${deck.title}`}
                items={[
                  { label: 'Edit', onSelect: () => onEdit(deck) },
                  { label: 'Copy link to share', onSelect: () => onShare(deck) },
                  { label: 'Download as .csv', onSelect: () => onDownload(deck) },
                  ...(isExamSetId(deck.id) ? [] : [{ label: 'Remove', danger: true, onSelect: () => onRemove(deck) }]),
                ]}
              />
            </li>
          );
        })}
      </ul>
      <div className="backup">
        <p>Your decks are saved in this browser. Clearing its data deletes them, so keep a backup of anything you need.</p>
        <button type="button" className="btn" onClick={onBackup}>Download backup</button>
        <button type="button" className="btn" onClick={() => picker.current?.click()}>Restore a backup</button>
        <input
          ref={picker}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Restore a backup"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onRestore(file);
            event.target.value = '';
          }}
        />
      </div>
    </section>
  );
}

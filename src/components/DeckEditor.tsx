import { useEffect, useRef, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DeckCard } from '../lib/deck-text';

interface Row extends DeckCard {
  key: number;
}

interface DeckEditorProps {
  title: string;
  cards: DeckCard[];
  heading: string;
  onSave: (title: string, cards: DeckCard[]) => void;
  onCancel: () => void;
}

let nextKey = 1;
const blank = (section?: string): Row => ({ key: nextKey++, front: '', back: '', section });

export function DeckEditor({ title, cards, heading, onSave, onCancel }: DeckEditorProps) {
  const [name, setName] = useState(title);
  const [rows, setRows] = useState<Row[]>(() => (cards.length > 0 ? cards.map((card) => ({ ...card, key: nextKey++ })) : [blank(), blank(), blank()]));
  const [problem, setProblem] = useState('');
  const focusKey = useRef<number | null>(null);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    if (focusKey.current === null) return;
    list.current?.querySelector<HTMLTextAreaElement>(`[data-row="${focusKey.current}"] textarea`)?.focus();
    focusKey.current = null;
  }, [rows]);

  const change = (key: number, side: 'front' | 'back', value: string) => {
    setRows((all) => all.map((row) => (row.key === key ? { ...row, [side]: value } : row)));
    setProblem('');
  };

  const add = () => {
    const row = blank(rows[rows.length - 1]?.section);
    focusKey.current = row.key;
    setRows((all) => [...all, row]);
  };

  const save = () => {
    const filled = rows.filter((row) => row.front.trim() || row.back.trim());
    const half = filled.find((row) => !row.front.trim() || !row.back.trim());
    if (half) {
      setProblem(`Card ${rows.indexOf(half) + 1} has only one side. Fill in the other side or remove the card.`);
      list.current?.querySelector(`[data-row="${half.key}"]`)?.scrollIntoView({ block: 'center' });
      return;
    }
    if (filled.length === 0) {
      setProblem('Add at least one card.');
      return;
    }
    onSave(name.trim() || 'New deck', filled.map(({ front, back, section, images }) => ({ front, back, section, images })));
  };

  return (
    <section className="deck-editor">
      <h1>{heading}</h1>
      <label className="field">
        <span>Deck name</span>
        <input className="input" value={name} onChange={(event) => setName(event.target.value)} placeholder="Biology, chapter 4" />
      </label>
      <ol className="edit-rows" ref={list}>
        {rows.map((row, index) => (
          <li key={row.key} data-row={row.key}>
            <span className="edit-number" aria-hidden>{index + 1}</span>
            <Side label="Front" card={index + 1} value={row.front} onChange={(value) => change(row.key, 'front', value)} />
            <Side
              label="Back"
              card={index + 1}
              value={row.back}
              onChange={(value) => change(row.key, 'back', value)}
              onTab={index === rows.length - 1 && Boolean(row.front.trim() && row.back.trim()) ? add : undefined}
            />
            <button type="button" className="icon-btn" onClick={() => setRows((all) => all.filter((other) => other.key !== row.key))} aria-label={`Remove card ${index + 1}`} title="Remove card">
              <Trash2 size={16} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn" onClick={add}>
        <Plus size={16} aria-hidden /> Add a card
      </button>
      <div className="save-bar">
        {problem && <p className="error" role="alert">{problem}</p>}
        <button type="button" className="btn btn-primary" onClick={save}>Save deck</button>
        <button type="button" className="btn btn-plain" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

function Side({ label, card, value, onChange, onTab }: { label: string; card: number; value: string; onChange: (value: string) => void; onTab?: () => void }) {
  return (
    <label className="edit-side">
      <span>{label}</span>
      {/* The hidden copy of the text gives the box its height. */}
      <span className="grow" data-text={`${value} `}>
        <textarea
          className="input"
          rows={1}
          value={value}
          aria-label={`Card ${card}, ${label.toLowerCase()}`}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Tab' || event.shiftKey || !onTab) return;
            event.preventDefault();
            onTab();
          }}
        />
      </span>
    </label>
  );
}

/** Decks read from notes are edited as text. */
export function TextEditor({ title, markdown, onSave, onCancel }: { title: string; markdown: string; onSave: (markdown: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(markdown);
  return (
    <section className="deck-editor">
      <h1>Edit {title}</h1>
      <p className="hint">Each card is a line starting with Q: and a line starting with A:.</p>
      <textarea className="input mono" rows={20} value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} aria-label="Deck text" />
      <div className="save-bar">
        <button type="button" className="btn btn-primary" disabled={!draft.trim()} onClick={() => onSave(draft)}>Save deck</button>
        <button type="button" className="btn btn-plain" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

import { useMemo, useRef, useState, type DragEvent } from 'react';
import { Upload } from 'lucide-react';
import { readCardText, type DeckCard } from '../lib/deck-text';
import { FILE_TYPES, readCardFile, type FileCards } from '../lib/import-file';
import { SAMPLE_DECKS } from '../lib/samples';

const PREVIEW_ROWS = 6;

interface NewDeckProps {
  /** Shown to someone with no decks yet, with sample decks to try. */
  first?: boolean;
  onSave: (title: string, cards: DeckCard[]) => void;
  /** Open the card editor, empty or with what was found so far. */
  onEdit: (title: string, cards: DeckCard[]) => void;
  onCancel?: () => void;
  onRestore?: (file: File) => void;
}

export function NewDeck({ first = false, onSave, onEdit, onCancel, onRestore }: NewDeckProps) {
  const backup = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<(FileCards & { name: string }) | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const read = useMemo(() => file ?? readCardText(text), [file, text]);
  const name = title.trim() || read.title?.trim() || 'New deck';
  const count = read.cards.length;

  const openFile = async (picked: File | undefined) => {
    if (!picked || busy) return;
    setBusy(`Reading ${picked.name}…`);
    setError('');
    try {
      const found = await readCardFile(picked, setBusy);
      if (found.cards.length === 0) throw new Error('No cards were found in that file. Put each card on its own line, with a colon between the two sides.');
      setFile({ ...found, name: picked.name });
      setText('');
    } catch (reason) {
      setError((reason as Error)?.message || 'That file could not be read.');
    } finally {
      setBusy('');
    }
  };

  const drop = (event: DragEvent) => {
    event.preventDefault();
    setDragOver(false);
    void openFile(event.dataTransfer.files[0]);
  };

  return (
    <section className="new-deck">
      <h1>{first ? 'Make flashcards' : 'New deck'}</h1>
      {first && <p className="lead">Paste a list, or choose slides or notes. Then study with cards, a quiz, typing or matching. No account needed.</p>}

      <form
        className={`panel deck-form ${dragOver ? 'is-over' : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={drop}
        onSubmit={(event) => {
          event.preventDefault();
          if (count > 0) onSave(name, read.cards);
        }}
      >
        <label className="field">
          <span>Deck name</span>
          <input className="input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder={read.title || 'Biology, chapter 4'} />
        </label>

        {file ? (
          <p className="file-line">
            <span>Cards from {file.name}</span>
            <button type="button" className="link-btn" onClick={() => setFile(null)}>Remove file</button>
          </p>
        ) : (
          <label className="field">
            <span>Cards, one per line</span>
            <textarea
              className="input"
              rows={first ? 6 : 8}
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder={'osmosis: water moving through a membrane\nenzyme: a protein that speeds up a reaction'}
              spellCheck={false}
            />
            <small>Put a colon, dash or tab between the two sides. Lists copied from a spreadsheet or Quizlet work too.</small>
          </label>
        )}

        <div className="row">
          <button type="button" className="btn" disabled={busy !== ''} onClick={() => picker.current?.click()}>
            <Upload size={16} aria-hidden /> Choose a file
          </button>
          <button type="button" className="btn" onClick={() => onEdit(name === 'New deck' ? '' : name, read.cards)}>
            {count > 0 ? 'Edit cards first' : 'Type cards one by one'}
          </button>
          <input
            ref={picker}
            type="file"
            accept={FILE_TYPES}
            hidden
            aria-label="Choose a file"
            onChange={(event) => {
              void openFile(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </div>
        <p className="hint">PowerPoint, Word, spreadsheet (.csv) or text. Files are read in your browser and aren’t uploaded.</p>
        {busy && <p role="status">{busy}</p>}
        {error && <p className="error" role="alert">{error}</p>}

        {count > 0 && (
          <div className="preview" aria-live="polite">
            <strong>{count} {count === 1 ? 'card' : 'cards'}</strong>
            <PreviewTable cards={read.cards} />
          </div>
        )}
        {read.skipped.length > 0 && (
          <p className="hint" role="status">
            {count === 0
              ? 'Each line needs two sides, with a colon, dash or tab between them.'
              : `Left out, because only one side was found: ${read.skipped.slice(0, 3).map((line) => `“${clip(line, 40)}”`).join(', ')}${read.skipped.length > 3 ? ` and ${read.skipped.length - 3} more` : ''}.`}
          </p>
        )}
        {file?.note && <p className="hint">{file.note}</p>}

        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={count === 0}>Save deck</button>
          {onCancel && <button type="button" className="btn btn-plain" onClick={onCancel}>Cancel</button>}
        </div>
      </form>

      {first && (
        <p className="samples">
          <span>Or try one of these:</span>
          {SAMPLE_DECKS.map((deck) => (
            <button key={deck.title} type="button" className="btn" onClick={() => onSave(deck.title, deck.cards)}>
              {deck.title}
            </button>
          ))}
        </p>
      )}
      {onRestore && (
        <p className="restore">
          <button type="button" className="link-btn" onClick={() => backup.current?.click()}>Restore a backup</button>
          <input
            ref={backup}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Restore a backup"
            onChange={(event) => {
              const picked = event.target.files?.[0];
              if (picked) onRestore(picked);
              event.target.value = '';
            }}
          />
        </p>
      )}
    </section>
  );
}

function clip(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

export function PreviewTable({ cards }: { cards: DeckCard[] }) {
  return (
    <>
      <table>
        <tbody>
          {cards.slice(0, PREVIEW_ROWS).map((card, index) => (
            <tr key={index}>
              <th scope="row">{clip(card.front, 120)}</th>
              <td>{clip(card.back, 160)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {cards.length > PREVIEW_ROWS && <p className="hint">and {cards.length - PREVIEW_ROWS} more</p>}
    </>
  );
}

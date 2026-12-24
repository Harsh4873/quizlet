import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Pause, Star, Volume2, X } from 'lucide-react';
import type { SetProgress, TermCard } from '../model';
import { kindOf } from '../lib/card-kinds';
import { useListen } from '../lib/listen';
import { mulberry32, shuffle } from '../lib/questions';
import { isKnown } from '../lib/store';
import { CardMedia } from './Figure';
import { FlashcardStage } from './FlashcardStage';

type Only = 'all' | 'learning' | 'starred';

interface FlashcardsProps {
  deckId: string;
  terms: TermCard[];
  progress: SetProgress;
  onAnswer: (cardId: string, correct: boolean) => void;
  onToggleStar: (cardId: string) => void;
  startIndex?: number;
}

interface Part {
  label: string;
  has: (card: TermCard) => boolean;
}

/** Ways to study part of a deck: the course decks' own split, or the deck's headings. */
export function deckParts(terms: TermCard[]): Part[] {
  const quick = terms.filter((card) => kindOf(card)?.place === 'gym').length;
  const worked = terms.filter((card) => kindOf(card)?.place === 'desk').length;
  if (quick > 0 && worked > 0) {
    return [
      { label: 'Gym', has: (card) => kindOf(card)?.place === 'gym' },
      { label: 'Examples', has: (card) => kindOf(card)?.place === 'desk' },
    ];
  }
  const sections = [...new Set(terms.map((card) => card.section))].filter(Boolean);
  if (sections.length < 2 || sections.length > 12) return [];
  return sections.map((section) => ({ label: section, has: (card) => card.section === section }));
}

function textSize(text: string): string {
  if (text.length > 240) return 'face-small';
  if (text.length > 100) return 'face-medium';
  return '';
}

/** Keys pressed in a field, link or menu belong to it. A focused button only needs Space and Enter. */
function keyIsTaken(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest('[role="dialog"], details, .more-items')) return true;
  if (/^(?:INPUT|TEXTAREA|SELECT|A)$/.test(target.tagName)) return true;
  return target.tagName === 'BUTTON' && !target.classList.contains('flashcard') && (key === ' ' || key === 'Enter');
}

const VIEW_KEY = 'flashcards.view.v1';

function savedView(): { backFirst: boolean; shuffled: boolean } {
  try {
    const raw = JSON.parse(localStorage.getItem(VIEW_KEY) ?? '{}') as Record<string, unknown>;
    return { backFirst: raw.backFirst === true, shuffled: raw.shuffled === true };
  } catch {
    return { backFirst: false, shuffled: false };
  }
}

/** Where each deck was left, until the page closes. */
const places = new Map<string, number>();

export function Flashcards({ deckId, terms, progress, onAnswer, onToggleStar, startIndex }: FlashcardsProps) {
  const [only, setOnly] = useState<Only>('all');
  const [part, setPart] = useState('');
  const [view, setView] = useState(savedView);
  const [seed, setSeed] = useState(() => (Date.now() % 2147483647) || 1);
  const [round, setRound] = useState<TermCard[] | null>(null);
  const [index, setIndex] = useState(() => (view.shuffled ? 0 : places.get(deckId) ?? 0));
  const [flipped, setFlipped] = useState(false);
  const [results, setResults] = useState<Map<string, boolean>>(new Map());
  const [done, setDone] = useState(false);
  const [offset, setOffset] = useState(0);
  const drag = useRef({ x: 0, y: 0, active: false });

  const parts = useMemo(() => deckParts(terms), [terms]);
  const inPart = useMemo(() => {
    const chosen = parts.find((item) => item.label === part);
    return chosen ? terms.filter(chosen.has) : terms;
  }, [terms, parts, part]);

  // The round keeps its cards while it is studied: marking one must not reshuffle or drop the rest.
  const deck = useMemo(() => {
    if (round) return round;
    const picked = inPart.filter((card) =>
      only === 'learning' ? !isKnown(progress, card.id) : only === 'starred' ? progress.cards[card.id]?.starred === true : true);
    return view.shuffled ? shuffle(picked, mulberry32(seed)) : picked;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inPart, only, view.shuffled, seed, round]);

  const card: TermCard | undefined = deck[index];

  const listen = useListen({
    length: deck.length,
    sides: (at) => (view.backFirst ? [deck[at].definition, deck[at].term] : [deck[at].term, deck[at].definition]),
    show: (at, back) => {
      setIndex(at);
      setFlipped(back);
    },
  });

  const begin = (cards: TermCard[] | null = null) => {
    listen.stop();
    setRound(cards);
    setSeed((Date.now() % 2147483647) || 1);
    setIndex(0);
    setFlipped(false);
    setResults(new Map());
    setDone(false);
  };

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_KEY, JSON.stringify(view));
    } catch {
      /* The choice lasts until the page closes. */
    }
  }, [view]);

  useEffect(() => {
    if (round || only !== 'all' || part || view.shuffled) places.delete(deckId);
    else places.set(deckId, done ? 0 : index);
  }, [deckId, round, only, part, view.shuffled, done, index]);

  // A card picked from the list, or carried in the link.
  useEffect(() => {
    if (startIndex === undefined) return;
    const wanted = terms[startIndex];
    setRound(null);
    setOnly('all');
    setPart('');
    setDone(false);
    setFlipped(false);
    if (view.shuffled && wanted) setRound([wanted, ...shuffle(terms.filter((item) => item !== wanted), mulberry32(seed))]);
    setIndex(view.shuffled ? 0 : Math.min(Math.max(0, startIndex), Math.max(0, terms.length - 1)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startIndex, terms]);

  useEffect(() => {
    if (index < deck.length || deck.length === 0) return;
    setIndex(deck.length - 1);
    setFlipped(false);
  }, [deck.length, index]);

  const move = (to: number) => {
    listen.stop();
    setFlipped(false);
    if (to >= deck.length) setDone(true);
    else setIndex(Math.max(0, to));
  };

  const grade = (correct: boolean) => {
    if (!card) return;
    onAnswer(card.id, correct);
    setResults((all) => new Map(all).set(card.id, correct));
    move(index + 1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (keyIsTaken(event.target, event.key) || done || !card || event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        setFlipped((value) => !value);
      } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        move(index + (event.key === 'ArrowRight' ? 1 : -1));
      } else if (event.key === '1') grade(false);
      else if (event.key === '2') grade(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const learning = inPart.filter((item) => !isKnown(progress, item.id)).length;
  const starredCount = inPart.filter((item) => progress.cards[item.id]?.starred).length;

  const options = (
    <details className="options">
      <summary>Options</summary>
      <div className="options-body">
        <Choice
          label="Cards"
          value={only}
          options={[['all', `All (${inPart.length})`], ['learning', `Still learning (${learning})`], ['starred', `Starred (${starredCount})`]]}
          onChange={(value) => {
            setOnly(value as Only);
            begin();
          }}
        />
        {parts.length > 0 && (
          <Choice
            label="Part of the deck"
            value={part}
            options={[['', 'All'], ...parts.map(({ label, has }): [string, string] => [label, `${label} (${terms.filter(has).length})`])]}
            onChange={(value) => {
              setPart(value);
              begin();
            }}
          />
        )}
        <Choice
          label="Show first"
          value={view.backFirst ? 'back' : 'front'}
          options={[['front', 'Front'], ['back', 'Back']]}
          onChange={(value) => {
            setView((all) => ({ ...all, backFirst: value === 'back' }));
            setFlipped(false);
          }}
        />
        <Choice
          label="Order"
          value={view.shuffled ? 'shuffled' : 'written'}
          options={[['written', 'As written'], ['shuffled', 'Shuffled']]}
          onChange={(value) => {
            setView((all) => ({ ...all, shuffled: value === 'shuffled' }));
            begin();
          }}
        />
      </div>
    </details>
  );

  if (deck.length === 0) {
    return (
      <div className="flashcards">
        <div className="stage-bar">{options}</div>
        <div className="empty">
          <p>{only === 'learning' ? 'You know every card here.' : 'No starred cards here yet. Use the star on a card to save it for later.'}</p>
          <button type="button" className="btn btn-primary" onClick={() => { setOnly('all'); begin(); }}>Study all the cards</button>
        </div>
      </div>
    );
  }

  if (done) {
    const missed = deck.filter((item) => results.get(item.id) === false);
    const right = [...results.values()].filter(Boolean).length;
    return (
      <div className="summary">
        <h2>{results.size === 0 ? 'End of the deck' : `You knew ${right} of ${results.size}`}</h2>
        <div className="row">
          {missed.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => begin(missed)}>
              Study the {missed.length} you missed
            </button>
          )}
          <button type="button" className={`btn ${missed.length === 0 ? 'btn-primary' : ''}`} onClick={() => begin()}>Start again</button>
        </div>
        {missed.length > 0 && <MissedList cards={missed} />}
      </div>
    );
  }

  const starred = card ? progress.cards[card.id]?.starred === true : false;
  const kind = card ? kindOf(card) : undefined;

  return (
    <div className="flashcards">
      <FlashcardStage
        position={index + 1}
        total={deck.length}
        tools={
          <>
            {options}
            {listen.supported && (
              <button type="button" className="btn btn-plain" aria-pressed={listen.playing} onClick={() => (listen.playing ? listen.stop() : void listen.start(index))}>
                {listen.playing ? <Pause size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />} {listen.playing ? 'Stop' : 'Listen'}
              </button>
            )}
          </>
        }
      >
        {card && (
          <div className="card-area">
          <button
            type="button"
            className={`flashcard ${flipped ? 'is-flipped' : ''} ${card.figure || card.images?.length ? 'has-figure' : ''} ${offset !== 0 ? 'is-dragging' : ''}`}
            style={{ transform: offset === 0 ? undefined : `translateX(${offset}px) rotate(${offset / 24}deg)` }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              drag.current = { x: event.clientX, y: event.clientY, active: true };
              try {
                event.currentTarget.setPointerCapture(event.pointerId);
              } catch {
                /* Letting go over the card still ends the swipe. */
              }
            }}
            onPointerMove={(event) => {
              if (!drag.current.active) return;
              const dx = event.clientX - drag.current.x;
              if (Math.abs(dx) >= 8 && Math.abs(dx) >= Math.abs(event.clientY - drag.current.y)) setOffset(dx);
            }}
            onPointerUp={(event) => {
              if (!drag.current.active) return;
              const dx = event.clientX - drag.current.x;
              const dy = event.clientY - drag.current.y;
              drag.current.active = false;
              setOffset(0);
              if (Math.abs(dx) > 72 && Math.abs(dx) > Math.abs(dy)) grade(dx > 0);
              else if (Math.hypot(dx, dy) < 8) {
                listen.stop();
                setFlipped((value) => !value);
              }
            }}
            onPointerCancel={() => {
              drag.current.active = false;
              setOffset(0);
            }}
          >
            {offset > 28 ? <span className="swipe swipe-yes">Got it</span> : null}
            {offset < -28 ? <span className="swipe swipe-no">Still learning</span> : null}
            <span className="flashcard-inner">
              <Face card={card} side={view.backFirst ? 'back' : 'front'} label={view.backFirst ? '' : kind?.label ?? ''} hidden={flipped} hint={index === 0 && results.size === 0} />
              <Face card={card} side={view.backFirst ? 'front' : 'back'} label={view.backFirst ? kind?.label ?? '' : ''} hidden={!flipped} reverse />
            </span>
          </button>
          <button
            type="button"
            className={`icon-btn star ${starred ? 'is-on' : ''}`}
            onClick={() => card && onToggleStar(card.id)}
            aria-label={starred ? 'Remove star' : 'Star this card'}
            aria-pressed={starred}
            title={starred ? 'Remove star' : 'Star this card'}
          >
            <Star size={18} aria-hidden fill={starred ? 'currentColor' : 'none'} />
          </button>
          </div>
        )}

        <div className="card-controls">
          <button type="button" className="icon-btn" disabled={index === 0} onClick={() => move(index - 1)} aria-label="Previous card" title="Previous card">
            <ArrowLeft size={18} aria-hidden />
          </button>
          <button type="button" className="btn grade grade-no" onClick={() => grade(false)}>
            <X size={16} aria-hidden /> Still learning
          </button>
          <button type="button" className="btn grade grade-yes" onClick={() => grade(true)}>
            <Check size={16} aria-hidden /> Got it
          </button>
          <button type="button" className="icon-btn" onClick={() => move(index + 1)} aria-label="Next card" title="Next card">
            <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      </FlashcardStage>

      <p className="hint keys">Space turns the card. 1 is still learning, 2 is got it, and the arrow keys move without marking.</p>
      <p className="hint swipes">Tap to turn the card. Swipe right if you know it, left if you don’t.</p>
    </div>
  );
}

function Face({ card, side, label, hidden, reverse = false, hint = false }: { card: TermCard; side: 'front' | 'back'; label: string; hidden: boolean; reverse?: boolean; hint?: boolean }) {
  const text = side === 'front' ? card.term : card.definition;
  const parts = side === 'back' ? card.answerParts : undefined;
  const illustrated = side === 'back' && Boolean(card.figure || card.images?.length);
  return (
    <span className={`face ${reverse ? 'face-back' : ''} ${illustrated ? 'face-with-figure' : ''}`} aria-hidden={hidden || undefined}>
      {label && <span className="face-kind">{label}</span>}
      <span className={`face-text ${illustrated ? '' : textSize(text)}`}>
        {parts ? parts.map((item, index) => <span key={index} className="face-part"><strong>{item.label}</strong> {item.text}</span>) : text}
      </span>
      {side === 'back' && <CardMedia card={card} />}
      {hint && <span className="face-hint">Tap to see the other side</span>}
    </span>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value: string; options: [string, string][]; onChange: (value: string) => void }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      {options.map(([key, text]) => (
        <button key={key} type="button" className="chip" aria-pressed={value === key} onClick={() => onChange(key)}>{text}</button>
      ))}
    </fieldset>
  );
}

export function MissedList({ cards }: { cards: TermCard[] }) {
  return (
    <dl className="missed">
      {cards.map((card) => (
        <div key={card.id}>
          <dt>{card.term}</dt>
          <dd>{card.definition}<CardMedia card={card} /></dd>
        </div>
      ))}
    </dl>
  );
}

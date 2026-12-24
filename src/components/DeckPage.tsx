import { ArrowLeft } from 'lucide-react';
import type { Mode, SetProgress, StudySet, TermCard } from '../model';
import { isExamSetId } from '../lib/course-ids';
import { matchable, typedQuestions } from '../lib/questions';
import { knownCount } from '../lib/store';
import { CardList } from './CardList';
import { Flashcards } from './Flashcards';
import { MatchView } from './MatchView';
import { MoreMenu } from './MoreMenu';
import { QuizView } from './QuizView';
import { TypeView } from './TypeView';

interface DeckPageProps {
  deck: StudySet;
  terms: TermCard[];
  progress: SetProgress;
  mode: Mode;
  startIndex?: number;
  onMode: (mode: Mode, card?: number) => void;
  onBack: () => void;
  onAnswer: (cardId: string, correct: boolean) => void;
  onToggleStar: (cardId: string) => void;
  onBestTime: (ms: number) => void;
  onEdit: () => void;
  onShare: () => void;
  onDownload: () => void;
  onRemove: () => void;
}

const LABELS: Record<Mode, string> = { cards: 'Cards', quiz: 'Quiz', type: 'Type', match: 'Match', list: 'All cards' };

/** Study modes that make sense for these cards. */
export function modesFor(terms: TermCard[]): Mode[] {
  const modes: Mode[] = ['cards'];
  if (terms.length >= 4) modes.push('quiz');
  if (typedQuestions(terms).length >= 3) modes.push('type');
  if (matchable(terms).length >= 3) modes.push('match');
  modes.push('list');
  return modes;
}

export function DeckPage(props: DeckPageProps) {
  const { deck, terms, progress, onMode } = props;
  const modes = modesFor(terms);
  const mode = modes.includes(props.mode) ? props.mode : 'cards';
  const known = knownCount(progress, terms.map((term) => term.id));

  return (
    <section className={`deck-page mode-${mode}`}>
      <div className="deck-bar">
        <button type="button" className="link-btn back" onClick={props.onBack}><ArrowLeft size={16} aria-hidden /> All decks</button>
        <MoreMenu
          items={[
            { label: 'Edit cards', onSelect: props.onEdit },
            { label: 'Copy link to share', onSelect: props.onShare },
            { label: 'Download as .csv', onSelect: props.onDownload },
            ...(isExamSetId(deck.id) ? [] : [{ label: 'Remove deck', danger: true, onSelect: props.onRemove }]),
          ]}
        />
      </div>
      <div className="deck-head">
        <h1>{deck.title}</h1>
        <p>{known} of {terms.length} known</p>
      </div>
      {terms.length === 0 ? (
        <div className="empty">
          <p>This deck has no cards.</p>
          <button type="button" className="btn btn-primary" onClick={props.onEdit}>Add cards</button>
        </div>
      ) : (
        <>
          <nav className="tabs" aria-label="Ways to study">
            {modes.map((item) => (
              <button key={item} type="button" aria-current={mode === item ? 'page' : undefined} onClick={() => onMode(item)}>{LABELS[item]}</button>
            ))}
          </nav>
          {mode === 'cards' && <Flashcards deckId={deck.id} terms={terms} progress={progress} startIndex={props.startIndex} onAnswer={props.onAnswer} onToggleStar={props.onToggleStar} />}
          {mode === 'quiz' && <QuizView terms={terms} progress={progress} onAnswer={props.onAnswer} />}
          {mode === 'type' && <TypeView terms={terms} progress={progress} onAnswer={props.onAnswer} />}
          {mode === 'match' && <MatchView terms={terms} progress={progress} onAnswer={props.onAnswer} onBestTime={props.onBestTime} />}
          {mode === 'list' && <CardList terms={terms} progress={progress} onOpen={(index) => onMode('cards', index)} onToggleStar={props.onToggleStar} />}
        </>
      )}
    </section>
  );
}

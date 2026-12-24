import { useMemo, useRef, useState } from 'react';
import type { SetProgress, TermCard } from '../model';
import { checkAnswer } from '../lib/answer';
import { mulberry32, shuffle, typedQuestions } from '../lib/questions';
import { isKnown } from '../lib/store';
import { MissedList } from './Flashcards';

interface TypeViewProps {
  terms: TermCard[];
  progress: SetProgress;
  onAnswer: (cardId: string, correct: boolean) => void;
}

type Status = 'asking' | 'close' | 'right' | 'wrong';

export function TypeView({ terms, progress, onAnswer }: TypeViewProps) {
  const [round, setRound] = useState({ seed: 1, only: null as Set<string> | null });
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<Status>('asking');
  const [hint, setHint] = useState(false);
  const [missed, setMissed] = useState<string[]>([]);
  const field = useRef<HTMLInputElement>(null);

  // Cards still being learned come first. The order holds for the whole round.
  const questions = useMemo(() => {
    const random = mulberry32(round.seed);
    const all = typedQuestions(terms).filter((question) => !round.only || round.only.has(question.cardId));
    return [...shuffle(all.filter((q) => !isKnown(progress, q.cardId)), random), ...shuffle(all.filter((q) => isKnown(progress, q.cardId)), random)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terms, round]);

  const restart = (only: Set<string> | null) => {
    setRound({ seed: (Date.now() % 2147483647) || 1, only });
    setIndex(0);
    setInput('');
    setStatus('asking');
    setHint(false);
    setMissed([]);
  };

  if (index >= questions.length) {
    const cards = terms.filter((term) => missed.includes(term.id));
    return (
      <div className="summary">
        <h2>{questions.length - missed.length} of {questions.length} right</h2>
        <div className="row">
          {missed.length > 0 && <button type="button" className="btn btn-primary" onClick={() => restart(new Set(missed))}>Try the {missed.length} you missed</button>}
          <button type="button" className={`btn ${missed.length === 0 ? 'btn-primary' : ''}`} onClick={() => restart(null)}>Start again</button>
        </div>
        {cards.length > 0 && <MissedList cards={cards} />}
      </div>
    );
  }

  const question = questions[index];
  const settled = status === 'right' || status === 'wrong';

  const settle = (correct: boolean) => {
    onAnswer(question.cardId, correct);
    if (!correct) setMissed((all) => [...all, question.cardId]);
    setStatus(correct ? 'right' : 'wrong');
  };

  const next = () => {
    setIndex(index + 1);
    setInput('');
    setStatus('asking');
    setHint(false);
    requestAnimationFrame(() => field.current?.focus());
  };

  const submit = () => {
    if (settled) return next();
    if (!input.trim()) return;
    const result = checkAnswer(input, question.answer);
    if (result.correct) settle(true);
    else if (result.close && status !== 'close') setStatus('close'); // one more try when it was nearly right
    else settle(false);
  };

  return (
    <div className="typing">
      <div className="stage-bar">
        <span className="count">{index + 1} of {questions.length}</span>
        <span className="known-bar" aria-hidden><span style={{ width: `${(index / questions.length) * 100}%` }} /></span>
      </div>
      <h2 className="prompt">{question.prompt}</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          ref={field}
          className="input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          readOnly={settled}
          placeholder="Type the other side"
          aria-label="Your answer"
          autoFocus
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
        />
        <button type="submit" className="btn btn-primary" disabled={!settled && !input.trim()}>{settled ? 'Next' : 'Check'}</button>
      </form>
      <p className="verdict" aria-live="polite">
        {status === 'right' && <><strong className="good">Right.</strong> {question.answer}</>}
        {status === 'close' && <strong>Nearly. Check the spelling and try once more.</strong>}
        {status === 'wrong' && <><strong className="bad">The answer is</strong> {question.answer}</>}
        {hint && !settled && status !== 'close' && `It starts with “${question.answer[0]}” and has ${question.answer.length} characters.`}
      </p>
      {!settled && (
        <div className="row">
          <button type="button" className="btn btn-plain" onClick={() => setHint(true)} disabled={hint}>Hint</button>
          <button type="button" className="btn btn-plain" onClick={() => settle(false)}>Show the answer</button>
        </div>
      )}
    </div>
  );
}

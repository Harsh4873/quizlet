import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { SetProgress, TermCard } from '../model';
import { buildQuiz, type QuizQuestion } from '../lib/questions';
import { learningIds } from '../lib/store';
import { CardMedia } from './Figure';
import { MissedList } from './Flashcards';

interface QuizViewProps {
  terms: TermCard[];
  progress: SetProgress;
  onAnswer: (cardId: string, correct: boolean) => void;
}

const LENGTHS = [5, 10, 20];

export function QuizView({ terms, progress, onAnswer }: QuizViewProps) {
  const [length, setLength] = useState(10);
  const [learningOnly, setLearningOnly] = useState(false);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);

  const learning = learningIds(progress, terms.map((term) => term.id));
  const cardOf = (id: string) => terms.find((term) => term.id === id);

  const start = (only?: Set<string>) => {
    const cardIds = only ?? (learningOnly && learning.size > 0 ? learning : undefined);
    setQuestions(buildQuiz(terms, { count: only ? 0 : length, seed: (Date.now() % 2147483647) || 1, cardIds }));
    setIndex(0);
    setPicks([]);
  };

  if (questions.length === 0) {
    return (
      <div className="setup">
        <fieldset>
          <legend>How many questions?</legend>
          {[...LENGTHS.filter((n) => n < terms.length), 0].map((n) => (
            <button key={n} type="button" className="chip" aria-pressed={length === n || (n === 0 && length >= terms.length)} onClick={() => setLength(n)}>
              {n === 0 ? `All ${terms.length}` : n}
            </button>
          ))}
        </fieldset>
        {learning.size > 0 && learning.size < terms.length && (
          <label className="check">
            <input type="checkbox" checked={learningOnly} onChange={(event) => setLearningOnly(event.target.checked)} />
            Only the {learning.size} I’m still learning
          </label>
        )}
        <button type="button" className="btn btn-primary" onClick={() => start()}>Start quiz</button>
      </div>
    );
  }

  if (index >= questions.length) {
    const missed = questions.filter((question, i) => picks[i] !== question.answerIndex);
    return (
      <div className="summary">
        <h2>{questions.length - missed.length} of {questions.length} right</h2>
        <div className="row">
          {missed.length > 0 && (
            <button type="button" className="btn btn-primary" onClick={() => start(new Set(missed.map((question) => question.cardId)))}>
              Try the {missed.length} you missed
            </button>
          )}
          <button type="button" className={`btn ${missed.length === 0 ? 'btn-primary' : ''}`} onClick={() => setQuestions([])}>New quiz</button>
        </div>
        {missed.length > 0 && <MissedList cards={missed.flatMap((question) => cardOf(question.cardId) ?? [])} />}
      </div>
    );
  }

  const question = questions[index];
  const picked = picks[index];
  const answered = picked !== undefined;
  const card = cardOf(question.cardId);

  return (
    <div className="quiz">
      <div className="stage-bar">
        <span className="count">Question {index + 1} of {questions.length}</span>
        <span className="known-bar" aria-hidden><span style={{ width: `${(index / questions.length) * 100}%` }} /></span>
      </div>
      <h2 className="prompt">{question.prompt}</h2>
      <div className="answers">
        {question.options.map((option, i) => (
          <button
            key={`${index}-${i}`}
            type="button"
            className={!answered ? 'answer' : i === question.answerIndex ? 'answer is-right' : i === picked ? 'answer is-wrong' : 'answer is-other'}
            disabled={answered}
            onClick={() => {
              setPicks((all) => [...all, i]);
              onAnswer(question.cardId, i === question.answerIndex);
            }}
          >
            <span>{option}</span>
            {answered && i === question.answerIndex && <Check size={18} aria-label="Right answer" />}
            {answered && i === picked && i !== question.answerIndex && <X size={18} aria-label="Your answer" />}
          </button>
        ))}
      </div>
      {/* A picture belongs to the answer, so it waits until one is picked. */}
      {answered && card && <CardMedia card={card} />}
      {answered && (
        <div className="next-row" role="status">
          <strong className={picked === question.answerIndex ? 'good' : 'bad'}>{picked === question.answerIndex ? 'Right' : 'Not this time'}</strong>
          <button type="button" className="btn btn-primary" autoFocus onClick={() => setIndex(index + 1)}>
            {index + 1 === questions.length ? 'See your score' : 'Next question'}
          </button>
        </div>
      )}
    </div>
  );
}

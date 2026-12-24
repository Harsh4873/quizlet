import { useEffect, useMemo, useRef, useState } from 'react';
import type { SetProgress, TermCard } from '../model';
import { buildMatchRound, mulberry32, shuffle } from '../lib/questions';

interface MatchViewProps {
  terms: TermCard[];
  progress: SetProgress;
  onAnswer: (cardId: string, correct: boolean) => void;
  onBestTime: (ms: number) => void;
}

interface Tile {
  key: string;
  pairId: string;
  text: string;
  front: boolean;
}

const PAIRS = 6;

export function MatchView({ terms, progress, onAnswer, onBestTime }: MatchViewProps) {
  const [seed, setSeed] = useState(() => (Date.now() % 2147483647) || 1);
  const [selected, setSelected] = useState<Tile | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<{ ms: number; best: boolean } | null>(null);
  const missed = useRef<Set<string>>(new Set());

  const tiles: Tile[] = useMemo(() => shuffle(
    buildMatchRound(terms, PAIRS, seed).flatMap((pair) => [
      { key: `${pair.id}:front`, pairId: pair.id, text: pair.term, front: true },
      { key: `${pair.id}:back`, pairId: pair.id, text: pair.definition, front: false },
    ]),
    mulberry32(seed * 7 + 1),
  ), [terms, seed]);

  useEffect(() => {
    if (startedAt === null || result) return;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [startedAt, result]);

  const restart = () => {
    setSeed((Date.now() % 2147483647) || 1);
    setSelected(null);
    setMatched(new Set());
    setWrong([]);
    setStartedAt(null);
    setResult(null);
    missed.current = new Set();
  };

  const finish = (from: number) => {
    const ms = Date.now() - from;
    for (const tile of tiles) if (tile.front) onAnswer(tile.pairId, !missed.current.has(tile.pairId));
    const best = !progress.bestMatchMs || ms < progress.bestMatchMs;
    if (best) onBestTime(ms);
    setResult({ ms, best: best && Boolean(progress.bestMatchMs) });
  };

  const pick = (tile: Tile) => {
    const from = startedAt ?? Date.now();
    if (startedAt === null) {
      setStartedAt(from);
      setNow(from);
    }
    if (!selected || selected.front === tile.front) {
      setSelected(selected?.key === tile.key ? null : tile);
      return;
    }
    setSelected(null);
    if (selected.pairId === tile.pairId) {
      const next = new Set(matched).add(tile.pairId);
      setMatched(next);
      if (next.size * 2 === tiles.length) finish(from);
      return;
    }
    missed.current.add(selected.pairId).add(tile.pairId);
    setWrong([selected.key, tile.key]);
    setTimeout(() => setWrong([]), 500);
  };

  if (result) {
    return (
      <div className="summary">
        <h2>{seconds(result.ms)}</h2>
        <p>{result.best ? 'That’s your best time for this deck.' : progress.bestMatchMs ? `Your best is ${seconds(progress.bestMatchMs)}.` : ''}</p>
        <button type="button" className="btn btn-primary" onClick={restart}>Play again</button>
      </div>
    );
  }

  return (
    <div className="match">
      <div className="stage-bar">
        <span className="count">{matched.size} of {tiles.length / 2} pairs</span>
        <span className="count" role="timer">{seconds(startedAt === null ? 0 : now - startedAt)}</span>
        {progress.bestMatchMs ? <span className="count">Best {seconds(progress.bestMatchMs)}</span> : null}
      </div>
      <p className="hint">Tap a card, then the one that goes with it.</p>
      <div className="tiles">
        {tiles.map((tile) => (
          <button
            key={tile.key}
            type="button"
            className={`tile ${tile.front ? 'tile-front' : ''} ${selected?.key === tile.key ? 'is-picked' : ''} ${wrong.includes(tile.key) ? 'is-wrong' : ''}`}
            aria-pressed={selected?.key === tile.key}
            disabled={matched.has(tile.pairId)}
            onClick={() => pick(tile)}
          >
            {tile.text}
          </button>
        ))}
      </div>
    </div>
  );
}

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)} seconds`;
}

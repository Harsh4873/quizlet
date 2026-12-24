import { useEffect, useRef, useState } from 'react';

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

function say(text: string): Promise<void> {
  return new Promise((done) => {
    const line = new SpeechSynthesisUtterance(text.replace(/_{2,}/g, ' blank '));
    line.onend = () => done();
    line.onerror = () => done();
    speechSynthesis.speak(line);
  });
}

export interface ListenDeck {
  length: number;
  sides: (index: number) => [string, string];
  /** Show a card with its first or second side up. */
  show: (index: number, flipped: boolean) => void;
}

/** Reads the deck aloud from a card onward: first side, a pause to answer, then the other side. */
export function useListen(deck: ListenDeck) {
  const [playing, setPlaying] = useState(false);
  const run = useRef(0);
  const current = useRef(deck);
  current.current = deck;
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stop = () => {
    run.current += 1;
    if (supported) speechSynthesis.cancel();
    setPlaying(false);
  };

  const start = async (from: number) => {
    stop();
    const mine = run.current;
    setPlaying(true);
    for (let index = from; index < current.current.length; index += 1) {
      const [first, second] = current.current.sides(index);
      current.current.show(index, false);
      await say(first);
      if (run.current !== mine) return;
      await wait(1_800);
      if (run.current !== mine) return;
      current.current.show(index, true);
      await say(second);
      if (run.current !== mine) return;
      await wait(1_000);
      if (run.current !== mine) return;
    }
    setPlaying(false);
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => stop, []);

  return { supported, playing, start, stop };
}

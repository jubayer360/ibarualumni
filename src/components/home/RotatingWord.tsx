import React, { useEffect, useState } from 'react';

// Words that take turns after "IBA". Each has its own gradient (see .word-g-* in index.css).
const WORDS = ['people.', 'friends.', 'seniors.', 'juniors.'];
const HOLD_MS = 2600;

/**
 * The current word rolls up and out of the line while the next one rises in
 * from the bottom edge. All words sit in one grid cell, so the line keeps the
 * width of the longest word and nothing around it jumps.
 */
export const RotatingWord: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [prev, setPrev] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => {
        setPrev(i);
        return (i + 1) % WORDS.length;
      });
    }, HOLD_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className="word-roll" aria-live="off">
      <span className="sr-only">{WORDS[0]}</span>
      {WORDS.map((w, i) => {
        const state = i === index ? 'word-in' : i === prev ? 'word-out' : 'word-idle';
        return (
          <span
            key={`${w}-${i === index ? index : 'x'}`}
            aria-hidden="true"
            className={`word-roll-item word-g-${i} ${state}`}
          >
            {w}
          </span>
        );
      })}
    </span>
  );
};

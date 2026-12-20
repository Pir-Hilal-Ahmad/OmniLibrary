import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const PX_PER_CHAR = 8.5; // rough width of one character at this font size
const ITEM_PADDING = 75; // padding + diamond between facts
const SPEED = 55; // pixels per second: slow enough to read comfortably

// A band of running text that scrolls on its own. Hover or focus pauses it.
// Shows nothing until the admin has added at least one thought.
export default function ThoughtTicker() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    api('/thoughts').then(setItems).catch(() => {});
  }, []);

  const { reps, duration } = useMemo(() => {
    const width = items.reduce((n, t) => n + t.text.length * PX_PER_CHAR + ITEM_PADDING, 0);
    if (!width) return { reps: 1, duration: 30 };
    const reps = Math.max(1, Math.ceil(1500 / width)); // each half must be wider than the screen
    return { reps, duration: Math.max(20, (width * reps) / SPEED) };
  }, [items]);

  if (items.length === 0) return null;

  const set = (hidden) => (
    <div className="ticker-set" aria-hidden={hidden || undefined}>
      {Array.from({ length: reps }).flatMap((_, r) =>
        items.map((t) => (
          <span className="ticker-item" key={`${r}-${t._id}`}>
            {t.text}
          </span>
        ))
      )}
    </div>
  );

  return (
    <section className="ticker" aria-label="Thought of the day" tabIndex={0}>
      <div className="ticker-label">
        <span className="full">Thought of the day</span>
        <span className="short">Today</span>
      </div>
      <div className="ticker-window">
        <div className="ticker-track" style={{ '--dur': `${duration}s` }}>
          {set(false)}
          {set(true)}
        </div>
      </div>
    </section>
  );
}

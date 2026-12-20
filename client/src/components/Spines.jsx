import { Link } from 'react-router-dom';
import { hash, spineColor } from '../utils.js';

const MIN = 22;

// A shelf of book spines built from the latest real books.
// Empty slots are filled with blank spines so a new library still looks like a shelf.
export default function Spines({ books }) {
  const real = books.slice(0, MIN);
  const blanks = Math.max(0, MIN - real.length);

  return (
    <div className="shelf-wrap" aria-label="Latest books">
      <div className="spines">
        {real.map((b, i) => {
          const h = hash(b.title);
          return (
            <Link
              key={b._id}
              to={`/books/${b._id}`}
              className="spine"
              title={`${b.title} by ${b.author}`}
              style={{ '--h': `${150 + (h % 7) * 12}px`, '--w': `${36 + (h % 5) * 5}px`, '--c': spineColor(b.title), '--i': i }}
            >
              <span>{b.title}</span>
            </Link>
          );
        })}
        {Array.from({ length: blanks }).map((_, i) => {
          const h = hash(String(i) + 'x');
          return (
            <div
              key={`blank-${i}`}
              className="spine blank"
              aria-hidden="true"
              style={{ '--h': `${140 + (h % 7) * 12}px`, '--w': `${34 + (h % 5) * 5}px`, '--i': real.length + i }}
            />
          );
        })}
      </div>
      <div className="plank" />
    </div>
  );
}

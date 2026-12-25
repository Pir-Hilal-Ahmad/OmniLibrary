import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import BookCard from '../components/BookCard.jsx';
import Spines from '../components/Spines.jsx';
import ThoughtTicker from '../components/ThoughtTicker.jsx';


export default function Home() {
  const [categories, setCategories] = useState([]);
  const [latest, setLatest] = useState([]);
  const [books, setBooks] = useState([]);
  const [q, setQ] = useState('');
  const [active, setActive] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/categories').then(setCategories).catch((e) => setError(e.message));
    api('/books').then(setLatest).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (active) params.set('category', active);
      setLoading(true);
      api(`/books?${params}`)
        .then((d) => {
          setBooks(d);
          setError('');
        })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q, active]);

  // One shelf per section
  const sections = useMemo(() => {
    const map = new Map();
    books.forEach((b) => {
      const key = b.category?._id || 'none';
      if (!map.has(key)) map.set(key, { name: b.category?.name || 'Uncategorised', books: [] });
      map.get(key).books.push(b);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [books]);

  return (
    <>
      <section className="hero">
        <div className="container hero-copy">
                    <h1>
            <span>OmniShelf.</span> <span>Pick a shelf. Start reading.</span>
          </h1>
          <p>
            Welcome to OmniShelf (Omni Library)—browse books sorted by section, open one, and read it right here in your browser.
          </p>

          <input
            className="search"
            type="search"
            aria-label="Search books"
            placeholder="Search by title or author"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <div className="container">
          <Spines books={latest} />
        </div>
      </section>

      <ThoughtTicker />

      <div className="container page">
        <div className="tabs" role="tablist" aria-label="Sections">
          <button role="tab" aria-selected={active === ''} className={`tab ${active === '' ? 'on' : ''}`} onClick={() => setActive('')}>
            All books
          </button>
          {categories.map((c) => (
            <button
              key={c._id}
              role="tab"
              aria-selected={active === c._id}
              className={`tab ${active === c._id ? 'on' : ''}`}
              onClick={() => setActive(c._id)}
            >
              {c.name}
              <span className="count">{c.bookCount}</span>
            </button>
          ))}
        </div>

        {error && <p className="error">{error}</p>}
        {loading && books.length === 0 && <p className="muted center">Loading books…</p>}
        {!loading && !error && books.length === 0 && (
          <div className="empty">
            <h2>No books found</h2>
            <p className="muted">Try a different title or author, or pick another section.</p>
          </div>
        )}

        {sections.map((s) => (
          <section key={s.name} className="shelf">
            <div className="shelf-head">
              <h2>{s.name}</h2>
              <span className="muted">{s.books.length} {s.books.length === 1 ? 'book' : 'books'}</span>
            </div>
            <div className="grid">
              {s.books.map((b) => (
                <BookCard key={b._id} book={b} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

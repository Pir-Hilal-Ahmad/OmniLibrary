import { useEffect, useState } from 'react';
import { api } from '../api.js';
import BookCard from '../components/BookCard.jsx';

export default function Favorites() {
  const [books, setBooks] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/books/mine/favorites').then(setBooks).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <h1>My Library</h1>
      {error && <p className="error">{error}</p>}
      {!books && !error && <p className="muted">Loading…</p>}
      {books?.length === 0 && <p className="muted">You haven't saved any books yet. Open a book and tap “Save to My Library”.</p>}
      <div className="grid">{books?.map((b) => <BookCard key={b._id} book={b} />)}</div>
    </>
  );
}

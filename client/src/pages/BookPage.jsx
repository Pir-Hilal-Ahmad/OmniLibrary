import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api, fileUrl, downloadUrl } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import Cover from '../components/Cover.jsx';

export default function BookPage() {
  const { id } = useParams();
  const { user, toggleFavorite } = useAuth();
  const nav = useNavigate();
  const [book, setBook] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setBook(null);
    api(`/books/${id}`).then(setBook).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="container page"><p className="error">{error}</p></div>;
  if (!book) return <div className="container page"><p className="muted center">Loading…</p></div>;

  const saved = user?.favorites?.includes(book._id);

  return (
    <article>
      <section className="book-hero">
        <div className="container book-hero-inner">
          <div className="book-cover"><Cover book={book} /></div>
          <div className="book-info">
            <Link to="/" className="back">Back to library</Link>
            <span className="tag">{book.category?.name}</span>
            <h1>{book.title}</h1>
            <p className="by">by {book.author}</p>
            {book.description && <p className="desc">{book.description}</p>}
            <div className="row">
              <a className="btn accent" href="#reader">Read now</a>
              <a className="btn outline" href={downloadUrl(book.fileUrl)} download>Download PDF</a>
              {user?.role !== 'admin' && (
                <button className="btn outline" onClick={() => (user ? toggleFavorite(book._id) : nav('/login'))}>
                  {saved ? 'Saved to My Library' : 'Save to My Library'}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div className="container page">
        <h2 id="reader-title">Read online</h2>
        <iframe id="reader" className="reader" title={`Reading ${book.title}`} src={fileUrl(book.fileUrl)} />
      </div>
    </article>
  );
}

import { Link } from 'react-router-dom';
import Cover from './Cover.jsx';

export default function BookCard({ book }) {
  return (
    <Link to={`/books/${book._id}`} className="card">
      <div className="cover">
        <Cover book={book} />
      </div>
      <h3>{book.title}</h3>
      <p>{book.author}</p>
    </Link>
  );
}

import { fileUrl } from '../api.js';
import { spineColor } from '../utils.js';

// Uploaded cover if there is one, otherwise a generated cover from the title.
export default function Cover({ book }) {
  if (book.coverUrl) return <img src={fileUrl(book.coverUrl)} alt={`Cover of ${book.title}`} loading="lazy" />;
  return (
    <div className="cover-fallback" style={{ '--c': spineColor(book.title) }}>
      <span>{book.title}</span>
      <small>{book.author}</small>
    </div>
  );
}

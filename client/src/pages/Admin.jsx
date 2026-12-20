import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import BulkUpload from '../components/BulkUpload.jsx';
import ThoughtsAdmin from '../components/ThoughtsAdmin.jsx';

const empty = { title: '', author: '', description: '', category: '' };

export default function Admin() {
  const [books, setBooks] = useState([]);
  const [cats, setCats] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [newCat, setNewCat] = useState('');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();
  const coverRef = useRef();

  const load = () => {
    api('/books').then(setBooks).catch((e) => flash('error', e.message));
    api('/categories').then(setCats).catch((e) => flash('error', e.message));
  };
  useEffect(load, []);

  const flash = (type, text) => setMsg({ type, text });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const reset = () => {
    setForm(empty);
    setEditing(null);
    if (fileRef.current) fileRef.current.value = '';
    if (coverRef.current) coverRef.current.value = '';
  };

  const saveBook = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    if (fileRef.current.files[0]) fd.append('file', fileRef.current.files[0]);
    if (coverRef.current.files[0]) fd.append('cover', coverRef.current.files[0]);
    setBusy(true);
    try {
      await api(editing ? `/books/${editing}` : '/books', { method: editing ? 'PUT' : 'POST', body: fd });
      flash('ok', editing ? 'Book updated' : 'Book added');
      reset();
      load();
    } catch (err) {
      flash('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (b) => {
    setEditing(b._id);
    setForm({ title: b.title, author: b.author, description: b.description || '', category: b.category?._id || '' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const del = async (b) => {
    if (!confirm(`Delete "${b.title}"? This also removes its files.`)) return;
    try {
      await api(`/books/${b._id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      flash('error', err.message);
    }
  };

  const addCat = async (e) => {
    e.preventDefault();
    try {
      await api('/categories', { method: 'POST', body: { name: newCat } });
      setNewCat('');
      load();
    } catch (err) {
      flash('error', err.message);
    }
  };

  const delCat = async (c) => {
    try {
      await api(`/categories/${c._id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      flash('error', err.message);
    }
  };

  return (
    <>
      <h1>Dashboard</h1>
      <div className="stats">
        <div><strong>{books.length}</strong><span>books</span></div>
        <div><strong>{cats.length}</strong><span>sections</span></div>
      </div>
      {msg.text && <p className={msg.type === 'error' ? 'error' : 'ok'}>{msg.text}</p>}

      <section className="panel">
        <h2>Sections (categories)</h2>
        <div className="chips">
          {cats.map((c) => (
            <span key={c._id} className="chip on">
              {c.name} <span className="count">{c.bookCount}</span>
              <button className="x" onClick={() => delCat(c)} title="Delete section">×</button>
            </span>
          ))}
        </div>
        <form className="row" onSubmit={addCat}>
          <input placeholder="New section name, e.g. Fiction" value={newCat} onChange={(e) => setNewCat(e.target.value)} required />
          <button className="btn small">Add section</button>
        </form>
      </section>

      <ThoughtsAdmin />

      <section className="panel">
        <h2>{editing ? 'Edit book' : 'Add a book'}</h2>
        <form className="form-grid" onSubmit={saveBook}>
          <label>Title<input value={form.title} onChange={set('title')} required /></label>
          <label>Author<input value={form.author} onChange={set('author')} required /></label>
          <label>
            Section
            <select value={form.category} onChange={set('category')} required>
              <option value="">Select a section…</option>
              {cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label>Cover image (optional)<input type="file" accept="image/png,image/jpeg,image/webp" ref={coverRef} /></label>
          <label className="wide">Description<textarea rows={3} value={form.description} onChange={set('description')} /></label>
          <label className="wide">
            Book PDF {editing && <span className="muted">(leave empty to keep current file)</span>}
            <input type="file" accept="application/pdf" ref={fileRef} required={!editing} />
          </label>
          <div className="row wide">
            <button className="btn" disabled={busy}>{busy ? 'Uploading…' : editing ? 'Save changes' : 'Add book'}</button>
            {editing && <button type="button" className="btn ghost" onClick={reset}>Cancel</button>}
          </div>
        </form>
      </section>

      <BulkUpload cats={cats} onDone={load} />

      <section className="panel">
        <h2>All books ({books.length})</h2>
        {books.length === 0 && <p className="muted">No books yet.</p>}
        <table>
          <thead>
            <tr><th>Title</th><th>Author</th><th>Section</th><th></th></tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b._id}>
                <td><Link to={`/books/${b._id}`}>{b.title}</Link></td>
                <td>{b.author}</td>
                <td>{b.category?.name}</td>
                <td className="actions">
                  <button className="btn small ghost" onClick={() => startEdit(b)}>Edit</button>
                  <button className="btn small danger" onClick={() => del(b)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

import { useRef, useState } from 'react';
import { api } from '../api.js';

const MAX_BYTES = 50 * 1024 * 1024;
const titleFrom = (name) => name.replace(/\.pdf$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();

// Admin panel: drop many PDFs, check titles/authors/sections, upload them one after another.
export default function BulkUpload({ cats, onDone }) {
  const [rows, setRows] = useState([]);
  const [section, setSection] = useState('');
  const [author, setAuthor] = useState('');
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState('');
  const [drag, setDrag] = useState(false);
  const input = useRef(null);
  const nextId = useRef(1);

  const patch = (id, change) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...change } : r)));

  const addFiles = (list) => {
    const all = [...list];
    const pdfs = all.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    setNote(pdfs.length < all.length ? `${all.length - pdfs.length} file(s) were skipped because they are not PDFs.` : '');
    setRows((rs) => [
      ...rs,
      ...pdfs.map((file) => ({
        id: nextId.current++,
        file,
        title: titleFrom(file.name),
        author: '',
        category: '',
        tooBig: file.size > MAX_BYTES,
        status: file.size > MAX_BYTES ? 'error' : 'ready',
        error: file.size > MAX_BYTES ? 'Larger than 50 MB' : '',
      })),
    ]);
    if (input.current) input.current.value = '';
  };

  const start = async () => {
    const todo = rows.filter((r) => !r.tooBig && (r.status === 'ready' || r.status === 'error'));
    if (todo.length === 0) return;
    if (todo.some((r) => !(r.category || section))) {
      setNote('Choose a section for all books, or for each book that has none.');
      return;
    }
    setNote('');
    setRunning(true);
    for (const r of todo) {
      patch(r.id, { status: 'uploading', error: '' });
      const fd = new FormData();
      fd.append('title', r.title.trim() || titleFrom(r.file.name));
      fd.append('author', (r.author || author).trim() || 'Unknown');
      fd.append('category', r.category || section);
      fd.append('file', r.file);
      try {
        await api('/books', { method: 'POST', body: fd });
        patch(r.id, { status: 'done' });
      } catch (e) {
        patch(r.id, { status: 'error', error: e.message });
      }
    }
    setRunning(false);
    onDone();
  };

  const count = (s) => rows.filter((r) => r.status === s).length;
  const pending = rows.filter((r) => !r.tooBig && (r.status === 'ready' || r.status === 'error')).length;

  return (
    <section className="panel">
      <h2>Add many books at once</h2>
      <p className="muted">Drop PDF files here. The title comes from each file name, and you can fix it before uploading.</p>

      <div
        className={`dropzone ${drag ? 'over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!running) addFiles(e.dataTransfer.files); }}
      >
        <p>Drag PDF files here, or</p>
        <button type="button" className="btn small ghost" disabled={running} onClick={() => input.current.click()}>
          Choose files
        </button>
        <input ref={input} type="file" accept="application/pdf" multiple hidden onChange={(e) => addFiles(e.target.files)} />
      </div>

      {note && <p className="error" role="alert">{note}</p>}

      {rows.length > 0 && (
        <>
          <div className="form-grid bulk-defaults">
            <label>
              Section for all books
              <select value={section} onChange={(e) => setSection(e.target.value)} disabled={running}>
                <option value="">Select a section…</option>
                {cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </label>
            <label>
              Author for all books (optional)
              <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Unknown" disabled={running} />
            </label>
          </div>

          <div className="table-scroll">
            <table className="bulk-table">
              <thead>
                <tr><th>Title</th><th>Author</th><th>Section</th><th>Status</th><th></th></tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const locked = running || r.status === 'done' || r.status === 'uploading';
                  return (
                    <tr key={r.id}>
                      <td><input value={r.title} onChange={(e) => patch(r.id, { title: e.target.value })} disabled={locked} aria-label="Title" /></td>
                      <td><input value={r.author} onChange={(e) => patch(r.id, { author: e.target.value })} placeholder={author || 'Unknown'} disabled={locked} aria-label="Author" /></td>
                      <td>
                        <select value={r.category} onChange={(e) => patch(r.id, { category: e.target.value })} disabled={locked} aria-label="Section">
                          <option value="">{section ? 'Same as above' : 'Select…'}</option>
                          {cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                        </select>
                      </td>
                      <td className={`status ${r.status}`}>
                        {r.status === 'ready' && 'Ready'}
                        {r.status === 'uploading' && 'Uploading…'}
                        {r.status === 'done' && 'Added'}
                        {r.status === 'error' && <span title={r.error}>{r.error || 'Failed'}</span>}
                      </td>
                      <td>
                        {!locked && (
                          <button type="button" className="chip-x" aria-label="Remove from list" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}>×</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="row">
            <button type="button" className="btn primary" onClick={start} disabled={running || pending === 0}>
              {running ? `Uploading… (${count('done')} of ${rows.length - count('error')})` : count('error') > 0 && pending > 0 && count('done') > 0 ? `Retry ${pending} failed` : `Upload ${pending} ${pending === 1 ? 'book' : 'books'}`}
            </button>
            <button type="button" className="btn ghost" disabled={running} onClick={() => setRows((rs) => rs.filter((r) => r.status !== 'done'))}>
              Clear finished
            </button>
            <button type="button" className="btn ghost" disabled={running} onClick={() => { setRows([]); setNote(''); }}>
              Clear all
            </button>
            {!running && count('done') > 0 && <span className="ok">{count('done')} added{count('error') ? `, ${count('error')} failed` : ''}</span>}
          </div>
        </>
      )}
    </section>
  );
}

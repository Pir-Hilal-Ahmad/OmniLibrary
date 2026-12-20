import { useEffect, useState } from 'react';
import { api } from '../api.js';

const MAX = 280;

// Admin panel for the "Thought of the day" running text.
export default function ThoughtsAdmin() {
  const [list, setList] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api('/thoughts/all').then(setList).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const add = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/thoughts', { method: 'POST', body: { text } });
      setText('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (t) => {
    try {
      await api(`/thoughts/${t._id}`, { method: 'PATCH', body: { active: !t.active } });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const remove = async (t) => {
    if (!confirm('Delete this thought?')) return;
    try {
      await api(`/thoughts/${t._id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const shown = list.filter((t) => t.active).length;

  return (
    <section className="panel">
      <h2>Thought of the day</h2>
      <p className="muted">
        Add interesting facts. The newest 15 visible ones scroll across the home page. Hide a thought to take it off the page without deleting it.
      </p>
      <form onSubmit={add}>
        <label>
          New thought
          <textarea
            rows={2}
            maxLength={MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Honey never spoils. Archaeologists have found edible honey in 3,000-year-old tombs."
            required
          />
        </label>
        <div className="row">
          <button className="btn" disabled={busy || !text.trim()}>{busy ? 'Adding…' : 'Add thought'}</button>
          <span className="muted small-text">{text.length}/{MAX}</span>
        </div>
      </form>
      {error && <p className="error" role="alert">{error}</p>}

      {list.length > 0 && (
        <>
          <h3 className="thought-count">{list.length} {list.length === 1 ? 'thought' : 'thoughts'} ({shown} showing)</h3>
          <ul className="thought-list">
            {list.map((t) => (
              <li key={t._id} className={t.active ? '' : 'hidden-thought'}>
                <span>{t.text}</span>
                <span className="thought-actions">
                  <button type="button" className="btn small ghost" onClick={() => toggle(t)}>{t.active ? 'Hide' : 'Show'}</button>
                  <button type="button" className="btn small danger" onClick={() => remove(t)}>Delete</button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

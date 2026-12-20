import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, setPass, hasValidPass } from '../api.js';

export const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY || '';
const DELAY_MS = 30 * 1000; // how long after opening the site the check appears
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise = null;
function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('missing')));
      s.onerror = () => reject(new Error('blocked'));
      document.head.appendChild(s);
    }).catch((e) => {
      scriptPromise = null; // allow another try
      throw e;
    });
  }
  return scriptPromise;
}

// Asks visitors to confirm they're human 30 seconds after they open the site (once every 24 hours),
// and straight away if the server asks for it (sign up, log in, forgot password).
export default function HumanCheck() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | ready | checking | error
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const boxRef = useRef(null);
  const widgetRef = useRef(null);
  const dialogRef = useRef(null);

  // Start the 30-second timer, and listen for "check now" requests from the API helper.
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return undefined;
    const show = () => { if (!hasValidPass()) setOpen(true); };
    const timer = hasValidPass() ? null : setTimeout(show, DELAY_MS);
    const onNow = () => setOpen(true);
    window.addEventListener('omnishelf:captcha', onNow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('omnishelf:captcha', onNow);
    };
  }, []);

  const verify = useCallback(async (token) => {
    setStatus('checking');
    try {
      const { pass } = await api('/captcha/verify', { method: 'POST', body: { token } });
      if (pass) setPass(pass);
      window.dispatchEvent(new Event('omnishelf:human'));
      setOpen(false);
    } catch (e) {
      setStatus('error');
      setMessage(e.message);
      if (window.turnstile && widgetRef.current != null) window.turnstile.reset(widgetRef.current);
    }
  }, []);

  // Draw the widget while the pop-up is open.
  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setStatus('loading');
    setMessage('');
    loadTurnstile()
      .then((ts) => {
        if (cancelled || !boxRef.current) return;
        boxRef.current.innerHTML = '';
        widgetRef.current = ts.render(boxRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          callback: verify,
          'expired-callback': () => { setStatus('ready'); setMessage(''); },
          'error-callback': () => { setStatus('error'); setMessage('The check had a problem. Try again.'); },
        });
        setStatus('ready');
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('error');
        setMessage("The check couldn't load. Turn off any ad blocker for this site and try again.");
      });
    return () => {
      cancelled = true;
      if (window.turnstile && widgetRef.current != null) {
        try { window.turnstile.remove(widgetRef.current); } catch { /* already gone */ }
      }
      widgetRef.current = null;
    };
  }, [open, attempt, verify]);

  // While open: freeze the page behind it, keep keyboard focus inside, move focus to the pop-up.
  useEffect(() => {
    if (!open) return undefined;
    const root = document.getElementById('root');
    const prev = document.activeElement;
    if (root) root.inert = true;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      if (root) root.inert = false;
      document.body.style.overflow = '';
      if (prev && prev.focus) prev.focus();
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="human-overlay">
      <div className="human-box" role="dialog" aria-modal="true" aria-labelledby="human-title" tabIndex={-1} ref={dialogRef}>
        <h2 id="human-title">Confirm you're human</h2>
        <p className="muted">This keeps bots out of the library. It takes a few seconds.</p>
        <div className="human-widget" ref={boxRef} />
        <p className="human-status" role="status" aria-live="polite">
          {status === 'loading' && 'Loading the check…'}
          {status === 'checking' && 'Checking…'}
          {status === 'error' && <span className="error">{message}</span>}
        </p>
        {status === 'error' && (
          <button type="button" className="btn primary small" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}

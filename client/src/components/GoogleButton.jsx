import { useEffect, useRef, useState } from 'react';

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

let scriptPromise = null;
function loadGoogle() {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error('Google script failed to load'));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

// Google's own "Continue with Google" button. Calls onCredential(idToken) after the person picks an account.
// Shows nothing if VITE_GOOGLE_CLIENT_ID is not set.
export default function GoogleButton({ onCredential, text = 'continue_with' }) {
  const box = useRef(null);
  const latest = useRef(onCredential);
  latest.current = onCredential;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let alive = true;
    loadGoogle()
      .then(() => {
        if (!alive || !box.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (r) => latest.current(r.credential),
        });
        window.google.accounts.id.renderButton(box.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text,
          width: Math.min(400, box.current.offsetWidth || 320),
        });
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [text]);

  if (!GOOGLE_CLIENT_ID) return null;
  return (
    <>
      <div ref={box} className="google-btn" />
      {failed && <p className="muted small-text">Google sign-in couldn't load. Check your internet connection and refresh.</p>}
    </>
  );
}

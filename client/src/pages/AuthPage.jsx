import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import GoogleButton, { GOOGLE_CLIENT_ID } from '../components/GoogleButton.jsx';

// One page for all four screens: reader/admin x log in/sign up.
// Reader sign-up has a second step where the person enters the code we email them.
export default function AuthPage({ mode, role }) {
  const { authenticate } = useAuth();
  const nav = useNavigate();
  const isAdmin = role === 'admin';
  const isSignup = mode === 'signup';
  const needsCode = isSignup && !isAdmin;

  const [step, setStep] = useState('form'); // 'form' | 'code'
  const [form, setForm] = useState({ name: '', email: '', password: '', adminCode: '' });
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const run = async (fn) => {
    setError('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async () => {
    const d = await api('/auth/signup/request-otp', {
      method: 'POST',
      body: { name: form.name, email: form.email, password: form.password },
    });
    setCooldown(d.resendInSeconds || 60);
    setStep('code');
  };

  const submitForm = (e) => {
    e.preventDefault();
    if (needsCode) return run(sendCode);
    return run(async () => {
      await authenticate(`/auth/${isAdmin ? 'admin/' : ''}${mode}`, form);
      nav(isAdmin ? '/admin' : '/');
    });
  };

  const submitCode = (e) => {
    e.preventDefault();
    run(async () => {
      await authenticate('/auth/signup/verify-otp', { email: form.email, otp });
      nav('/');
    });
  };

  const resend = () =>
    run(async () => {
      await sendCode();
      setOtp('');
    });

  const google = (credential) =>
    run(async () => {
      await authenticate('/auth/google', { credential });
      nav('/');
    });

  const other = isSignup ? 'login' : 'signup';
  const base = isAdmin ? '/admin' : '';

  const side = (
    <aside className="auth-side">
      <h2>{isAdmin ? 'Keep the shelves in order.' : 'Your reading list, saved.'}</h2>
      <p>
        {isAdmin
          ? 'Add books, organise sections and keep the collection up to date.'
          : 'Save books to My Library and pick up where you left off, on any device.'}
      </p>
    </aside>
  );

  if (step === 'code') {
    return (
      <div className="auth-wrap">
        {side}
        <form className="auth" onSubmit={submitCode}>
          <h1>Check your email</h1>
          <p className="muted">
            We sent a 6-digit code to <strong>{form.email}</strong>. It expires in 10 minutes.
          </p>
          <label>
            Verification code
            <input
              className="otp-input"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              maxLength={6}
              autoFocus
              required
            />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy || otp.length !== 6}>
            {busy ? 'Please wait…' : 'Verify and create account'}
          </button>
          <p className="muted">
            Didn't get it? Check your spam folder, or{' '}
            <button type="button" className="link-btn" onClick={resend} disabled={busy || cooldown > 0}>
              {cooldown > 0 ? `resend in ${cooldown}s` : 'send a new code'}
            </button>
            .
          </p>
          <p className="muted small-text">
            <button type="button" className="link-btn" onClick={() => { setStep('form'); setError(''); setOtp(''); }}>
              Use a different email
            </button>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="auth-wrap">
      {side}
      <form className="auth" onSubmit={submitForm}>
        <h1>{isAdmin ? (isSignup ? 'Admin sign up' : 'Admin log in') : isSignup ? 'Sign up' : 'Log in'}</h1>

        {!isAdmin && GOOGLE_CLIENT_ID && (
          <>
            <GoogleButton onCredential={google} text={isSignup ? 'signup_with' : 'signin_with'} />
            <div className="divider"><span>or use your email</span></div>
          </>
        )}

        {isSignup && (
          <label>
            Name
            <input value={form.name} onChange={set('name')} autoComplete="name" required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={form.email} onChange={set('email')} autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            minLength={6}
            value={form.password}
            onChange={set('password')}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            required
          />
        </label>
        {!isSignup && (
          <p className="forgot-link"><Link to="/forgot-password">Forgot password?</Link></p>
        )}
        {isAdmin && isSignup && (
          <label>
            Admin code
            <input type="password" value={form.adminCode} onChange={set('adminCode')} required />
          </label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? 'Please wait…' : needsCode ? 'Send verification code' : isSignup ? 'Create account' : 'Log in'}
        </button>
        <p className="muted">
          {isSignup ? 'Already have an account? ' : 'New here? '}
          <Link to={`${base}/${other}`}>{isSignup ? 'Log in' : 'Sign up'}</Link>
        </p>
        <p className="muted small-text">
          {isAdmin ? <Link to="/login">I'm a reader</Link> : <Link to="/admin/login">I'm an admin</Link>}
        </p>
      </form>
    </div>
  );
}

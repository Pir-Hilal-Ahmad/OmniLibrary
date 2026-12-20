import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

// Reset a forgotten password with a code sent by email. Works for readers and admins.
export default function ForgotPassword() {
  const [step, setStep] = useState('email'); // 'email' | 'reset' | 'done'
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [role, setRole] = useState('user');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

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
    const d = await api('/auth/password/forgot', { method: 'POST', body: { email } });
    setCooldown(d.resendInSeconds || 60);
    setStep('reset');
  };

  const submitEmail = (e) => {
    e.preventDefault();
    run(sendCode);
  };

  const submitReset = (e) => {
    e.preventDefault();
    if (password !== confirm) return setError("The two passwords don't match");
    run(async () => {
      const d = await api('/auth/password/reset', { method: 'POST', body: { email, otp, password } });
      setRole(d.role);
      setStep('done');
    });
  };

  const side = (
    <aside className="auth-side">
      <h2>Back on the shelf in a minute.</h2>
      <p>We'll email you a 6-digit code so you can choose a new password.</p>
    </aside>
  );

  if (step === 'done') {
    return (
      <div className="auth-wrap">
        {side}
        <div className="auth">
          <h1>Password updated</h1>
          <p className="muted">You can now log in with your new password. Any device that was logged in has been logged out.</p>
          <Link className="btn primary" to={role === 'admin' ? '/admin/login' : '/login'}>Log in</Link>
        </div>
      </div>
    );
  }

  if (step === 'reset') {
    return (
      <div className="auth-wrap">
        {side}
        <form className="auth" onSubmit={submitReset}>
          <h1>Check your email</h1>
          <p className="muted">
            If an account exists for <strong>{email}</strong>, we sent a 6-digit code. It expires in 10 minutes.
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
          <label>
            New password
            <input type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          </label>
          <label>
            Confirm new password
            <input type="password" minLength={6} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy || otp.length !== 6}>
            {busy ? 'Please wait…' : 'Update password'}
          </button>
          <p className="muted">
            Didn't get it? Check your spam folder, or{' '}
            <button type="button" className="link-btn" disabled={busy || cooldown > 0} onClick={() => run(async () => { await sendCode(); setOtp(''); })}>
              {cooldown > 0 ? `resend in ${cooldown}s` : 'send a new code'}
            </button>
            .
          </p>
          <p className="muted small-text">
            <button type="button" className="link-btn" onClick={() => { setStep('email'); setError(''); setOtp(''); }}>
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
      <form className="auth" onSubmit={submitEmail}>
        <h1>Reset your password</h1>
        <p className="muted">Enter the email you signed up with and we'll send you a code.</p>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" autoFocus required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Send code'}</button>
        <p className="muted small-text"><Link to="/login">Back to log in</Link></p>
      </form>
    </div>
  );
}

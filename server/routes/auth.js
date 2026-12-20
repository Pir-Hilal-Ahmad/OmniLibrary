const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const PendingSignup = require('../models/PendingSignup');
const PasswordReset = require('../models/PasswordReset');
const { requireAuth } = require('../middleware/auth');
const { requireHuman } = require('../middleware/human');
const { sendOtp } = require('../mailer');

const OTP_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 5;

const sign = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  favorites: (u.favorites || []).map(String),
});

const fail = (res, status, message) => res.status(status).json({ message });
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const hashOtp = (email, otp) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${email}:${otp}`).digest('hex');
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// ---------- Reader sign-up with an emailed code ----------

// Step 1: check the details, email a 6-digit code
router.post('/signup/request-otp', requireHuman, async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    if (!name) return fail(res, 400, 'Enter your name');
    if (!validEmail(email)) return fail(res, 400, 'Enter a valid email address');
    if (password.length < 6) return fail(res, 400, 'Password must be at least 6 characters');
    if (await User.findOne({ email })) return fail(res, 409, 'An account with this email already exists. Log in instead.');

    const existing = await PendingSignup.findOne({ email });
    if (existing) {
      const wait = RESEND_COOLDOWN_MS - (Date.now() - new Date(existing.lastSentAt).getTime());
      if (wait > 0) return fail(res, 429, `Please wait ${Math.ceil(wait / 1000)} seconds before asking for a new code`);
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    await PendingSignup.findOneAndUpdate(
      { email },
      {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 10),
        otpHash: hashOtp(email, otp),
        attempts: 0,
        lastSentAt: new Date(),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
      { upsert: true, new: true }
    );
    try {
      await sendOtp(email, name, otp);
    } catch (e) {
      await PendingSignup.deleteOne({ email }); // so the person can try again straight away
      throw e;
    }
    res.json({ ok: true, email, resendInSeconds: RESEND_COOLDOWN_MS / 1000 });
  } catch (e) {
    next(e);
  }
});

// Step 2: check the code, create the account, log in
router.post('/signup/verify-otp', async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    if (!email || !/^\d{6}$/.test(otp)) return fail(res, 400, 'Enter the 6-digit code from your email');

    const pending = await PendingSignup.findOne({ email });
    if (!pending || new Date(pending.expiresAt) < new Date()) return fail(res, 400, 'This code has expired. Request a new one.');
    if (pending.attempts >= MAX_ATTEMPTS) {
      await PendingSignup.deleteOne({ email });
      return fail(res, 429, 'Too many wrong attempts. Request a new code.');
    }
    if (!sameHash(hashOtp(email, otp), pending.otpHash)) {
      await PendingSignup.updateOne({ email }, { $inc: { attempts: 1 } });
      return fail(res, 400, 'That code is incorrect');
    }
    if (await User.findOne({ email })) {
      await PendingSignup.deleteOne({ email });
      return fail(res, 409, 'An account with this email already exists. Log in instead.');
    }

    const user = await User.create({ name: pending.name, email, password: pending.passwordHash, role: 'user', emailVerified: true });
    await PendingSignup.deleteOne({ email });
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (e) {
    if (e.code === 11000) return fail(res, 409, 'An account with this email already exists. Log in instead.');
    next(e);
  }
});

// ---------- Continue with Google (readers only) ----------
const googleClient = new OAuth2Client();

router.post('/google', async (req, res, next) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return fail(res, 503, 'Google sign-in is not set up on the server');
    const credential = req.body.credential;
    if (!credential) return fail(res, 400, 'Missing Google credential');

    let payload;
    try {
      const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
      payload = ticket.getPayload();
    } catch {
      return fail(res, 401, 'Google sign-in failed. Please try again.');
    }
    if (!payload?.email || !payload.email_verified) return fail(res, 401, 'Your Google email address is not verified');

    const email = payload.email.toLowerCase();
    let user = await User.findOne({ email });

    if (user) {
      if (user.role !== 'user') return fail(res, 403, 'This email belongs to an admin account. Use the admin log in.');
      if (!user.emailVerified || !user.googleId) {
        // Google has proven who owns this email. If the account was never verified, anyone who
        // registered it earlier no longer gets in with their password.
        if (!user.emailVerified) user.password = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
        user.googleId = payload.sub;
        user.emailVerified = true;
        await user.save();
      }
    } else {
      user = await User.create({
        name: payload.name || email.split('@')[0],
        email,
        password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10), // unused: they sign in with Google
        role: 'user',
        googleId: payload.sub,
        emailVerified: true,
      });
    }
    res.json({ token: sign(user), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

// ---------- Forgot password (readers and admins) ----------

// Step 1: email a 6-digit code. The answer is the same whether or not the account exists,
// so nobody can use this form to find out who has an account.
router.post('/password/forgot', requireHuman, async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    if (!validEmail(email)) return fail(res, 400, 'Enter a valid email address');
    const reply = { ok: true, resendInSeconds: RESEND_COOLDOWN_MS / 1000 };

    const user = await User.findOne({ email });
    if (!user) return res.json(reply);

    const existing = await PasswordReset.findOne({ email });
    if (existing && Date.now() - new Date(existing.lastSentAt).getTime() < RESEND_COOLDOWN_MS) return res.json(reply);

    const otp = String(crypto.randomInt(100000, 1000000));
    await PasswordReset.findOneAndUpdate(
      { email },
      {
        email,
        otpHash: hashOtp(`reset:${email}`, otp),
        attempts: 0,
        lastSentAt: new Date(),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
      { upsert: true, new: true }
    );
    try {
      await sendOtp(email, user.name, otp, 'reset');
    } catch (e) {
      await PasswordReset.deleteOne({ email });
      throw e;
    }
    res.json(reply);
  } catch (e) {
    next(e);
  }
});

// Step 2: check the code and set the new password. Every device is logged out.
router.post('/password/reset', async (req, res, next) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    const password = req.body.password || '';
    if (!validEmail(email) || !/^\d{6}$/.test(otp)) return fail(res, 400, 'Enter the 6-digit code from your email');
    if (password.length < 6) return fail(res, 400, 'Password must be at least 6 characters');

    const invalid = 'This code has expired or is not valid. Request a new one.';
    const rec = await PasswordReset.findOne({ email });
    if (!rec || new Date(rec.expiresAt) < new Date()) return fail(res, 400, invalid);
    if (rec.attempts >= MAX_ATTEMPTS) {
      await PasswordReset.deleteOne({ email });
      return fail(res, 429, 'Too many wrong attempts. Request a new code.');
    }
    if (!sameHash(hashOtp(`reset:${email}`, otp), rec.otpHash)) {
      await PasswordReset.updateOne({ email }, { $inc: { attempts: 1 } });
      return fail(res, 400, 'That code is incorrect');
    }
    const user = await User.findOne({ email });
    if (!user) {
      await PasswordReset.deleteOne({ email });
      return fail(res, 400, invalid);
    }

    user.password = await bcrypt.hash(password, 10);
    user.emailVerified = true; // they just proved they own this email
    user.passwordChangedAt = new Date();
    await user.save();
    await PasswordReset.deleteOne({ email });
    res.json({ ok: true, role: user.role });
  } catch (e) {
    next(e);
  }
});

// ---------- Log in (readers and admins) ----------
async function login(req, res, role) {
  const { email, password } = req.body;
  const user = await User.findOne({ email: (email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(password || '', user.password)) || user.role !== role)
    return fail(res, 401, 'Invalid email or password');
  res.json({ token: sign(user), user: publicUser(user) });
}
router.post('/login', requireHuman, (req, res, next) => login(req, res, 'user').catch(next));
router.post('/admin/login', requireHuman, (req, res, next) => login(req, res, 'admin').catch(next));

// ---------- Admin sign-up (needs the secret admin code, no email code) ----------
router.post('/admin/signup', async (req, res, next) => {
  try {
    const code = process.env.ADMIN_SIGNUP_CODE;
    if (!code || req.body.adminCode !== code) return fail(res, 403, 'Invalid admin code');
    const name = (req.body.name || '').trim();
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password || '';
    if (!name || !validEmail(email)) return fail(res, 400, 'Name and a valid email are required');
    if (password.length < 6) return fail(res, 400, 'Password must be at least 6 characters');
    if (await User.findOne({ email })) return fail(res, 409, 'An account with this email already exists');
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10), role: 'admin' });
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (e) {
    next(e);
  }
});

router.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;

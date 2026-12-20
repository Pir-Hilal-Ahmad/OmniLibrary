// Human check with Cloudflare Turnstile.
// The browser solves the check and sends us a token. We confirm it with Cloudflare
// (server side, with the secret key) and hand back a short "human pass" that the
// browser attaches to later requests.
//
// Turned off automatically when TURNSTILE_SECRET_KEY is empty, so local development works unchanged.
const jwt = require('jsonwebtoken');

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const PASS_TTL = '24h';

const enabled = () => !!process.env.TURNSTILE_SECRET_KEY;

// Asks Cloudflare if the token is real. Returns true or false; throws a 502 if Cloudflare can't be reached.
async function verifyToken(token, ip) {
  if (!token || typeof token !== 'string' || token.length > 4096) return false;
  const body = new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: token });
  if (ip) body.append('remoteip', ip);
  let data;
  try {
    const res = await fetch(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) });
    data = await res.json();
  } catch (e) {
    console.error('Turnstile siteverify failed:', e.message);
    const err = new Error("We couldn't run the check right now. Please try again in a moment.");
    err.status = 502;
    throw err;
  }
  return data.success === true;
}

const issuePass = () => jwt.sign({ human: true }, process.env.JWT_SECRET, { expiresIn: PASS_TTL });

const validPass = (pass) => {
  if (!pass) return false;
  try {
    return jwt.verify(pass, process.env.JWT_SECRET).human === true;
  } catch {
    return false;
  }
};

module.exports = { enabled, verifyToken, issuePass, validPass };

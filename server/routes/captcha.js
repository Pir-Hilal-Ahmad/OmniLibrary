const router = require('express').Router();
const captcha = require('../captcha');

// The browser sends the token it got from the Turnstile widget; we check it and return a 24-hour pass.
router.post('/verify', async (req, res, next) => {
  try {
    if (!captcha.enabled()) return res.json({ pass: null, enabled: false });
    const ok = await captcha.verifyToken(req.body && req.body.token, req.ip);
    if (!ok) return res.status(400).json({ message: "The check didn't pass. Please try again." });
    res.json({ pass: captcha.issuePass(), enabled: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;

const captcha = require('../captcha');

// Blocks a request unless the browser carries a valid human pass (header X-Human-Pass).
// Does nothing when the human check is not configured.
function requireHuman(req, res, next) {
  if (!captcha.enabled()) return next();
  if (captcha.validPass(req.get('X-Human-Pass'))) return next();
  res.status(403).json({
    code: 'captcha_required',
    message: "Please confirm you're human, then try again.",
  });
}

module.exports = { requireHuman };

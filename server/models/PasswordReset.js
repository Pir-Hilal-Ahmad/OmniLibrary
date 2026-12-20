const mongoose = require('mongoose');

// A password reset waiting for its emailed code. MongoDB deletes it automatically after expiresAt.
const resetSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  otpHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

module.exports = mongoose.model('PasswordReset', resetSchema);

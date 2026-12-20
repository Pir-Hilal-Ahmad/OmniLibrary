const mongoose = require('mongoose');

// One "thought of the day" / interesting fact shown in the running text on the home page.
const thoughtSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 280 },
    active: { type: Boolean, default: true },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Thought', thoughtSchema);

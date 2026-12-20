const router = require('express').Router();
const Thought = require('../models/Thought');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const SHOW_ON_HOME = 15;

// Public: the newest visible thoughts for the running text
router.get('/', async (req, res, next) => {
  try {
    res.json(await Thought.find({ active: true }).sort('-createdAt').limit(SHOW_ON_HOME).select('text createdAt'));
  } catch (e) {
    next(e);
  }
});

// Admin: everything, including hidden ones
router.get('/all', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    res.json(await Thought.find().sort('-createdAt'));
  } catch (e) {
    next(e);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const text = (req.body.text || '').replace(/\s+/g, ' ').trim();
    if (!text) return res.status(400).json({ message: 'Write the thought first' });
    if (text.length > 280) return res.status(400).json({ message: 'Keep it under 280 characters' });
    res.status(201).json(await Thought.create({ text, addedBy: req.user._id }));
  } catch (e) {
    next(e);
  }
});

// Admin: show or hide a thought
router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const t = await Thought.findById(req.params.id);
    if (!t) return res.status(404).json({ message: 'Thought not found' });
    t.active = !!req.body.active;
    await t.save();
    res.json(t);
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    await Thought.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;

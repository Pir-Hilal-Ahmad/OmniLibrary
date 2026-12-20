const router = require('express').Router();
const Category = require('../models/Category');
const Book = require('../models/Book');
const { requireAuth, requireAdmin } = require('../middleware/auth');

router.get('/', async (req, res, next) => {
  try {
    const cats = await Category.find().sort('name').lean();
    const counts = await Book.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json(cats.map((c) => ({ ...c, bookCount: map[String(c._id)] || 0 })));
  } catch (e) {
    next(e);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const name = (req.body.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Category name is required' });
    if (await Category.findOne({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }))
      return res.status(409).json({ message: 'Category already exists' });
    res.status(201).json(await Category.create({ name }));
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    if (await Book.exists({ category: req.params.id }))
      return res.status(400).json({ message: 'Move or delete the books in this category first' });
    await Category.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;

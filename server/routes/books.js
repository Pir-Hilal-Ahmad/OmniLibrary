const router = require('express').Router();
const Book = require('../models/Book');
const User = require('../models/User');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const upload = require('../middleware/upload');
const storage = require('../storage');

// Public: list / search / filter by category
router.get('/', async (req, res, next) => {
  try {
    const { q, category } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: rx }, { author: rx }];
    }
    res.json(await Book.find(filter).populate('category', 'name').sort('-createdAt'));
  } catch (e) {
    next(e);
  }
});

// Logged-in user: favourite books ("My Library")
router.get('/mine/favorites', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate({
      path: 'favorites',
      populate: { path: 'category', select: 'name' },
    });
    res.json(user.favorites);
  } catch (e) {
    next(e);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id).populate('category', 'name');
    if (!book) return res.status(404).json({ message: 'Book not found' });
    res.json(book);
  } catch (e) {
    next(e);
  }
});

router.post('/:id/favorite', requireAuth, async (req, res, next) => {
  try {
    const user = req.user;
    const id = req.params.id;
    const has = user.favorites.some((f) => String(f) === id);
    user.favorites = has ? user.favorites.filter((f) => String(f) !== id) : [...user.favorites, id];
    await user.save();
    res.json({ favorites: user.favorites.map(String) });
  } catch (e) {
    next(e);
  }
});

// Admin: add / edit / delete
router.post('/', requireAuth, requireAdmin, upload, async (req, res, next) => {
  try {
    const { title, author, description, category } = req.body;
    const file = req.files?.file?.[0];
    const cover = req.files?.cover?.[0];
    if (!title || !author || !category || !file)
      return res.status(400).json({ message: 'Title, author, category and a PDF file are required' });

    const fileUrl = await storage.save(file, 'books');
    const coverUrl = cover ? await storage.save(cover, 'covers') : '';
    try {
      const book = await Book.create({ title, author, description, category, fileUrl, coverUrl, addedBy: req.user._id });
      res.status(201).json(await book.populate('category', 'name'));
    } catch (e) {
      await storage.remove(fileUrl);
      await storage.remove(coverUrl);
      throw e;
    }
  } catch (e) {
    next(e);
  }
});

router.put('/:id', requireAuth, requireAdmin, upload, async (req, res, next) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: 'Book not found' });
    ['title', 'author', 'description', 'category'].forEach((k) => {
      if (req.body[k] !== undefined && req.body[k] !== '') book[k] = req.body[k];
    });
    const file = req.files?.file?.[0];
    const cover = req.files?.cover?.[0];
    const old = [];
    if (file) {
      old.push(book.fileUrl);
      book.fileUrl = await storage.save(file, 'books');
    }
    if (cover) {
      old.push(book.coverUrl);
      book.coverUrl = await storage.save(cover, 'covers');
    }
    await book.save();
    await Promise.all(old.map((u) => storage.remove(u)));
    res.json(await book.populate('category', 'name'));
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const book = await Book.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ message: 'Book not found' });
    await storage.remove(book.fileUrl);
    await storage.remove(book.coverUrl);
    await User.updateMany({}, { $pull: { favorites: book._id } });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;

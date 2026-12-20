const multer = require('multer');

// Files are held in memory, then handed to storage.js (local folder or Supabase).
const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'file' && file.mimetype === 'application/pdf') return cb(null, true);
  if (file.fieldname === 'cover' && /^image\/(png|jpe?g|webp)$/.test(file.mimetype)) return cb(null, true);
  const err = new Error(file.fieldname === 'file' ? 'Book file must be a PDF' : 'Cover must be PNG, JPG or WEBP');
  err.status = 400;
  cb(err);
};

module.exports = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 },
}).fields([
  { name: 'file', maxCount: 1 },
  { name: 'cover', maxCount: 1 },
]);

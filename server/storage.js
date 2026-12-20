// File storage for book PDFs and covers.
// - If SUPABASE_URL and SUPABASE_SERVICE_KEY are set, files go to a Supabase Storage bucket (use this when deployed).
// - Otherwise files are saved in server/uploads (fine for running on your own computer).
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const useSupabase = !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
const BUCKET = process.env.SUPABASE_BUCKET || 'library';

let supabase = null;
if (useSupabase) {
  const { createClient } = require('@supabase/supabase-js');
  supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });
}

// file = multer memory file ({ buffer, originalname, mimetype }); folder = 'books' | 'covers'
// Returns the URL to store in the database.
async function save(file, folder) {
  const name = crypto.randomBytes(12).toString('hex') + path.extname(file.originalname).toLowerCase();

  if (useSupabase) {
    const key = `${folder}/${name}`;
    const { error } = await supabase.storage.from(BUCKET).upload(key, file.buffer, {
      contentType: file.mimetype,
      upsert: false,
    });
    if (error) {
      const err = new Error(`File upload failed: ${error.message}`);
      err.status = 502;
      throw err;
    }
    return supabase.storage.from(BUCKET).getPublicUrl(key).data.publicUrl;
  }

  const dir = path.join(__dirname, 'uploads', folder);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, name), file.buffer);
  return `/uploads/${folder}/${name}`;
}

// Deletes a file previously returned by save(). Never throws.
async function remove(url) {
  if (!url) return;
  try {
    if (/^https?:/.test(url)) {
      if (!useSupabase) return;
      const marker = `/object/public/${BUCKET}/`;
      const i = url.indexOf(marker);
      if (i < 0) return;
      await supabase.storage.from(BUCKET).remove([decodeURIComponent(url.slice(i + marker.length))]);
      return;
    }
    const uploads = path.join(__dirname, 'uploads');
    const p = path.join(__dirname, url.replace(/^\/+/, ''));
    if (p.startsWith(uploads)) await fs.promises.unlink(p);
  } catch {
    /* ignore: file may already be gone */
  }
}

module.exports = { save, remove, useSupabase };

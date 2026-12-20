// Run once: npm run seed  (adds starter book categories)
require('dotenv').config();
const mongoose = require('mongoose');
const Category = require('./models/Category');

const defaults = ['Fiction', 'Non-Fiction', 'Science', 'Technology', 'History', 'Religion', 'Poetry', 'Children', 'Textbooks'];

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  for (const name of defaults) await Category.updateOne({ name }, { name }, { upsert: true });
  console.log('Categories ready:', defaults.join(', '));
  await mongoose.disconnect();
})();

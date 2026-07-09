const mongoose = require('mongoose');
require('dotenv').config();

async function diagnose() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/market_db');
  console.log("Connected to MongoDB");

  const Product = mongoose.model('Product', new mongoose.Schema({}, { strict: false }), 'products');
  
  // Dùng lean() giống như code gốc
  const products = await Product.find().lean();
  console.log(`Total products: ${products.length}`);
  
  const withEmbedding = products.filter(p => Array.isArray(p.embedding) && p.embedding.length > 0);
  console.log(`Products with valid embedding: ${withEmbedding.length}`);
  
  products.forEach((p, i) => {
    const emb = p.embedding;
    console.log(`\n[${i+1}] "${p.name}":`);
    console.log(`  typeof embedding: ${typeof emb}`);
    console.log(`  isArray: ${Array.isArray(emb)}`);
    if (emb) {
      console.log(`  length: ${emb.length}`);
      console.log(`  first 3 values: ${Array.isArray(emb) ? emb.slice(0,3) : JSON.stringify(emb).slice(0,100)}`);
    } else {
      console.log(`  value: ${emb}`);
    }
  });

  process.exit(0);
}

diagnose().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});

const mongoose = require('mongoose');
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

async function fixEmbeddings() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/market_db');
  console.log("Connected to MongoDB");

  const Product = mongoose.model('Product', new mongoose.Schema({}, { strict: false }), 'products');
  const products = await Product.find({}).lean();
  console.log(`Found ${products.length} products.`);

  // In ra trạng thái embedding hiện tại để debug
  products.forEach((p, i) => {
    const emb = p.embedding;
    const len = Array.isArray(emb) ? emb.length : 'NOT_ARRAY';
    console.log(`[${i+1}] ${p.name} | embedding length = ${len}`);
  });

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: 'gemini-embedding-001' });

  function removeDiacritics(str) {
    if (!str) return '';
    return str
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D');
  }

  function buildText(p) {
    const name = p.name || '';
    const category = p.category || '';
    const noAccentName = removeDiacritics(name.toLowerCase());
    const noAccentCategory = removeDiacritics(category.toLowerCase());
    const keywords = [];
    if (noAccentName.includes('thit bo') || noAccentName.includes('bo my')) keywords.push('beef');
    if (noAccentName.includes('thit heo') || noAccentName.includes('thit lon')) keywords.push('pork');
    if (noAccentName.includes('thit ga')) keywords.push('chicken');
    if (noAccentName.includes('ca ')) keywords.push('fish');
    if (noAccentName.includes('tom')) keywords.push('shrimp');
    if (noAccentName.includes('gao')) keywords.push('rice');
    if (noAccentName.includes('rau')) keywords.push('vegetable');
    if (noAccentName.includes('trung')) keywords.push('egg');
    if (noAccentName.includes('sua')) keywords.push('milk');
    if (noAccentName.includes('duong')) keywords.push('sugar');

    return `
Tên sản phẩm: ${name}
Tên không dấu: ${noAccentName}
Giá bán: ${p.price}đ
Mô tả: ${p.description || 'Không có mô tả'}
Danh mục: ${category}
Danh mục không dấu: ${noAccentCategory}
Số lượng tồn kho: ${p.stock || 0}
${keywords.length ? 'Từ khóa tiếng Anh: ' + keywords.join(', ') : ''}
`.trim();
  }

  let updated = 0;
  for (const p of products) {
    try {
      console.log(`\nGenerating embedding for: "${p.name}"...`);
      const text = buildText(p);
      const res = await model.embedContent(text || 'empty');
      const values = res.embedding.values;
      console.log(`  → embedding size: ${values.length}`);
      await Product.updateOne({ _id: p._id }, { $set: { embedding: values } });
      updated++;
    } catch (err) {
      console.error(`  ✗ Error for "${p.name}":`, err.message);
    }
  }

  console.log(`\n✅ Done! Updated ${updated}/${products.length} products.`);
  process.exit(0);
}

fixEmbeddings().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});

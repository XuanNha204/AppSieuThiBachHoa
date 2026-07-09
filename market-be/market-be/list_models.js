const axios = require('axios');
require('dotenv').config();

async function listModels() {
  try {
    const res = await axios.get(`https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`);
    const models = res.data.models;
    const chatModels = models.filter(m =>
      m.supportedGenerationMethods.includes('generateContent')
    );
    console.log("=== Models supporting generateContent ===");
    chatModels.forEach(m => console.log(`${m.name}  |  version: ${m.version}`));
  } catch (e) {
    console.error(e.response?.data || e.message);
  }
}
listModels();

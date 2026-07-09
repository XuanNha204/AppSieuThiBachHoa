const { GoogleGenerativeAI } = require("@google/generative-ai");
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

async function list() {
  // It's a bit tricky to list models using this SDK version if listModels isn't exposed properly,
  // but let's try a simple fetch or check the SDK
  console.log("Checking models...");
}
list();

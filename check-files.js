const fs = require("fs");
const path = require("path");

const files = [
  "data/library.js",
  "data/user_added.js",
  "knowledge-db/vocabulary.json",
  "knowledge-db/grammar.json",
  "knowledge-db/chunks.json",
  "knowledge-db/books-index.json",
  "offline-ai-core.js",
  "offline-rag-engine.js",
  "api/chat.js",
];

console.log("--- KIỂM TRA KẾT NỐI FILE ---");
files.forEach((f) => {
  const p = path.join(__dirname, f);
  const status = fs.existsSync(p) ? "✅ Kết nối tốt" : "❌ THIẾU FILE";
  console.log(`${f.padEnd(30)}: ${status}`);
});

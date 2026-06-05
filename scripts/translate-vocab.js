const fs = require("fs");
const path = require("path");
const { GoogleGenerativeAI } = require("@google/generative-ai");

/**
 * Load cấu hình từ file .env (giống server.js)
 */
function loadEnv() {
  const envPath = path.join(__dirname, "../.env");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const separatorIndex = trimmed.indexOf("=");
      if (separatorIndex === -1) continue;
      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed
        .slice(separatorIndex + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
      if (key && !process.env[key]) process.env[key] = value;
    }
  }
}

loadEnv();

const VOCAB_PATH = path.join(__dirname, "../knowledge-db/vocabulary.json");

async function translateBatch(words) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("❌ Thiếu GEMINI_API_KEY trong file .env");
    return words.map((w) => ({ word: w, meaning: "Chưa có API Key" }));
  }

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

  const prompt = `Bạn là một từ điển Hàn-Việt chuyên nghiệp. Hãy dịch danh sách từ vựng sau sang tiếng Việt. 
  Chỉ trả về duy nhất một mảng JSON chứa các chuỗi kết quả (chỉ phần nghĩa) theo đúng thứ tự.
  Danh sách: ${JSON.stringify(words)}`;

  try {
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response
      .text()
      .replace(/```json|```/g, "")
      .trim();
    const meanings = JSON.parse(text);
    return words.map((w, i) => ({
      word: w,
      meaning: meanings[i] || "Lỗi dịch",
    }));
  } catch (error) {
    console.error("⚠️ Lỗi AI khi dịch nhóm này:", error.message);
    return words.map((w) => ({ word: w, meaning: "Lỗi kết nối AI" }));
  }
}

async function run() {
  if (!fs.existsSync(VOCAB_PATH)) {
    console.error(
      "❌ Không tìm thấy file vocabulary.json. Hãy chạy ingest-books.js trước.",
    );
    return;
  }

  let vocabulary = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));
  const pending = vocabulary.filter((v) => v.meaning === "Cần cập nhật");

  if (pending.length === 0) {
    console.log("✅ Tất cả từ vựng đã có nghĩa tiếng Việt.");
    return;
  }

  console.log(`🚀 Đang dịch ${pending.length} từ vựng bằng AI...`);

  const BATCH_SIZE = 20; // Dịch 20 từ mỗi lần gọi để tối ưu
  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE).map((v) => v.word);
    console.log(`⏳ Đang xử lý nhóm ${Math.floor(i / BATCH_SIZE) + 1}...`);

    const results = await translateBatch(batch);

    let count = 0;
    results.forEach((res) => {
      // Chuẩn hóa NFC để tìm kiếm chính xác
      const item = vocabulary.find(
        (v) => v.word.normalize("NFC") === res.word.normalize("NFC"),
      );
      if (item) {
        item.meaning = res.meaning;
        count++;
      }
    });
    console.log(`✨ Đã dịch xong ${count}/${batch.length} từ trong nhóm này.`);

    // Lưu tạm thời sau mỗi batch để tránh mất dữ liệu nếu gặp lỗi
    fs.writeFileSync(VOCAB_PATH, JSON.stringify(vocabulary, null, 2));

    // Nghỉ 1s giữa các batch để tránh bị giới hạn rate limit của gói Free
    await new Promise((r) => setTimeout(r, 1000));
  }

  console.log("✨ Hoàn tất! Kho từ vựng đã được cập nhật đầy đủ nghĩa.");
}

run().catch(console.error);

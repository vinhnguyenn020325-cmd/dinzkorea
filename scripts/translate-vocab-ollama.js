const fs = require("fs");
const path = require("path");

// Giả lập môi trường window để có thể nạp file library.js (định dạng trình duyệt)
global.window = global;

const VOCAB_PATH = path.join(__dirname, "../knowledge-db/vocabulary.json");
const LIB_PATH = path.join(__dirname, "../data/library.js");

async function run() {
  console.log("📂 Đang rà soát và điền nghĩa từ vựng từ kho dữ liệu có sẵn...");

  if (!fs.existsSync(VOCAB_PATH)) {
    console.error(
      "❌ Không tìm thấy file vocabulary.json. Hãy nạp tài liệu trước.",
    );
    return;
  }

  // 1. Nạp dữ liệu từ vựng cần cập nhật
  let dbVocabulary = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));
  const pendingCount = dbVocabulary.filter(
    (v) => !v.meaning || v.meaning === "Cần cập nhật",
  ).length;

  if (pendingCount === 0) {
    console.log("✅ Tất cả từ vựng trong database đã có đầy đủ nghĩa.");
    return;
  }

  // 2. Nạp kho dữ liệu hệ thống (library.js)
  if (!fs.existsSync(LIB_PATH)) {
    console.error("❌ Không tìm thấy kho dữ liệu gốc tại data/library.js");
    return;
  }

  try {
    require(LIB_PATH);
  } catch (e) {
    console.error("❌ Lỗi khi nạp thư viện:", e.message);
    return;
  }

  const staticVocab = global.libraryVocabulary || [];
  const dictMap = new Map();
  staticVocab.forEach((item) => {
    if (item && item.korean) {
      const key = item.korean.normalize("NFC").trim().toLowerCase();
      dictMap.set(key, item);
    }
  });

  console.log(
    `🚀 Đang đối soát ${pendingCount} từ với kho dữ liệu (${staticVocab.length} mục)...`,
  );

  let updateCount = 0;
  dbVocabulary.forEach((item) => {
    if (!item.meaning || item.meaning === "Cần cập nhật") {
      const wordKey = item.word.normalize("NFC").trim().toLowerCase();
      const matched = dictMap.get(wordKey);

      if (matched) {
        item.meaning = matched.vietnamese || matched.meaning;
        if (!item.example && matched.example) item.example = matched.example;
        updateCount++;
      }
    }
  });

  fs.writeFileSync(VOCAB_PATH, JSON.stringify(dbVocabulary, null, 2), "utf8");
  console.log(
    `\n✨ Hoàn tất! Đã cập nhật ${updateCount} từ vựng từ kho dữ liệu có sẵn.`,
  );
}
run();

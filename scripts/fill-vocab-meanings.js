global.window = global; // Định nghĩa window cho NodeJS để không bị lỗi ReferenceError
const fs = require("fs");
const path = require("path");

const VOCAB_PATH = path.join(__dirname, "../knowledge-db/vocabulary.json");

function run() {
  if (!fs.existsSync(VOCAB_PATH)) {
    console.error("❌ Không tìm thấy file vocabulary.json. Hãy nạp tài liệu trước.");
    return;
  }

  // 1. Đọc dữ liệu từ file
  let dbVocabulary = [];
  try {
    dbVocabulary = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));
  } catch (e) {
    console.error("❌ Lỗi khi đọc vocabulary.json:", e.message);
    return;
  }

  console.log(`📊 Tổng số từ trong database hiện tại: ${dbVocabulary.length}`);

  // 2. Gom tất cả nguồn từ điển hệ thống
  let staticVocab = [];
  try {
    const lib = require("../data/library.js");
    if (lib && lib.libraryVocabulary) {
      staticVocab = staticVocab.concat(lib.libraryVocabulary);
    }
  } catch (e) {
    console.warn("⚠️ Cảnh báo nạp libraryVocabulary thất bại:", e.message);
  }

  try {
    const voc = require("../data/vocab.js");
    if (voc) {
      staticVocab = staticVocab.concat(voc);
    }
  } catch (e) {
    console.warn("⚠️ Cảnh báo nạp vocabData thất bại:", e.message);
  }

  console.log(`📚 Đang rà soát và ánh xạ với ${staticVocab.length} từ điển hệ thống...`);

  // Tạo map tra cứu nhanh
  const dictMap = new Map();
  staticVocab.forEach(item => {
    if (!item || !item.korean) return;
    const key = item.korean.normalize("NFC").trim().toLowerCase();
    // Ưu tiên bản ghi có ví dụ
    if (!dictMap.has(key) || (!dictMap.get(key).example && item.example)) {
      dictMap.set(key, item);
    }
  });

  // 3. Thực hiện ánh xạ và cập nhật nghĩa + ví dụ
  let updateCount = 0;
  let hasExampleCount = 0;

  dbVocabulary.forEach(item => {
    if (!item || !item.word) return;
    const wordKey = item.word.normalize("NFC").trim().toLowerCase();

    // Tìm kiếm trong từ điển hệ thống
    const matched = dictMap.get(wordKey);
    if (matched) {
      const matchedMeaning = matched.vietnamese || matched.meaning;
      
      // Nếu nghĩa chưa có hoặc là "Cần cập nhật", bổ sung nghĩa
      if (!item.meaning || item.meaning === "Cần cập nhật") {
        item.meaning = matchedMeaning;
        updateCount++;
      }

      // Bổ sung ví dụ và nghĩa ví dụ nếu chưa có
      if (!item.example && matched.example) {
        item.example = matched.example;
        if (matched.exampleMeaning) {
          item.exampleMeaning = matched.exampleMeaning;
        }
        hasExampleCount++;
      }
    }
  });

  // 4. Lưu lại database sạch
  try {
    fs.writeFileSync(VOCAB_PATH, JSON.stringify(dbVocabulary, null, 2), "utf8");
    console.log(`\n✅ Hoàn tất điền dữ liệu tự động!`);
    console.log(`✨ Số từ được cập nhật nghĩa tiếng Việt: ${updateCount} từ.`);
    console.log(`✨ Số từ được bổ sung ví dụ minh họa: ${hasExampleCount} ví dụ.`);
  } catch (e) {
    console.error("❌ Lỗi ghi file vocabulary.json:", e.message);
  }
}

run();

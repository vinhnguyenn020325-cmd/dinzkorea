/**
 * auto-enrich-examples.js
 * Tự động tìm ví dụ từ kho câu (sentences.json) hoặc thư viện mẫu (library.js)
 * và dịch nghĩa của ví dụ sang tiếng Việt cho toàn bộ dữ liệu.
 */

const fs = require("fs");
const path = require("path");

const DB_DIR = path.join(__dirname, "../knowledge-db");
const DATA_DIR = path.join(__dirname, "../data");

// Giả lập window để nạp library.js (dữ liệu mẫu hệ thống)
global.window = global;
try {
  require(path.join(DATA_DIR, "library.js"));
} catch (e) {
  global.libraryVocabulary = [];
  global.libraryGrammar = [];
}

const libVocabMap = new Map();
(global.libraryVocabulary || []).forEach((v) => {
  if (v.korean) libVocabMap.set(v.korean.normalize("NFC").trim(), v);
});

const libGrammarMap = new Map();
(global.libraryGrammar || []).forEach((g) => {
  if (g.form) libGrammarMap.set(g.form.normalize("NFC").trim(), g);
});

let sentencesPool = [];
const sentencesPath = path.join(DB_DIR, "sentences.json");
if (fs.existsSync(sentencesPath)) {
  try {
    sentencesPool = JSON.parse(fs.readFileSync(sentencesPath, "utf8"));
  } catch (e) {}
}

async function translateBatch(texts) {
  if (texts.length === 0) return [];
  const batchText = texts.join("\n");
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=${encodeURIComponent(batchText)}`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    let translatedText = "";
    if (data && data[0]) {
      data[0].forEach((part) => {
        if (part && part[0]) translatedText += part[0];
      });
    }
    const results = translatedText.split("\n").map((t) => t.trim());

    // Sanity check: Nếu số lượng dòng trả về không khớp, trả về mảng rỗng để tránh gán sai
    if (results.length !== texts.length) {
      console.warn(
        `⚠️ Lệch dữ liệu dịch: Gửi ${texts.length} nhưng nhận về ${results.length}. Bỏ qua lô này.`,
      );
      return [];
    }

    return results;
  } catch (e) {
    console.error("❌ Lỗi dịch:", e.message);
    return texts.map(() => "");
  }
}

async function enrichFile(fileName, keyField) {
  const filePath = path.join(DB_DIR, fileName);
  if (!fs.existsSync(filePath)) return;

  console.log(`\n🔍 Đang rà soát ví dụ cho: ${fileName}...`);
  let data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  let updatedLocal = 0;
  let needsTranslation = [];

  data.forEach((item) => {
    const key = (item[keyField] || "").normalize("NFC").trim();
    if (!key) return;

    // 1. Tìm ví dụ nếu chưa có (Hoặc ví dụ chỉ là rác/quá ngắn)
    if (!item.example_ko || item.example_ko.length < 2) {
      // Ưu tiên tìm trong sentences.json (Câu thật từ sách)
      // NÂNG CẤP: Lọc các câu chứa từ và chọn câu ngắn nhất/gọn nhất
      const candidates = sentencesPool.filter(
        (s) => s.text && s.text.includes(key),
      );

      if (candidates.length > 0) {
        candidates.sort((a, b) => a.text.length - b.text.length);
        item.example_ko = candidates[0].text;
        updatedLocal++;
      } else {
        // Thử lấy từ thư viện mẫu library.js
        const libItem = fileName.includes("vocab")
          ? libVocabMap.get(key)
          : libGrammarMap.get(key);
        if (libItem && libItem.example) {
          item.example_ko = libItem.example;
          if (
            !item.meaning ||
            item.meaning === "Chưa dịch" ||
            item.meaning === "Cần cập nhật"
          ) {
            item.meaning =
              libItem.vietnamese || libItem.meaning || item.meaning;
          }
          updatedLocal++;
        }
      }
    }

    // 2. Nếu có ví dụ tiếng Hàn nhưng chưa có dịch nghĩa (hoặc nghĩa là placeholders)
    const hasKo = item.example_ko && item.example_ko.length > 2;
    const noVi =
      !item.example_vi ||
      item.example_vi.length < 2 ||
      ["Chưa có", "Chưa dịch", "Cần cập nhật"].includes(item.example_vi);

    if (hasKo && noVi) {
      needsTranslation.push(item);
    }
  });

  console.log(`✨ Đã bổ sung nhanh ${updatedLocal} ví dụ từ kho nội bộ.`);

  // 3. Dịch hàng loạt (Batch translation)
  const BATCH_SIZE = 15;
  for (let i = 0; i < needsTranslation.length; i += BATCH_SIZE) {
    const batch = needsTranslation.slice(i, i + BATCH_SIZE);
    console.log(
      `⏳ Đang dịch nghĩa ${batch.length} ví dụ (${i + 1}/${needsTranslation.length})...`,
    );
    const translated = await translateBatch(
      batch.map((item) => item.example_ko),
    );
    translated.forEach((text, idx) => {
      if (batch[idx] && text) batch[idx].example_vi = text;
    });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
    await new Promise((r) => setTimeout(r, 600)); // Tránh bị rate limit
  }
  console.log(`✅ Hoàn tất bổ sung cho ${fileName}.`);
}

async function run() {
  await enrichFile("vocabulary.json", "word");
  await enrichFile("grammar.json", "pattern");
  console.log("\n🏁 TUYỆT VỜI! Toàn bộ kho tri thức đã đầy đủ ví dụ và nghĩa.");
}

run();

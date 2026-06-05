const fs = require("fs");
const path = require("path");

/**
 * Load cấu hình từ file .env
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

function getEditDistance(s1, s2) {
  s1 = s1.toLowerCase().normalize("NFC").trim();
  s2 = s2.toLowerCase().normalize("NFC").trim();
  const costs = [];
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) costs[j] = j;
      else if (j > 0) {
        let newValue = costs[j - 1];
        if (s1.charAt(i - 1) !== s2.charAt(j - 1))
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  return costs[s2.length];
}

async function fixBatch(items, dictionary) {
  const results = [];
  for (const item of items) {
    const word = (item.word || item.korean || "").normalize("NFC").trim();
    if (!word || word.length < 2 || dictionary.length === 0) {
      results.push(item);
      continue;
    }

    let bestMatch = word;
    let minDistance = 100;

    for (const dictWord of dictionary) {
      if (Math.abs(dictWord.length - word.length) > 1) continue;
      const dist = getEditDistance(word, dictWord);
      if (dist < minDistance) {
        minDistance = dist;
        bestMatch = dictWord;
      }
      if (minDistance === 0) break;
    }

    // Chỉ tự động sửa nếu chỉ sai khác đúng 1 ký tự (độ tin cậy cao)
    if (minDistance === 1) {
      results.push({
        ...item,
        word: bestMatch,
        korean: bestMatch,
        _autoFixed: true,
      });
    } else {
      results.push(item);
    }
  }
  return results;
}

async function run() {
  if (!fs.existsSync(VOCAB_PATH)) {
    console.error(
      "❌ Không tìm thấy file vocabulary.json. Hãy chạy 'node scripts/ingest-books.js' trước để nạp dữ liệu từ sách vào kho kiến thức.",
    );
    return;
  }

  let vocabulary = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));

  // Chỉ lọc những từ đã có bản dịch (không phải 'Cần cập nhật')
  const itemsToFix = vocabulary.filter(
    (v) => v.meaning && v.meaning !== "Cần cập nhật",
  );

  if (itemsToFix.length === 0) {
    console.log("✅ Không có dữ liệu nào cần rà soát.");
    return;
  }
  // Nạp từ điển hệ thống để làm căn cứ sửa lỗi
  let dictionary = [];
  const LIB_PATH = path.join(__dirname, "../data/library.js");
  if (fs.existsSync(LIB_PATH)) {
    try {
      global.window = {};
      require(LIB_PATH);
      const staticVocab = global.window.libraryVocabulary || [];
      dictionary = staticVocab.map((v) => v.korean.normalize("NFC").trim());
    } catch (e) {
      console.warn(
        "⚠️ Không nạp được library.js, chỉ sử dụng normalization cơ bản.",
      );
    }
  }

  console.log(`🚀 Đang rà soát lỗi chính tả cho ${itemsToFix.length} mục...`);

  const BATCH_SIZE = 25;
  for (let i = 0; i < itemsToFix.length; i += BATCH_SIZE) {
    const batch = itemsToFix.slice(i, i + BATCH_SIZE);
    console.log(
      `⏳ Đang kiểm tra lô ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(itemsToFix.length / BATCH_SIZE)}...`,
    );
    const corrections = await fixBatch(batch, dictionary);

    let count = 0;
    corrections.forEach((corr) => {
      if (corr._autoFixed) {
        const originalWord =
          batch[corrections.indexOf(corr)].word ||
          batch[corrections.indexOf(corr)].korean;
        const index = vocabulary.findIndex(
          (v) => (v.word || v.korean) === originalWord,
        );
        if (index !== -1) {
          vocabulary[index].word = corr.word;
          if (vocabulary[index].korean) vocabulary[index].korean = corr.word;
          count++;
        }
      }
    });

    console.log(`✨ Đã sửa ${count} lỗi trong lô này.`);
    fs.writeFileSync(VOCAB_PATH, JSON.stringify(vocabulary, null, 2));
    await new Promise((r) => setTimeout(r, 800)); // Tránh rate limit
  }

  console.log("🏁 Hoàn tất rà soát chính tả và chuẩn hóa dữ liệu!");
}

run().catch(console.error);

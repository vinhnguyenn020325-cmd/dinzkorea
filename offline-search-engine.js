// Giả lập môi trường window để nạp library.js (NodeJS environment)
global.window = global;

const fs = require("fs");
const path = require("path");
const DB_DIR = path.join(__dirname, "knowledge-db");
const DATA_DIR = path.join(__dirname, "data");

function removeVietnameseDiacritics(str) {
  if (!str) return "";
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function normalize(str) {
  if (!str) return "";
  return String(str).toLowerCase().normalize("NFC").trim();
}

function levenshteinDistance(s1, s2) {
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

function calculateSimilarity(s1, s2) {
  const longer = s1.length > s2.length ? s1 : s2;
  if (longer.length === 0) return 1.0;
  return (
    (longer.length - levenshteinDistance(s1, s2)) / parseFloat(longer.length)
  );
}

function searchData(query) {
  if (!query || query.trim().length === 0) return [];

  const normQuery = normalize(query).replace(/[~?.,!]/g, "");
  const plainQuery = removeVietnameseDiacritics(normQuery);
  const results = [];

  const allData = [];

  // 1. Thu thập dữ liệu từ knowledge-db (Dữ liệu từ sách đã ingest)
  const dbFiles = [
    { name: "vocabulary.json", type: "vocabulary" },
    { name: "grammar.json", type: "grammar" },
    { name: "sentences.json", type: "sentence" },
    { name: "examples.json", type: "example" },
  ];

  dbFiles.forEach((f) => {
    const filePath = path.join(DB_DIR, f.name);
    if (fs.existsSync(filePath)) {
      try {
        const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
        data.forEach((item) => allData.push({ ...item, _type: f.type }));
      } catch (e) {}
    }
  });

  // 2. Thu thập dữ liệu từ data/library.js (Dữ liệu tĩnh gốc)
  const libPath = path.join(DATA_DIR, "library.js");
  if (fs.existsSync(libPath)) {
    try {
      // Đảm bảo window được định nghĩa để nạp file frontend-style
      global.window = global;
      require(libPath);
      if (global.libraryVocabulary)
        global.libraryVocabulary.forEach((v) =>
          allData.push({ ...v, _type: "vocabulary" }),
        );
      if (global.libraryGrammar)
        global.libraryGrammar.forEach((g) =>
          allData.push({ ...g, _type: "grammar" }),
        );
    } catch (e) {}
  }

  // 3. Nạp thêm từ data/vocab.js (nếu có)
  const vocabPath = path.join(DATA_DIR, "vocab.js");
  if (fs.existsSync(vocabPath)) {
    try {
      const vData = require(vocabPath);
      if (Array.isArray(vData)) {
        vData.forEach((v) => allData.push({ ...v, _type: "vocabulary" }));
      }
    } catch (e) {}
  }

  // 4. Tiến hành tìm kiếm trên toàn bộ tập dữ liệu
  allData.forEach((item) => {
    let score = 0;
    const korean = normalize(
      item.word || item.korean || item.pattern || item.form || item.text || "",
    );
    const vietnamese = normalize(
      item.meaning || item.vietnamese || item.translation || "",
    );
    const example = normalize(
      item.example || item.example_ko || item.sentence || "",
    );

    // Hệ thống tính điểm ưu tiên
    if (korean === normQuery || vietnamese === normQuery)
      score += 200; // Khớp chính xác
    else if (korean.startsWith(normQuery) || vietnamese.startsWith(normQuery))
      score += 100; // Khớp tiền tố
    else if (korean.includes(normQuery) || vietnamese.includes(normQuery))
      score += 50; // Khớp một phần
    else if (example.includes(normQuery)) score += 30; // Khớp trong ví dụ

    // Tìm kiếm mờ cho tiếng Việt không dấu
    if (score === 0) {
      const plainK = removeVietnameseDiacritics(korean);
      const plainV = removeVietnameseDiacritics(vietnamese);
      if (plainK.includes(plainQuery) || plainV.includes(plainQuery))
        score += 40;
    }

    // Tìm kiếm mờ Levenshtein cho query từ 3 ký tự trở lên
    if (score < 40 && normQuery.length >= 3) {
      const sim = Math.max(
        calculateSimilarity(korean, normQuery),
        calculateSimilarity(vietnamese, normQuery),
      );
      if (sim > 0.8) score += sim * 30;
    }

    if (score > 0) {
      results.push({
        type: item._type || "vocabulary",
        korean:
          item.word ||
          item.korean ||
          item.pattern ||
          item.form ||
          item.text ||
          item.sentence ||
          "",
        vietnamese: item.meaning || item.vietnamese || item.translation || "",
        pattern: item.pattern || item.form || "",
        example_ko: item.example_ko || item.example || "",
        example_vi:
          item.example_vi || item.exampleMeaning || item.vietnamese || "",
        source: item.source || "Kho dữ liệu hệ thống",
        score: score,
      });
    }
  });

  if (results.length === 0) return "Không tìm thấy trong dữ liệu.";

  const seen = new Set();
  return results
    .sort((a, b) => b.score - a.score)
    .filter((item) => {
      const key = `${normalize(item.korean)}-${item.type}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 10);
}

module.exports = { searchData };

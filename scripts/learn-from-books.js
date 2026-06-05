const fs = require("fs");
const path = require("path");
const mammoth = require("mammoth");
const { extractPdfText } = require("../pdf-reader");

const BOOKS_DIR = path.join(__dirname, "../private-knowledge/book");
const DB_DIR = path.join(__dirname, "../knowledge-db");
const OLLAMA_URL = "http://localhost:11434/api/generate";
const MODEL = "qwen2.5:3b";

async function callOllama(prompt) {
  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      body: JSON.stringify({
        model: MODEL,
        prompt,
        stream: false,
        format: "json",
      }),
    });
    const data = await response.json();
    return JSON.parse(data.response);
  } catch (e) {
    return null;
  }
}

async function extractText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") {
    const text = await extractPdfText(filePath);
    if (text.length === 0 || text.includes("không được hỗ trợ")) return "0";
    return text;
  } else if (ext === ".docx") {
    const result = await mammoth.extractRawText({
      buffer: fs.readFileSync(filePath),
    });
    return result.value;
  } else if (ext === ".txt") {
    return fs.readFileSync(filePath, "utf8");
  }
  return "";
}

async function run() {
  console.log("📖 Bắt đầu học sách offline...");
  if (!fs.existsSync(BOOKS_DIR)) fs.mkdirSync(BOOKS_DIR, { recursive: true });

  const files = fs
    .readdirSync(BOOKS_DIR)
    .filter((f) => f.match(/\.(pdf|txt|docx)$/i));
  if (files.length === 0) {
    console.warn("⚠️ Thư mục sách trống.");
    return;
  }

  const vocPath = path.join(DB_DIR, "vocabulary.json");
  const graPath = path.join(DB_DIR, "grammar.json");
  const exPath = path.join(DB_DIR, "examples.json");

  let vocabulary = fs.existsSync(vocPath)
    ? JSON.parse(fs.readFileSync(vocPath))
    : [];
  let grammar = fs.existsSync(graPath)
    ? JSON.parse(fs.readFileSync(graPath))
    : [];
  let examples = fs.existsSync(exPath)
    ? JSON.parse(fs.readFileSync(exPath))
    : [];

  const existingWords = new Set(vocabulary.map((v) => v.word));
  const existingPatterns = new Set(grammar.map((g) => g.pattern));

  for (const file of files) {
    console.log(`🔍 Đang xử lý: ${file}`);
    const text = await extractText(path.join(BOOKS_DIR, file));

    if (text === "0") {
      console.error(
        `❌ PDF "${file}" không có text thật, hãy dùng TXT hoặc OCR.`,
      );
      continue;
    }

    // Regex bóc tách từ vựng Hangul
    const words = [...new Set(text.match(/[\uAC00-\uD7AF]+/g) || [])].filter(
      (w) => w.length >= 2,
    );

    for (const word of words.slice(0, 10)) {
      // Giới hạn demo 10 từ mỗi file để tránh quá tải Ollama
      if (existingWords.has(word)) continue;

      console.log(`🤖 AI đang phân tích từ: ${word}`);
      const info = await callOllama(
        `Phân tích từ tiếng Hàn "${word}". Trả về JSON: {"meaning": "...", "example_ko": "...", "example_vi": "..."}`,
      );

      if (info) {
        vocabulary.push({
          word,
          meaning: info.meaning,
          example_ko: info.example_ko,
          example_vi: info.example_vi,
          source: file,
        });
        existingWords.add(word);
      }
    }

    // Tìm ngữ pháp (Sử dụng marker cơ bản)
    const markers = [
      "-(으)ㄹ 수 있다",
      "는데",
      "니까",
      "기 때문에",
      "아서",
      "어서",
    ];
    for (const marker of markers) {
      if (
        text.includes(marker.replace(/[\(\)-]/g, "")) &&
        !existingPatterns.has(marker)
      ) {
        console.log(`🤖 AI đang phân tích ngữ pháp: ${marker}`);
        const info = await callOllama(
          `Phân tích ngữ pháp "${marker}". Trả về JSON: {"meaning": "...", "usage": "...", "example_ko": "...", "example_vi": "..."}`,
        );
        if (info) {
          grammar.push({
            pattern: marker,
            meaning: info.meaning,
            usage: info.usage,
            example_ko: info.example_ko,
            example_vi: info.example_vi,
            source: file,
          });
          existingPatterns.add(marker);
        }
      }
    }
  }

  fs.writeFileSync(vocPath, JSON.stringify(vocabulary, null, 2));
  fs.writeFileSync(graPath, JSON.stringify(grammar, null, 2));
  console.log("✅ Hoàn tất quá trình học sách.");
}

run();

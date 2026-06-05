// Nạp file theo node nhưng vẫn tương thích cách `library.js` gán biến kiểu trình duyệt
global.window = global;

const fs = require("fs");
const path = require("path");

// Cần cài đặt: npm install pdf-parse mammoth
const mammoth = require("mammoth");
const SmartBookParser = require("../smart-book-parser"); // Import SmartBookParser for normalization
const { extractPdfText, extractImageText } = require("../pdf-reader");

const BOOKS_DIR = path.join(__dirname, "../private-knowledge/book");
const DB_DIR = path.join(__dirname, "../knowledge-db");

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

async function extractText(filePath) {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === ".pdf") {
    return await extractPdfText(filePath);
  }
  if (ext === ".docx") {
    const dataBuffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer: dataBuffer });
    return result.value;
  }
  if (ext === ".txt") {
    return fs.readFileSync(filePath, "utf8");
  }
  if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
    return await extractImageText(filePath);
  }
  return "";
}

function splitSentences(text) {
  // Tách câu bền hơn cho OCR/PDF tiếng Hàn: dấu câu + xuống dòng
  const parts = text
    .split(/(?<=[.!?。！？]|\n|\r|\u2028)/g)
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length ? parts : [text];
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildGrammarRegex(marker) {
  // Ưu tiên bắt biến thể thường gặp cho một số marker quan trọng.
  // Nếu không có special-case thì fallback = regex chứa chuỗi marker.
  const p = marker.pattern;

  if (p.includes("ㄹ 수 있다")) {
    return /(?:[\uAC00-\uD7AF]+)?(?:ㄹ|을\s*)?\s*수\s*(?:있다|있어요|있습니다)/;
  }
  if (p === "는데") return /(?:[\uAC00-\uD7AF]+)?(?:는데|는데요)/;
  if (p === "니까") return /(?:[\uAC00-\uD7AF]+)?(?:니까|ㄴ가요)/;
  if (p === "기 때문에") return /(?:[\uAC00-\uD7AF]+)?기\s*때문에/;
  if (p === "아/어 버리다") return /(?:[\uAC00-\uD7AF]+)?(?:아|어)\s*버리다/;
  if (p === "더라고요") return /더라고요/;
  if (p === "기 마련이다") return /기\s*마련이다/;
  if (p === "나 보다") return /나\s*보다/;
  if (p === "ㄹ 뻔하다") return /ㄹ\s*뻔하다/;
  if (p === "려고") return /(?:[\uAC00-\uD7AF]+)?(?:으려고|려고)/;

  return new RegExp(escapeRegExp(p), "u");
}

function shouldKeepVocabToken(token) {
  // Heuristic để giảm nhiễu (nạp ít nhưng đúng hơn)
  if (!token) return false;
  if (token.length < 2 || token.length > 15) return false;

  const commonParticles = [
    "은",
    "는",
    "이",
    "가",
    "을",
    "를",
    "에",
    "에서",
    "에게",
    "한테",
    "로",
    "으로",
    "도",
    "만",
    "좀",
    "부터",
    "까지",
    "만큼",
    "보다",
    "마다",
  ];

  if (token.length === 1 && !["나", "너", "저", "그", "이"].includes(token))
    return false; // Cho phép các đại từ nhân xưng 1 ký tự
  if (commonParticles.includes(token)) return false;

  return true;
}

async function run() {
  console.log("🚀 Bắt đầu quá trình nạp sách vào trí nhớ AI...");

  if (!fs.existsSync(BOOKS_DIR)) {
    console.log(`📂 Thư mục chưa tồn tại, đang tạo: ${BOOKS_DIR}`);
    fs.mkdirSync(BOOKS_DIR, { recursive: true });
  }

  const files = fs
    .readdirSync(BOOKS_DIR)
    .filter((f) => f.match(/\.(pdf|txt|docx|jpg|jpeg|png|webp)$/i));

  if (files.length === 0) {
    console.warn(
      `⚠️ Thư mục "${BOOKS_DIR}" đang trống. Hãy chép tài liệu vào đây rồi chạy lại lệnh 'npm run ingest' nhé!`,
    );
    return;
  }

  // Dict offline meaning matching
  const dict = new Map();
  const library = require("../data/library.js");
  (global.libraryVocabulary || []).forEach((v) =>
    dict.set(v.korean, v.vietnamese),
  );

  let allVocab = [];
  let allGrammar = [];
  let allSentences = [];

  // Các marker ngữ pháp hiện đang dùng
  const grammarMarkers = [
    { pattern: "는데", meaning: "Bối cảnh/Nhưng/Vì..." },
    { pattern: "니까", meaning: "Vì... nên (Chủ quan/Mệnh lệnh)" },
    { pattern: "기 때문에", meaning: "Vì lý do... (Nhấn mạnh)" },
    { pattern: "아서", meaning: "Vì... nên (Khách quan)/Rồi thì..." },
    { pattern: "어서", meaning: "Vì... nên (Khách quan)/Rồi thì..." },
    { pattern: "려고", meaning: "Để/Định làm gì..." },
    { pattern: "면서", meaning: "Vừa... vừa..." },
    { pattern: "기 전에", meaning: "Trước khi..." },
    { pattern: "ㄴ 후에", meaning: "Sau khi..." },
    { pattern: "ㄹ 수 있다", meaning: "Có thể làm gì" },
    { pattern: "ㄹ 수밖에 없다", meaning: "Không còn cách nào khác/Đành phải" },
    { pattern: "느라고", meaning: "Vì mải làm gì đó (Kết quả xấu)" },
    { pattern: "덕분에", meaning: "Nhờ vào (Kết quả tốt)" },
    { pattern: "반면에", meaning: "Trái lại/Mặt khác" },
    { pattern: "ㄹ 뻔하다", meaning: "Suýt chút nữa thì..." },
    { pattern: "나 보다", meaning: "Có vẻ như/Hình như..." },
    {
      pattern: "아/어 버리다",
      meaning: "Lỡ/Xong sạch rồi (Tiếc nuối/Thoải mái)",
    },
    { pattern: "더라고요", meaning: "Thấy là... (Kinh nghiệm bản thân)" },
    { pattern: "기 마련이다", meaning: "Đương nhiên là/Chắc chắn sẽ..." },
    { pattern: "ㄹ 만하다", meaning: "Đáng để làm gì" },
    { pattern: "아/어 보이다", meaning: "Trông có vẻ như..." },
    { pattern: "기로 하다", meaning: "Quyết định làm gì đó" },
    { pattern: "ㄴ/는 모양이다", meaning: "Có vẻ như là..." },
    { pattern: "ㄴ/는 척하다", meaning: "Giả vờ như là..." },
  ];

  for (const file of files) {
    console.log(`📖 Đang đọc: ${file}...`);
    const fullPath = path.join(BOOKS_DIR, file);

    let text = "";
    try {
      const rawText = await extractText(fullPath);
      text = SmartBookParser._normalize(rawText || "")
        .replace(/\s+/g, " ")
        .trim(); // Apply OCR normalization
      if (!text) {
        console.warn(
          `❌ File "${file}" trích xuất được 0 ký tự. Hãy dùng TXT hoặc OCR.`,
        );
        continue;
      }
    } catch (err) {
      console.error(`❌ Lỗi nghiêm trọng khi đọc "${file}":`, err.message);
      continue;
    }

    const sentences = splitSentences(text);

    for (const sentence of sentences) {
      const sClean = sentence.trim();
      if (!sClean || sClean.length < 6) continue;

      allSentences.push({ text: sClean, source: file });

      // Grammar: regex match theo biến thể
      for (const gm of grammarMarkers) {
        const rx = buildGrammarRegex(gm);
        const mm = sClean.match(rx);
        if (!mm) continue;

        allGrammar.push({
          pattern: gm.pattern,
          meaning: gm.meaning,
          usage: "Bóc tách từ sách",
          example_ko: sClean,
          example_vi: "",
          matched_text: String(mm[0]).trim(),
          source: file,
        });
      }

      // Vocab: chỉ lấy candidate trong chính câu evidence này (giảm nhiễu)
      const koreanMatches = sClean.match(/[\uAC00-\uD7AF]+/g) || [];
      const uniqueTokens = [...new Set(koreanMatches)].filter(
        shouldKeepVocabToken,
      );

      for (const token of uniqueTokens) {
        const meaning = dict.get(token) || "Cần cập nhật";

        // evidence: câu chứa token
        allVocab.push({
          word: token,
          meaning,
          example_ko: sClean,
          example_vi: "",
          source: file,
          evidence: { sentence: sClean },
        });
      }
    }
  }

  // Save with exact JSON dedup
  const save = (name, data, isVocab = false) => {
    const p = path.join(DB_DIR, name);
    let existing = [];
    if (fs.existsSync(p)) existing = JSON.parse(fs.readFileSync(p, "utf8"));

    // Lọc bỏ các dữ liệu cũ cùng nguồn gốc 'sách' để nạp mới hoàn toàn,
    // nhưng giữ lại các dữ liệu 'User Added' hoặc 'Manual'
    const preserved = existing.filter(
      (item) =>
        item.source === "User Added" ||
        item.source === "Manual" ||
        !item.source,
    );

    const merged = [...preserved, ...data];
    // Khử trùng dựa trên nội dung tiếng Hàn
    const key = isVocab ? "word" : data[0]?.pattern ? "pattern" : "text";
    const seen = new Set();
    const unique = merged.filter((item) => {
      const val = (item[key] || "").normalize("NFC").trim();
      if (!val || seen.has(val)) return false;
      seen.add(val);
      return true;
    });

    fs.writeFileSync(p, JSON.stringify(unique, null, 2));
    return unique.length;
  };

  const vCount = save("vocabulary.json", allVocab, true);
  const gCount = save("grammar.json", allGrammar);
  const sCount = save("sentences.json", allSentences);

  const index = files.map((f) => ({
    name: f,
    processedAt: new Date().toISOString(),
  }));
  fs.writeFileSync(
    path.join(DB_DIR, "books-index.json"),
    JSON.stringify(index, null, 2),
  );

  console.log(
    `✅ Ingest xong! Kho hiện có: ${vCount} từ vựng, ${gCount} ngữ pháp, ${sCount} câu.`,
  );
}

run().catch(console.error);

const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const cors = require("cors");
const fs = require("fs");
const offlineSearch = require("./offline-search-engine");
const multer = require("multer");
const { exec } = require("child_process");
const documentParser = require("./document-parser");

// Nạp cấu hình từ file .env
const envPath = path.join(__dirname, ".env");
const envDotPath = path.join(__dirname, ".env.");
if (fs.existsSync(envDotPath) && !fs.existsSync(envPath)) {
  dotenv.config({ path: envDotPath });
} else {
  dotenv.config();
}

const app = express();
const PORT = process.env.PORT || 3002;
const DOMAIN = process.env.DOMAIN || "localhost";

// Đảm bảo các thư mục cần thiết tồn tại
const dirs = [
  "private-knowledge/book",
  "private-knowledge/temp",
  "knowledge-db",
  "knowledge-db/ocr-cache",
  "data",
  "backups",
  "private-knowledge/topiks/topik1/exam",
  "private-knowledge/topiks/topik1/answer",
  "private-knowledge/topiks/topik1/audio",
  "private-knowledge/topiks/topik1/reading",
  "private-knowledge/topiks/topik1/listening",
  "private-knowledge/topiks/topik2/exam",
  "private-knowledge/topiks/topik2/answer",
  "private-knowledge/topiks/topik2/audio",
  "private-knowledge/topiks/topik2/reading",
  "private-knowledge/topiks/topik2/listening",
];
dirs.forEach((d) => {
  const dirPath = path.join(__dirname, d);
  if (!fs.existsSync(dirPath)) fs.mkdirSync(dirPath, { recursive: true });
});

// Multer cho temp uploads (hỗ trợ mọi file, bao gồm scan/ảnh)
const tempUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dest = path.join(__dirname, "private-knowledge/temp");
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      let decodedName = file.originalname;
      try {
        decodedName = Buffer.from(file.originalname, "latin1").toString("utf8");
      } catch (e) {}
      cb(null, Date.now() + "_" + decodedName);
    },
  }),
});

// Cấu hình multer upload sách
const bookStorage = multer.diskStorage({
  destination: (req, file, cb) =>
    cb(null, path.join(__dirname, "private-knowledge/book/")),
  filename: (req, file, cb) => {
    let decodedName = file.originalname;
    try {
      decodedName = Buffer.from(file.originalname, "latin1").toString("utf8");
    } catch (e) {}
    cb(null, decodedName);
  },
});
const upload = multer({ storage: bookStorage });

// Multer cho TOPIK (upload theo level/type)
const topikUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const lvl = req.body.level || "topik1";
      const typ = req.body.type || "exam";
      const dest = path.join(__dirname, "private-knowledge/topiks/", lvl, typ);
      fs.mkdirSync(dest, { recursive: true });
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      let decodedName = file.originalname;
      try {
        decodedName = Buffer.from(file.originalname, "latin1").toString("utf8");
      } catch (e) {}
      cb(null, decodedName);
    },
  }),
});

// Middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname)));

// Explicit routes for auth pages (fix: Cannot GET /login)
app.get(["/login", "/login.html"], (req, res) => {
  res.sendFile(path.join(__dirname, "login.html"));
});
app.get(["/register", "/register.html"], (req, res) => {
  res.sendFile(path.join(__dirname, "register.html"));
});
app.get(["/dashboard", "/dashboard.html"], (req, res) => {
  res.sendFile(path.join(__dirname, "dashboard.html"));
});

// ─── TOPIK JSON STORES ───────────────────────────────────
const TOPIK_STORES = {
  sources: path.join(__dirname, "knowledge-db/topik_sources.json"),
  exams: path.join(__dirname, "knowledge-db/topik_exams.json"),
  questions: path.join(__dirname, "knowledge-db/topik_questions.json"),
  audio: path.join(__dirname, "knowledge-db/topik_audio.json"),
  segments: path.join(__dirname, "knowledge-db/topik_audio_segments.json"),
  answers_map: path.join(__dirname, "knowledge-db/topik_answers_map.json"),
};

const loadStore = (key) =>
  fs.existsSync(TOPIK_STORES[key])
    ? JSON.parse(fs.readFileSync(TOPIK_STORES[key], "utf8"))
    : [];

const saveStore = (key, data) =>
  fs.writeFileSync(TOPIK_STORES[key], JSON.stringify(data, null, 2));

// ─── CHAT API ────────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  res.json({ reply: "Tính năng này hiện không khả dụng." });
});

// ─── TOPIK APIS ──────────────────────────────────────────

// Upload file đề TOPIK (lưu vào kho)
app.post("/api/topik/upload-exam", topikUpload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Thiếu file" });
  res.json({ success: true, file: req.file.originalname });
});

// Quét thư mục private-knowledge/topiks
app.post("/api/topik/scan-private-knowledge", async (req, res) => {
  const root = path.join(__dirname, "private-knowledge/topiks");
  const sources = [];
  const levels = ["topik1", "topik2"];

  levels.forEach((lv) => {
    const lvPath = path.join(root, lv);
    if (!fs.existsSync(lvPath)) return;
    fs.readdirSync(lvPath).forEach((folderName) => {
      const folderPath = path.join(lvPath, folderName);
      if (!fs.lstatSync(folderPath).isDirectory()) return;
      const type = normalizeTopikFolder(folderName);
      fs.readdirSync(folderPath)
        .filter((f) => !f.startsWith("."))
        .forEach((file) => {
          const exam_key = detectExamKey(lv, file);
          sources.push({
            id: Date.now() + Math.random(),
            topik_level: lv === "topik1" ? "TOPIK I" : "TOPIK II",
            exam_key,
            source_type: type,
            file_path: path.join(
              "private-knowledge/topiks",
              lv,
              folderName,
              file,
            ),
            file_name: file,
            file_ext: path.extname(file).toLowerCase(),
            folder_path: path.join("private-knowledge/topiks", lv, folderName),
            created_at: new Date().toISOString(),
          });
        });
    });
  });

  saveStore("sources", sources);
  res.json({ success: true, count: sources.length });
});

// Lấy câu hỏi ngẫu nhiên
app.get("/api/topik/questions/mixed", (req, res) => {
  const { level, section, limit } = req.query;
  let qs = loadStore("questions");
  if (level && level !== "all") qs = qs.filter((q) => q.topik_level === level);
  if (section && section !== "all")
    qs = qs.filter((q) => q.section === section);
  qs = qs.filter((q) => q.correct_answer && !q.needs_review);
  qs.sort(() => 0.5 - Math.random());
  res.json(qs.slice(0, parseInt(limit) || 20));
});

// Lấy full đề theo exam key
app.get("/api/topik/full/:examKey", (req, res) => {
  const { examKey } = req.params;

  let allQs = [];
  const auth = req.headers.authorization || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const token = m ? m[1] : null;
  const tempId = req.query.tempId;

  if (token) {
    const { verifyToken } = require("./auth");
    const SECRET = process.env.USER_LAYER_SECRET || "dev-secret-change-me";
    const payload = verifyToken(token, SECRET);
    if (payload && payload.userId) {
      allQs = loadUserTopikQuestions(payload.userId);
    }
  } else if (tempId) {
    allQs = loadUserTopikQuestions(tempId);
  } else {
    allQs = loadStore("questions");
  }

  const questions = allQs
    .filter((q) => q.exam_key === examKey)
    .sort((a, b) => a.number - b.number);
  const audio = loadStore("audio").find((a) => a.exam_key === examKey);
  res.json({ questions, audio });
});

// Lấy danh sách kỳ thi
app.get("/api/topik/exams", (req, res) => {
  const exams = loadStore("exams");
  res.json(
    exams.map((e) => ({
      exam_key: e.exam_key,
      level: e.topik_level,
      title: e.title,
    })),
  );
});

// Câu hỏi cần review
app.get("/api/topik/review-needed", (req, res) => {
  const questions = loadStore("questions").filter((q) => q.needs_review);
  res.json(questions);
});

// ─── TOPIK STORAGE PER USER / TEMP ─────────────────────────────────
function topikSafeId(v) {
  return String(v || "").replace(/[^a-zA-Z0-9_-]/g, "");
}

function getUserTopikRoot(userOrTempId) {
  const id = topikSafeId(userOrTempId);
  const root = path.join(__dirname, "private-knowledge-user", id, "topik");
  if (!fs.existsSync(root)) fs.mkdirSync(root, { recursive: true });
  return root;
}

function getUserTopikQuestionsPath(userOrTempId) {
  return path.join(getUserTopikRoot(userOrTempId), "topik_questions.json");
}

function loadUserTopikQuestions(userOrTempId) {
  const p = getUserTopikQuestionsPath(userOrTempId);
  if (!fs.existsSync(p)) return [];
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return [];
  }
}

function saveUserTopikQuestions(userOrTempId, data) {
  const p = getUserTopikQuestionsPath(userOrTempId);
  fs.writeFileSync(p, JSON.stringify(data, null, 2));
}

function normalizeAndMergeTopikQuestions(existing, incoming) {
  const merged = existing.concat(incoming);

  // Đối khớp đáp án/ảnh/audio theo từng exam_key (giữ logic hiện có)
  const grouped = {};
  merged.forEach((q) => {
    if (!q.exam_key) return;
    if (!grouped[q.exam_key]) grouped[q.exam_key] = [];
    grouped[q.exam_key].push(q);
  });

  const finalQuestions = [];

  Object.keys(grouped).forEach((examKey) => {
    const list = grouped[examKey];

    const realQuestions = list.filter(
      (q) => q.questionText && !q.questionText.includes("(cần nhập nội dung)"),
    );
    const dummyQuestions = list.filter(
      (q) => q.questionText && q.questionText.includes("(cần nhập nội dung)"),
    );

    if (realQuestions.length > 0 && dummyQuestions.length > 0) {
      realQuestions.forEach((q) => {
        if (!q.correct_answer || q.needs_review) {
          const ansQ = dummyQuestions.find(
            (ak) => ak.number === q.number && ak.correct_answer,
          );
          if (ansQ) {
            q.correct_answer = ansQ.correct_answer;
            q.needs_review = false;
          }
        }
        const audioQ = dummyQuestions.find(
          (ak) => ak.number === q.number && ak.audio_path,
        );
        if (audioQ) q.audio_path = audioQ.audio_path;

        const imgQ = dummyQuestions.find(
          (ak) => ak.number === q.number && ak.image,
        );
        if (imgQ) q.image = imgQ.image;
      });
    }

    // Hợp nhất Transcript giữa các realQuestions trùng số
    const mergedRealQuestions = [];
    const numGroups = {};

    realQuestions.forEach((q) => {
      const key = `${q.section}_${q.number}`;
      if (!numGroups[key]) numGroups[key] = [];
      numGroups[key].push(q);
    });

    Object.keys(numGroups).forEach((key) => {
      const groupList = numGroups[key];
      if (groupList.length === 1) {
        const singleQ = groupList[0];
        if (
          singleQ.questionText &&
          singleQ.questionText.includes(":") &&
          singleQ.questionText.length > 10 &&
          !singleQ.transcript
        ) {
          singleQ.transcript = singleQ.questionText;
          singleQ.transcript_translation = singleQ.translation || "";
          singleQ.questionText = "Lắng nghe và chọn đáp án đúng.";
          singleQ.translation = "Lắng nghe và chọn đáp án đúng.";
        }
        mergedRealQuestions.push(singleQ);
      } else {
        const qWithTranscript = groupList.find(
          (q) =>
            (q.transcript && q.transcript.length > 0) ||
            (q.questionText &&
              q.questionText.includes(":") &&
              q.questionText.length > 10),
        );

        let qWithChoices = groupList.find(
          (q) =>
            q.source_label &&
            (q.source_label.toLowerCase().includes("paper") ||
              q.source_label.toLowerCase().includes("exam")),
        );
        if (!qWithChoices) {
          qWithChoices = groupList.find(
            (q) =>
              q.choices &&
              Object.values(q.choices).some(
                (v) => v !== "N/A" && !v.includes("Lựa chọn") && v !== "A",
              ),
          );
        }
        if (!qWithChoices) qWithChoices = groupList[0];

        if (qWithTranscript && qWithTranscript !== qWithChoices) {
          qWithChoices.transcript =
            qWithTranscript.transcript || qWithTranscript.questionText;
          qWithChoices.transcript_translation =
            qWithTranscript.transcript_translation ||
            qWithTranscript.translation ||
            "";
        }
        mergedRealQuestions.push(qWithChoices);
      }
    });

    if (mergedRealQuestions.length > 0)
      finalQuestions.push(...mergedRealQuestions);
    else finalQuestions.push(...list);
  });

  merged.forEach((q) => {
    if (!q.exam_key) finalQuestions.push(q);
  });

  // Khử trùng theo id
  const seen = new Set();
  const uniqueQuestions = [];
  finalQuestions.forEach((q) => {
    const qId =
      q.id ||
      `${q.topik_level}-${q.exam_key}-${q.section}-${q.number}`.replace(
        /\s+/g,
        "",
      );
    if (!seen.has(qId)) {
      seen.add(qId);
      q.id = qId;
      uniqueQuestions.push(q);
    }
  });

  return uniqueQuestions;
}

// Lưu câu hỏi TOPIK theo user layer
app.post("/api/topik/save-questions/user", (req, res) => {
  const { questions, userId } = req.body;
  if (!Array.isArray(questions))
    return res.status(400).json({ error: "Dữ liệu không hợp lệ" });
  const uid = userId || "";
  if (!uid) return res.status(400).json({ error: "Thiếu userId" });

  try {
    const existing = loadUserTopikQuestions(uid);
    const merged = normalizeAndMergeTopikQuestions(existing, questions);
    saveUserTopikQuestions(uid, merged);
    res.json({ success: true, saved: questions.length, total: merged.length });
  } catch (err) {
    console.error("Lỗi lưu topik user:", err);
    res.status(500).json({ error: err.message });
  }
});

// Lưu câu hỏi TOPIK theo temp session
app.post("/api/topik/save-questions/temp", (req, res) => {
  const { questions, tempId } = req.body;
  if (!Array.isArray(questions))
    return res.status(400).json({ error: "Dữ liệu không hợp lệ" });
  const tid = tempId || "";
  if (!tid) return res.status(400).json({ error: "Thiếu tempId" });

  try {
    const existing = loadUserTopikQuestions(tid);
    const merged = normalizeAndMergeTopikQuestions(existing, questions);
    saveUserTopikQuestions(tid, merged);
    res.json({ success: true, saved: questions.length, total: merged.length });
  } catch (err) {
    console.error("Lỗi lưu topik temp:", err);
    res.status(500).json({ error: err.message });
  }
});

// (giữ route cũ) Lưu câu hỏi TOPIK dùng kho chung
app.post("/api/topik/save-questions", (req, res) => {
  const { questions } = req.body;
  if (!Array.isArray(questions))
    return res.status(400).json({ error: "Dữ liệu không hợp lệ" });

  try {
    const existing = loadStore("questions");
    const finalQuestions = normalizeAndMergeTopikQuestions(existing, questions);
    saveStore("questions", finalQuestions);
    res.json({
      success: true,
      saved: questions.length,
      total: finalQuestions.length,
    });
  } catch (err) {
    console.error("Lỗi lưu topik kho chung:", err);
    res.status(500).json({ error: err.message });
  }
});

function extractQuestionNumberFromFilename(filename) {
  const match =
    filename.match(/(?:q|câu|cau|question|문제|번|_q|_c)(\d{1,2})\b/i) ||
    filename.match(/\b(?:q|c|cau|question)[\s_-]*(\d{1,2})\b/i);
  return match ? parseInt(match[1]) : null;
}

// API parse tài liệu/ảnh bất kỳ bằng Gemini hoặc Fallback
app.post("/api/parse-document", tempUpload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Không tìm thấy file tải lên." });
  }

  const filePath = req.file.path;
  const type = req.body.type || "book"; // "book" hoặc "topik"
  const level = req.body.level || "TOPIK I";
  const originalname = req.file.originalname;
  let relativeImagePath = null;

  try {
    const ext = path.extname(originalname).toLowerCase();
    const isAudio = [".mp3", ".wav", ".ogg", ".m4a"].includes(ext);
    const isImage = [".png", ".jpg", ".jpeg", ".webp"].includes(ext);

    // Xử lý tệp audio riêng cho TOPIK
    if (type === "topik" && isAudio) {
      const uploadDir = path.join(__dirname, "data/uploads/topik");
      if (!fs.existsSync(uploadDir))
        fs.mkdirSync(uploadDir, { recursive: true });

      const safeName = `topik_audio_${Date.now()}_${Math.random().toString(36).substring(2, 7)}${ext}`;
      const permanentPath = path.join(uploadDir, safeName);
      fs.copyFileSync(filePath, permanentPath);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      const qNum = extractQuestionNumberFromFilename(originalname);
      const relativePath = `data/uploads/topik/${safeName}`;

      return res.json({
        success: true,
        data: [
          {
            number: qNum,
            audio_path: relativePath,
            audio_scope: qNum ? "question" : "exam",
            questionText: qNum
              ? `Câu ${qNum} (cần nhập nội dung) - Audio`
              : "Audio toàn bài nghe (cần nhập nội dung)",
            choices: { A: "A", B: "B", C: "C", D: "D" },
            correct_answer: null,
            needs_review: true,
            section: "listening",
            exam_key: "",
          },
        ],
      });
    }

    // Xử lý tệp hình ảnh để trích xuất OCR đồng thời lưu trữ file
    if (type === "topik" && isImage) {
      const uploadDir = path.join(__dirname, "data/uploads/topik");
      if (!fs.existsSync(uploadDir))
        fs.mkdirSync(uploadDir, { recursive: true });

      const safeName = `topik_img_${Date.now()}_${Math.random().toString(36).substring(2, 7)}${ext}`;
      const permanentPath = path.join(uploadDir, safeName);
      fs.copyFileSync(filePath, permanentPath);
      relativeImagePath = `data/uploads/topik/${safeName}`;
    }

    const result = await documentParser.parse(
      filePath,
      type,
      level,
      originalname,
    );

    // Gán đường dẫn ảnh nếu có
    if (relativeImagePath && Array.isArray(result)) {
      result.forEach((q) => {
        q.image = relativeImagePath;
      });
    }

    // Xóa file tạm
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    res.json({ success: true, data: result });
  } catch (err) {
    console.error("Lỗi parse-document:", err.message);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    if (type === "topik" && relativeImagePath) {
      const qNum = extractQuestionNumberFromFilename(originalname);
      return res.json({
        success: true,
        data: [
          {
            number: qNum,
            image: relativeImagePath,
            image_scope: qNum ? "question" : "exam",
            questionText: qNum
              ? `Câu ${qNum} (cần nhập nội dung) - Hình ảnh`
              : "Hình ảnh bài thi (cần nhập nội dung)",
            choices: { A: "A", B: "B", C: "C", D: "D" },
            correct_answer: null,
            needs_review: true,
            section: "reading",
            exam_key: "",
          },
        ],
      });
    }
    res.status(500).json({ error: err.message });
  }
});

// Lấy danh sách đề thi đã nạp từ questions.json
app.get("/api/topik/uploaded-exams", (req, res) => {
  try {
    const questions = loadStore("questions");
    const examsMap = {};
    questions.forEach((q) => {
      if (!q.exam_key) return;
      if (!examsMap[q.exam_key]) {
        let title = q.source_label
          ? q.source_label.replace(/^📘\s*/, "")
          : `Đề thi ${q.exam_key}`;

        // Tạo tiêu đề đẹp nếu exam_key có định dạng TOPIK1_35 hoặc TOPIK2_60
        const keyMatch = q.exam_key.match(/TOPIK([12])_(\d+)/i);
        if (keyMatch) {
          const levelName = keyMatch[1] === "2" ? "II" : "I";
          const roundNum = parseInt(keyMatch[2]);
          title = `Kỳ thi TOPIK ${levelName} - Kỳ ${roundNum}`;
        }

        examsMap[q.exam_key] = {
          exam_key: q.exam_key,
          title: title,
          level: q.topik_level || "TOPIK I",
          questionCount: 0,
        };
      }
      examsMap[q.exam_key].questionCount++;
    });
    res.json(Object.values(examsMap));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Xóa đề thi theo exam_key
app.delete("/api/topik/exams/:examKey", (req, res) => {
  const { examKey } = req.params;
  try {
    let questions = loadStore("questions");
    const initialCount = questions.length;
    questions = questions.filter((q) => q.exam_key !== examKey);
    saveStore("questions", questions);
    res.json({ success: true, deletedCount: initialCount - questions.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── BOOKS APIS ──────────────────────────────────────────

// Upload sách
app.post("/api/books/upload", upload.single("book"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Thiếu file" });
  exec("npm run ingest", (error) => {
    if (error) {
      console.warn("Ingest warning:", error.message);
    }
    res.json({ success: true, filename: req.file.originalname });
  });
});

// Lấy danh sách sách
app.get("/api/books", (req, res) => {
  const p = path.join(__dirname, "knowledge-db/books-index.json");
  if (!fs.existsSync(p)) return res.json([]);
  try {
    res.json(JSON.parse(fs.readFileSync(p, "utf8")));
  } catch {
    res.json([]);
  }
});

// Xóa sách
app.delete("/api/books/:filename", (req, res) => {
  const filename = req.params.filename;

  // 1. Xóa file gốc trong private-knowledge/book nếu có
  const rawPath = path.join(__dirname, "private-knowledge/book", filename);
  if (fs.existsSync(rawPath)) {
    try {
      fs.unlinkSync(rawPath);
    } catch (e) {}
  }

  // 2. Xóa file trích xuất trong data/ nếu có
  const safeName = filename.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const extPath = path.join(__dirname, "data", `ext_${safeName}.js`);
  if (fs.existsSync(extPath)) {
    try {
      fs.unlinkSync(extPath);
    } catch (e) {}
  }

  // 3. Xóa khỏi books-index.json
  const idxPath = path.join(__dirname, "knowledge-db/books-index.json");
  if (fs.existsSync(idxPath)) {
    try {
      let index = JSON.parse(fs.readFileSync(idxPath, "utf8"));
      index = index.filter((b) => b.name !== filename);
      fs.writeFileSync(idxPath, JSON.stringify(index, null, 2));
    } catch {}
  }

  // 4. Chạy lại ingest nếu cần thiết
  exec("npm run ingest", () => {
    res.json({ success: true });
  });
});

// Reingest
app.post("/api/books/reingest", (req, res) => {
  exec("npm run ingest", (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// Lưu bản dịch sách
app.post("/api/books/save-translation", (req, res) => {
  const { fileName, content } = req.body;
  const savePath = path.join(
    __dirname,
    "knowledge-db",
    `trans_${fileName}.json`,
  );
  fs.writeFileSync(savePath, JSON.stringify(content, null, 2));
  res.json({ success: true });
});

// Lưu kiến thức trích xuất vào data/
app.post("/api/books/save-to-data", (req, res) => {
  const { vocabulary, grammar, bookName } = req.body;
  if (!bookName) return res.status(400).json({ error: "Thiếu tên sách" });
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filePath = path.join(__dirname, "data", `ext_${safeName}.js`);
  try {
    const content = `// Kiến thức trích xuất từ: ${bookName}\nwindow.extracted_${safeName} = ${JSON.stringify({ vocabulary, grammar }, null, 2)};`;
    fs.writeFileSync(filePath, content, "utf8");

    // Cập nhật books-index.json
    const idxPath = path.join(__dirname, "knowledge-db/books-index.json");
    let index = [];
    if (fs.existsSync(idxPath)) {
      try {
        index = JSON.parse(fs.readFileSync(idxPath, "utf8"));
      } catch {}
    }
    index = index.filter((b) => b.name !== bookName);
    index.unshift({
      name: bookName,
      vocabCount: vocabulary ? vocabulary.length : 0,
      grammarCount: grammar ? grammar.length : 0,
      processedAt: new Date().toISOString(),
    });
    fs.writeFileSync(idxPath, JSON.stringify(index, null, 2));

    res.json({
      success: true,
      message: `Kiến thức đã lưu vào data/ext_${safeName}.js`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── TRANSLATION API ──────────────────────────────────────
app.post("/api/translate-words", async (req, res) => {
  const { words } = req.body;
  if (!Array.isArray(words))
    return res.status(400).json({ error: "Dữ liệu không hợp lệ" });
  if (words.length === 0) return res.json({ success: true, translations: [] });

  try {
    // 1. Nạp từ điển cục bộ để tra cứu trước
    const vocabPath = path.join(__dirname, "knowledge-db/vocabulary.json");
    let localDict = [];
    if (fs.existsSync(vocabPath)) {
      try {
        localDict = JSON.parse(fs.readFileSync(vocabPath, "utf8"));
      } catch (e) {}
    }

    const translations = [];
    const wordsToTranslateExternal = [];

    words.forEach((w) => {
      const normW = String(w).trim().normalize("NFC");
      const found = localDict.find(
        (v) => (v.word || v.korean || "").normalize("NFC") === normW,
      );

      if (found && found.meaning && found.meaning !== "Cần cập nhật") {
        translations.push({
          korean: w,
          vietnamese: found.meaning,
          source: "Local DB",
        });
      } else {
        wordsToTranslateExternal.push(w);
      }
    });

    // 2. Nếu còn từ chưa có trong máy, mới dùng Google Translate
    if (wordsToTranslateExternal.length > 0) {
      const cleanedWords = wordsToTranslateExternal.map((w) =>
        String(w).replace(/\r?\n/g, " ").trim(),
      );
      const batchText = cleanedWords.join("\n");
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=${encodeURIComponent(batchText)}`;

      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP Error ${response.status}`);
      const data = await response.json();

      let translatedText = "";
      if (data && data[0]) {
        data[0].forEach((part) => {
          if (part && part[0]) {
            translatedText += part[0];
          }
        });
      }

      const meanings = translatedText.split("\n").map((m) => m.trim());
      meanings.forEach((m, idx) => {
        translations.push({
          korean: wordsToTranslateExternal[idx],
          vietnamese: m || "Chưa dịch",
        });
      });
    }

    res.json({ success: true, translations });
  } catch (err) {
    console.error("❌ Lỗi dịch tự động:", err.message);
    const translations = words.map((w) => ({
      korean: w,
      vietnamese: "Chưa dịch (Lỗi kết nối)",
    }));
    res.json({ success: true, translations });
  }
});

// ─── SYNC API ────────────────────────────────────────────
app.post("/api/sync", (req, res) => {
  const newItem = req.body;
  const vocabPath = path.join(__dirname, "knowledge-db/vocabulary.json");
  try {
    let vocab = [];
    if (fs.existsSync(vocabPath)) {
      vocab = JSON.parse(fs.readFileSync(vocabPath, "utf8"));
    }
    vocab.unshift({
      word: newItem.korean,
      meaning: newItem.vietnamese,
      source: "User Added",
      addedAt: new Date().toISOString(),
    });
    fs.writeFileSync(vocabPath, JSON.stringify(vocab, null, 2));
    res.json({ success: true, message: "Đã lưu từ vựng mới!" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ─── SEARCH API ──────────────────────────────────────────
app.post("/api/search", (req, res) => {
  const { query } = req.body;
  const results = offlineSearch.searchData(query);
  res.json({
    results: Array.isArray(results) ? results : [],
    message: typeof results === "string" ? results : null,
  });
});

// ─── HELPER FUNCTIONS ────────────────────────────────────
function normalizeTopikFolder(n) {
  n = n.toLowerCase();
  if (["exam", "exams", "de", "đề"].includes(n)) return "exam";
  if (["answer", "answers", "dap-an", "đáp án", "answer-key"].includes(n))
    return "answer";
  if (["audio", "mp3", "listening-audio"].includes(n)) return "audio";
  if (["reading", "doc", "read"].includes(n)) return "reading";
  if (["listening", "nghe"].includes(n)) return "listening";
  return n;
}

function detectExamKey(lv, fileName) {
  const name = fileName.toLowerCase();
  const roundMatch =
    name.match(/(\d+)(?:th|회|기|kỳ|round)?/i) || name.match(/(\d+)/);
  const round = roundMatch ? roundMatch[1].padStart(2, "0") : "UK";
  const levelKey = lv.toUpperCase().replace("TOPIK", "");
  return `TOPIK${levelKey}_${round}`;
}

// ─── SERVER START ────────────────────────────────────────
// ─── AUTH GUARD (front/back) ─────────────────────────────
// token hiện đang dùng ở FE/BE: localStorage.dinz_user_token
const REQUIRE_AUTH_PATHS = new Set([
  "/",
  "/index.html",
  "/dashboard",
  "/dashboard.html",
  "/chat",
  "/panel",
  "/admin",
  "/login",
  "/login.html",
  "/register",
  "/register.html",
]);

function requireAuth(req, res, next) {
  const token =
    (req.headers.authorization || "").match(/^Bearer\s+(.+)$/i)?.[1] ||
    req.cookies?.token ||
    req.query?.token ||
    null;

  // Vì project FE hiện dùng localStorage.dinz_user_token nên để bảo vệ minimal,
  // cho phép /api/auth/login và /login pages.
  if (
    req.path === "/api/auth/login" ||
    req.path === "/api/auth/logout" ||
    req.path === "/login" ||
    req.path === "/register" ||
    req.path === "/login.html" ||
    req.path === "/register.html"
  ) {
    return next();
  }

  // Các trang cần auth
  if (REQUIRE_AUTH_PATHS.has(req.path)) {
    // API server không nhận token từ localStorage, nên chỉ bảo vệ route HTML bằng redirect ở client.
    // Trả về 401 cho API, để tránh gọi sớm.
    if (req.path.startsWith("/api/")) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }

  next();
}

// Apply guard for HTML routes (server still serves static files)
app.use(requireAuth);

// user-layer API (auth + per-user books)
app.use(require("./api-user"));

const server = app.listen(PORT, () => {
  const url = `http://${DOMAIN}:${PORT}`;
  console.log(`\n====================================================`);
  console.log(`🚀 SERVER ĐANG CHẠY TẠI: ${url}`);
  console.log(`📂 Thư mục gốc: ${__dirname}`);
  console.log(`👉 Hãy mở trình duyệt và truy cập link trên để test.`);
  console.log(`====================================================\n`);

  if (!process.env.NODEMON_RESTART) {
    try {
      const start =
        process.platform === "win32"
          ? "start"
          : process.platform === "darwin"
            ? "open"
            : "xdg-open";
      exec(`${start} ${url}`);
    } catch (e) {
      console.log("🌐 Vui lòng mở trình duyệt thủ công.");
    }
  }
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error(`\n❌ LỖI: Cổng ${PORT} đã bị chiếm!`);
    console.log(`👉 Đổi PORT trong .env hoặc tắt tiến trình Node.js cũ.`);
    process.exit(1);
  }
});

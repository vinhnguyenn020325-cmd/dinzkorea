const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const cors = require("cors");
const fs = require("fs");
const multer = require("multer");
const db = require("./database");
const pdfParse = require("pdf-parse");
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

function sanitizeFilename(name) {
  let decoded = name || "unnamed";
  try {
    decoded = Buffer.from(name, "latin1").toString("utf8");
  } catch (e) {}

  // Remove unmatched surrogates (crucial for Windows filesystem!)
  decoded = decoded.replace(
    /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g,
    "",
  );

  // Keep only safe chars, remove dangerous characters for Windows filesystems (\\ / : * ? " < > |)
  decoded = decoded.replace(/[\\/:*?"<>|]/g, "_");

  // Strip control characters
  decoded = decoded.replace(/[\x00-\x1f\x7f]/g, "");

  return decoded.trim() || "file";
}

// Multer cho temp uploads (hỗ trợ mọi file, bao gồm scan/ảnh)
const tempUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dest = path.join(__dirname, "private-knowledge/temp");
      cb(null, dest);
    },
    filename: (req, file, cb) => {
      cb(null, Date.now() + "_" + sanitizeFilename(file.originalname));
    },
  }),
});

// Cấu hình multer upload sách
const bookStorage = multer.diskStorage({
  destination: (req, file, cb) =>
    cb(null, path.join(__dirname, "private-knowledge/book/")),
  filename: (req, file, cb) => {
    cb(null, sanitizeFilename(file.originalname));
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
app.get(["/admin", "/admin.html"], (req, res) => {
  // Thêm dòng này để phục vụ trang admin
  res.sendFile(path.join(__dirname, "admin.html"));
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

// ─── CHAT API (Tra cứu thông minh - không AI) ─────────────────────
app.post("/api/chat", async (req, res) => {
  try {
    // Chuyển tiếp sang handler offline logic để FE dùng được
    const chatHandler = require("./api/chat");
    return await chatHandler(req, res);
  } catch (e) {
    return res.json({ reply: "❌ Lỗi chat: " + (e.message || String(e)) });
  }
});

// ─── TOPIK IMPORT API (Regex nâng cao) ──────────────────────
app.post("/api/topik/import/:fileId", async (req, res) => {
  const { fileId } = req.params;
  try {
    // 1. Lấy thông tin tệp từ database
    const file = db.prepare("SELECT * FROM files WHERE id = ?").get(fileId);
    if (!file)
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy metadata của tệp." });

    // 2. Trích xuất văn bản từ PDF
    const dataBuffer = fs.readFileSync(file.path);
    const data = await pdfParse(dataBuffer);
    const rawText = data.text.normalize("NFC").replace(/\r\n/g, "\n");

    if (!rawText || rawText.trim().length < 50) {
      throw new Error("PDF không có lớp văn bản hoặc quá ngắn để bóc tách.");
    }

    // 3. Logic Regex nâng cao để phân tách câu hỏi
    // Tách theo số thứ tự (ví dụ: 1., [2], 3))
    const qBlocks = rawText.split(/\n\s*(?=\d{1,2}[\.\]\)])/);
    const insertStmt = db.prepare(`
      INSERT INTO topik_questions (exam_key, number, question_text, passage_text, choice_a, choice_b, choice_c, choice_d, source_file_id, raw_text)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let count = 0;
    const examKey = file.original_name.replace(/\.[^/.]+$/, "");

    for (const block of qBlocks) {
      // Regex lấy số câu và nội dung thô
      const qMatch = block.match(/^\s*(\d{1,2})[\.\]\)]?\s*([\s\S]+)/);
      if (!qMatch) continue;

      const num = parseInt(qMatch[1]);
      let content = qMatch[2].trim();

      // Tìm Passage (văn bản dẫn) trong <보기> hoặc sau dấu ※
      let passage = "";
      if (content.includes("※") || content.includes("<보기>")) {
        const passageParts = content.split(/※|<보기>|\[보기\]/);
        passage = passageParts[passageParts.length - 1]
          .split(/[①②③④]/)[0]
          .trim();
        content = passageParts[0].trim();
      }

      // Trích xuất 4 lựa chọn (hỗ trợ cả ①②③④ và 1)2)3)4))
      const choiceMarkers = /[①②③④❶❷❸❹]|[1-4]\)/g;
      const choices = content
        .split(choiceMarkers)
        .map((c) => c.trim())
        .filter((c) => c.length > 0);

      // Làm sạch Question Text (loại bỏ phần lựa chọn đã tách)
      let questionText = content.split(choiceMarkers)[0].trim();

      // Nếu question text quá dài (>250 ký tự) mà chưa tách được passage, coi nó là passage
      if (questionText.length > 250 && !passage) {
        passage = questionText;
        questionText = "Chọn đáp án đúng dựa trên nội dung.";
      }

      insertStmt.run(
        examKey,
        num,
        questionText,
        passage,
        choices[0] || "A",
        choices[1] || "B",
        choices[2] || "C",
        choices[3] || "D",
        fileId,
        block,
      );
      count++;
    }

    res.json({
      success: true,
      message: `Thành công! Đã bóc tách được ${count} câu hỏi.`,
      data: { count },
    });
  } catch (err) {
    console.error("Lỗi Import TOPIK:", err);
    res
      .status(500)
      .json({ success: false, message: "Lỗi hệ thống", error: err.message });
  }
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

  // Cập nhật audio toàn bài vào store nếu có
  const examAudios = incoming.filter(
    (q) => q.audio_path && q.audio_scope === "exam" && q.exam_key,
  );
  if (examAudios.length > 0) {
    try {
      const audioStore = loadStore("audio");
      let modified = false;
      examAudios.forEach((ea) => {
        const index = audioStore.findIndex((a) => a.exam_key === ea.exam_key);
        const newItem = {
          id: `${ea.exam_key}_audio`.replace(/\s+/g, ""),
          exam_key: ea.exam_key,
          file_path: ea.audio_path,
          file_name: path.basename(ea.audio_path),
          is_full_exam_audio: true,
          title: ea.source_label
            ? ea.source_label.replace(/^[📘📂]\s*/, "")
            : `Audio ${ea.exam_key}`,
        };
        if (index !== -1) {
          audioStore[index] = newItem;
        } else {
          audioStore.push(newItem);
        }
        modified = true;
      });
      if (modified) {
        saveStore("audio", audioStore);
      }
    } catch (err) {
      console.error("Lỗi lưu audio toàn bài:", err);
    }
  }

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

app.post("/api/parse-document", tempUpload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "Không tìm thấy file tải lên." });
  }

  const filePath = req.file.path;
  const type = req.body.type || "book";
  const level = req.body.level || "TOPIK I";
  const originalname = req.file.originalname;
  let relativeImagePath = null;

  try {
    const ext = path.extname(originalname).toLowerCase();
    const isAudio = [".mp3", ".wav", ".ogg", ".m4a"].includes(ext);
    const isImage = [".png", ".jpg", ".jpeg", ".webp"].includes(ext);

    if (type === "topik" && isAudio) {
      const uploadDir = path.join(__dirname, "data/uploads/topik");
      if (!fs.existsSync(uploadDir))
        fs.mkdirSync(uploadDir, { recursive: true });

      const safeName = `topik_audio_${Date.now()}_${Math.random().toString(36).substring(2, 7)}${ext}`;
      const permanentPath = path.join(uploadDir, safeName);
      fs.copyFileSync(filePath, permanentPath);

      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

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

    if (relativeImagePath) {
      if (Array.isArray(result)) {
        result.forEach((q) => {
          q.image = relativeImagePath;
        });
      } else if (result && Array.isArray(result.questions)) {
        result.questions.forEach((q) => {
          q.image = relativeImagePath;
        });
      }
    }

    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    res.json({ success: true, data: result });
  } catch (err) {
    console.error("Lỗi parse-document:", err.message);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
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

app.get("/api/topik/uploaded-exams", (req, res) => {
  try {
    const questions = loadStore("questions");
    const audioList = loadStore("audio");
    const examsMap = {};

    questions.forEach((q) => {
      if (!q.exam_key) return;
      if (!examsMap[q.exam_key]) {
        let title = q.source_label
          ? q.source_label.replace(/^📘\s*/, "")
          : `Đề thi ${q.exam_key}`;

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
          hasAudio: false,
          hasAnswers: false,
        };
      }
      examsMap[q.exam_key].questionCount++;
      if (q.audio_path) examsMap[q.exam_key].hasAudio = true;
      if (q.correct_answer && q.correct_answer !== "A" && !q.needs_review) {
        examsMap[q.exam_key].hasAnswers = true;
      }
    });

    // Check if there is an audio in audioList matching the exam_key
    Object.keys(examsMap).forEach((key) => {
      const hasAudioInList = audioList.some((a) => a.exam_key === key);
      if (hasAudioInList) examsMap[key].hasAudio = true;
    });

    res.json(Object.values(examsMap));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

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

app.post("/api/books/upload", upload.single("book"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Thiếu file" });
  const { exec } = require("child_process");
  const util = require("util");
  const execPromise = util.promisify(exec);
  try {
    await execPromise("npm run ingest");
    res.json({ success: true, filename: req.file.originalname });
  } catch (error) {
    console.warn("Ingest warning:", error.message);
    res.json({
      success: true,
      filename: req.file.originalname,
      ingestWarning: error.message,
    });
  }
});

app.get("/api/books", (req, res) => {
  const p = path.join(__dirname, "knowledge-db/books-index.json");
  if (!fs.existsSync(p)) return res.json([]);
  try {
    res.json(JSON.parse(fs.readFileSync(p, "utf8")));
  } catch {
    res.json([]);
  }
});

app.get("/api/books/ext/:bookName", (req, res) => {
  const bookName = req.params.bookName;
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filePath = path.join(__dirname, "data", `ext_${safeName}.js`);
  if (!fs.existsSync(filePath)) {
    return res
      .status(404)
      .json({ error: "Không tìm thấy dữ liệu trích xuất của sách này." });
  }
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const jsonMatch = content.match(
      /window\.extracted_[a-z0-9_]+\s*=\s*([\s\S]+?);/,
    );
    if (jsonMatch) {
      const data = JSON.parse(jsonMatch[1]);
      res.json({
        success: true,
        vocabulary: data.vocabulary || [],
        grammar: data.grammar || [],
      });
    } else {
      res
        .status(500)
        .json({
          error: "Không thể phân tích định dạng file dữ liệu của sách.",
        });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/books/:filename", (req, res) => {
  const filename = req.params.filename;

  const rawPath = path.join(__dirname, "private-knowledge/book", filename);
  if (fs.existsSync(rawPath)) {
    try {
      fs.unlinkSync(rawPath);
    } catch (e) {}
  }

  const safeName = filename.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const extPath = path.join(__dirname, "data", `ext_${safeName}.js`);
  if (fs.existsSync(extPath)) {
    try {
      fs.unlinkSync(extPath);
    } catch (e) {}
  }

  const idxPath = path.join(__dirname, "knowledge-db/books-index.json");
  if (fs.existsSync(idxPath)) {
    try {
      let index = JSON.parse(fs.readFileSync(idxPath, "utf8"));
      index = index.filter((b) => b.name !== filename);
      fs.writeFileSync(idxPath, JSON.stringify(index, null, 2));
    } catch {}
  }

  exec("npm run ingest", () => {
    res.json({ success: true });
  });
});

app.post("/api/books/reingest", (req, res) => {
  exec("npm run ingest", (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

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

app.get("/api/books/notes/:bookName", (req, res) => {
  const bookName = req.params.bookName;
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filePath = path.join(
    __dirname,
    "knowledge-db",
    `notes_${safeName}.txt`,
  );
  if (!fs.existsSync(filePath)) {
    return res.json({ success: true, notes: "" });
  }
  try {
    const notes = fs.readFileSync(filePath, "utf8");
    res.json({ success: true, notes });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/books/notes/:bookName", (req, res) => {
  const bookName = req.params.bookName;
  const { notes } = req.body;
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filePath = path.join(
    __dirname,
    "knowledge-db",
    `notes_${safeName}.txt`,
  );
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, notes || "", "utf8");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/books/save-to-data", (req, res) => {
  const auth = req.headers.authorization || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const token = m ? m[1] : null;
  const { verifyToken } = require("./auth");
  const SECRET = process.env.USER_LAYER_SECRET || "dev-secret-change-me";
  const payload = verifyToken(token, SECRET);
  if (!payload || !payload.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  const userId = payload.userId;
  const { vocabulary, grammar, bookName, rawText } = req.body;
  if (!bookName) return res.status(400).json({ error: "Thiếu tên sách" });
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  // Store per-user extracted data
  const safeId = (id) => String(id || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const userRoot = path.join(
    __dirname,
    "private-knowledge-user",
    safeId(userId),
  );
  const filePath = path.join(userRoot, `ext_${safeName}.js`);
  try {
    const content = `// Kiến thức trích xuất từ: ${bookName}\nwindow.extracted_${safeName} = ${JSON.stringify(
      { vocabulary, grammar, rawText: rawText || "" },
      null,
      2,
    )};`;
    // Ensure directory exists
    if (!fs.existsSync(userRoot)) fs.mkdirSync(userRoot, { recursive: true });
    fs.writeFileSync(filePath, content, "utf8");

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

// Helper dịch tiếng Hàn sang tiếng Việt miễn phí (Không dùng bất kỳ AI nào)
async function translateTextFree(text) {
  if (!text || !text.trim()) return "";
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=${encodeURIComponent(text)}`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const data = await res.json();
    if (data && data[0]) {
      let translated = "";
      data[0].forEach((part) => {
        if (part && part[0]) {
          translated += part[0];
        }
      });
      return translated.trim();
    }
  } catch (e) {
    console.error("❌ Free Translate Error:", e.message);
  }
  return text; // fallback
}

// ─── TRANSLATION API (NỘI BỘ KẾT HỢP DỊCH MIỄN PHÍ - KHÔNG DÙNG AI) ─────────────
app.post("/api/translate-words", async (req, res) => {
  const { words } = req.body;
  if (!Array.isArray(words))
    return res.status(400).json({ error: "Dữ liệu không hợp lệ" });
  if (words.length === 0) return res.json({ success: true, translations: [] });

  try {
    const vocabPath = path.join(__dirname, "knowledge-db/vocabulary.json");
    let localDict = [];
    if (fs.existsSync(vocabPath)) {
      try {
        localDict = JSON.parse(fs.readFileSync(vocabPath, "utf8"));
      } catch (e) {}
    }

    const translations = [];
    for (const w of words) {
      const normW = String(w).trim().normalize("NFC");
      const found = localDict.find(
        (v) => (v.word || v.korean || "").normalize("NFC") === normW,
      );

      if (
        found &&
        found.meaning &&
        found.meaning !== "Cần cập nhật" &&
        found.meaning !== "Chưa dịch"
      ) {
        translations.push({
          korean: w,
          vietnamese: found.meaning,
          source: "Local DB",
        });
      } else {
        // Dịch bằng Google Translate gtx miễn phí
        const translated = await translateTextFree(normW);
        translations.push({
          korean: w,
          vietnamese: translated || "Chưa dịch",
          source: "Google Translate Free",
        });
        // Nghỉ ngắn tránh bị rate limit
        await new Promise((r) => setTimeout(r, 80));
      }
    }

    return res.json({ success: true, translations });
  } catch (err) {
    console.error("❌ Lỗi translate-words:", err.message);
    const translations = words.map((w) => ({
      korean: w,
      vietnamese: "Chưa dịch",
      source: "Error",
    }));
    return res.json({ success: true, translations });
  }
});

// Endpoint dịch đoạn văn nâng cao (miễn phí, không dùng bất kỳ AI nào)
app.post("/api/translate-paragraph", async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "Thiếu đoạn văn bản cần dịch" });
  }
  try {
    const translated = await translateTextFree(text);
    return res.json({ success: true, translated });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
});

app.post("/api/sync", (req, res) => {
  const newItem = req.body;
  const isGrammar = newItem.type === "grammar";

  if (isGrammar) {
    const grammarPath = path.join(__dirname, "knowledge-db/grammar.json");
    try {
      let grammar = [];
      if (fs.existsSync(grammarPath)) {
        grammar = JSON.parse(fs.readFileSync(grammarPath, "utf8"));
      }
      grammar.unshift({
        pattern: newItem.form || newItem.korean,
        meaning: newItem.vietnamese || newItem.meaning,
        example_ko: newItem.example || "",
        example_vi: newItem.exampleMeaning || "",
        source: newItem.source || "User Added",
        addedAt: new Date().toISOString(),
      });
      fs.writeFileSync(grammarPath, JSON.stringify(grammar, null, 2));
      res.json({ success: true, message: "Đã lưu ngữ pháp mới!" });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  } else {
    const vocabPath = path.join(__dirname, "knowledge-db/vocabulary.json");
    try {
      let vocab = [];
      if (fs.existsSync(vocabPath)) {
        vocab = JSON.parse(fs.readFileSync(vocabPath, "utf8"));
      }
      vocab.unshift({
        word: newItem.korean,
        meaning: newItem.vietnamese,
        example_ko: newItem.example || "",
        example_vi: newItem.exampleMeaning || "",
        source: newItem.source || "User Added",
        addedAt: new Date().toISOString(),
      });
      fs.writeFileSync(vocabPath, JSON.stringify(vocab, null, 2));
      res.json({ success: true, message: "Đã lưu từ vựng mới!" });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  }
});

// ─── SEARCH API ────────────────────────────────────────────
app.post("/api/search", (req, res) => {
  const { query } = req.body;
  const results = offlineSearch.searchData(query);
  res.json({
    results: Array.isArray(results) ? results : [],
    message: typeof results === "string" ? results : null,
  });
});

// ─── ADMIN API (QUẢN LÝ DỮ LIỆU GỐC) ────────────────────────

// API để lấy dữ liệu gốc từ /data/base
app.get("/api/admin/data", (req, res) => {
  try {
    const vocabPath = path.join(__dirname, "data/base/vocabulary.js");
    const grammarPath = path.join(__dirname, "data/base/grammar.js");

    // Dùng require() để đọc file module.exports
    // Xóa cache để luôn đọc được file mới nhất sau khi ghi
    delete require.cache[require.resolve(vocabPath)];
    delete require.cache[require.resolve(grammarPath)];

    const vocabulary = require(vocabPath);
    const grammar = require(grammarPath);

    res.json({ vocabulary, grammar });
  } catch (err) {
    res.status(500).json({ error: "Không thể đọc file dữ liệu gốc." });
  }
});

// API để lưu dữ liệu mới vào file gốc
app.post("/api/admin/save", (req, res) => {
  const { vocabulary, grammar } = req.body;
  if (!Array.isArray(vocabulary) || !Array.isArray(grammar)) {
    return res.status(400).json({ error: "Dữ liệu không hợp lệ." });
  }

  try {
    const vocabPath = path.join(__dirname, "data/base/vocabulary.js");
    const grammarPath = path.join(__dirname, "data/base/grammar.js");

    const vocabContent = `module.exports = ${JSON.stringify(vocabulary, null, 2)};`;
    const grammarContent = `module.exports = ${JSON.stringify(grammar, null, 2)};`;

    fs.writeFileSync(vocabPath, vocabContent, "utf8");
    fs.writeFileSync(grammarPath, grammarContent, "utf8");

    res.json({ success: true });
  } catch (err) {
    res
      .status(500)
      .json({ error: "Không thể ghi file dữ liệu: " + err.message });
  }
});

// NOTE: phần dưới đây giữ nguyên các helper còn lại trong file gốc
// Nếu file gốc có các hàm helper khác (normalizeTopikFolder/detectExamKey/offlineSearch init/require...),
// cần được giữ nguyên để không phá runtime.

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

  if (REQUIRE_AUTH_PATHS.has(req.path)) {
    if (req.path.startsWith("/api/")) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }

  next();
}

app.use(requireAuth);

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

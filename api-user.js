const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const crypto = require("crypto");

const { signToken, verifyToken, hashPassword } = require("./auth");
const documentParser = require("./document-parser");

const router = express.Router();

const SECRET = process.env.USER_LAYER_SECRET || "dev-secret-change-me";
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

function ensureDir(p) {
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
}

function safeId(id) {
  // chỉ giữ [a-zA-Z0-9_-]
  return String(id || "").replace(/[^a-zA-Z0-9_-]/g, "");
}

function sanitizeFilename(name) {
  let decoded = name || "unnamed";
  try {
    decoded = Buffer.from(name, "latin1").toString("utf8");
  } catch (e) {}
  
  // Remove unmatched surrogates (crucial for Windows filesystem!)
  decoded = decoded.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g, "");
  
  // Keep only safe chars, remove dangerous characters for Windows filesystems (\\ / : * ? " < > |)
  decoded = decoded.replace(/[\\/:*?"<>|]/g, "_");
  
  // Strip control characters
  decoded = decoded.replace(/[\x00-\x1f\x7f]/g, "");
  
  return decoded.trim() || "file";
}

function getUserRoot(userId) {
  return path.join(__dirname, "private-knowledge-user", safeId(userId));
}

function readUserJson(userId, filename) {
  const userRoot = getUserRoot(userId);
  const filePath = path.join(userRoot, filename);
  if (!fs.existsSync(filePath)) return [];
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    return [];
  }
}

function writeUserJson(userId, filename, data) {
  const userRoot = getUserRoot(userId);
  const filePath = path.join(userRoot, filename);
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function getUserBookDir(userId) {
  const root = getUserRoot(userId);
  const p = path.join(root, "book");
  ensureDir(p);
  return p;
}

function getUserTempDir(userId) {
  const root = getUserRoot(userId);
  const p = path.join(root, "temp");
  ensureDir(p);
  return p;
}

function getUserDataIndexPath(userId) {
  const root = getUserRoot(userId);
  ensureDir(root);
  return path.join(root, "books-index-user.json");
}

function loadUserBooksIndex(userId) {
  const idxPath = getUserDataIndexPath(userId);
  if (!fs.existsSync(idxPath)) return [];
  try {
    return JSON.parse(fs.readFileSync(idxPath, "utf8"));
  } catch {
    return [];
  }
}

function saveUserBooksIndex(userId, list) {
  const idxPath = getUserDataIndexPath(userId);
  fs.writeFileSync(idxPath, JSON.stringify(list, null, 2), "utf8");
}

function getUserExtFilePath(userId, safeName) {
  return path.join(getUserRoot(userId), `ext_${safeName}.json`);
}

function authMiddleware(req, res, next) {
  // Client gửi Authorization: Bearer <token>
  const auth = req.headers.authorization || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  const token = m ? m[1] : null;
  const payload = verifyToken(token, SECRET);
  if (!payload || !payload.userId) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  req.userId = payload.userId;
  next();
}

router.post("/api/auth/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password)
    return res.status(400).json({ error: "Missing fields" });
  const userKey = safeId(username);
  const usersDir = path.join(__dirname, "private-knowledge-user", "_users");
  ensureDir(usersDir);
  const usersFile = path.join(usersDir, "users.json");
  let users = fs.existsSync(usersFile)
    ? JSON.parse(fs.readFileSync(usersFile, "utf8"))
    : [];
  if (users.find((u) => u.username === userKey))
    return res.status(400).json({ error: "User exists" });

  const salt = crypto.randomBytes(16).toString("hex");
  const pwHash = hashPassword(password, salt);
  users.push({ username: userKey, pwHash, salt });
  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));

  // Tạo cấu trúc thư mục cho user mới
  const userRoot = getUserRoot(userKey);
  ensureDir(path.join(userRoot, "books"));
  ensureDir(path.join(userRoot, "topik/exam"));
  ensureDir(path.join(userRoot, "topik/answer"));
  ensureDir(path.join(userRoot, "topik/audio"));
  ensureDir(path.join(userRoot, "topik/image"));
  ensureDir(path.join(userRoot, "uploads"));

  res.json({ success: true });
});

router.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  const userKey = safeId(username);
  const usersFile = path.join(
    __dirname,
    "private-knowledge-user/_users/users.json",
  );
  if (!fs.existsSync(usersFile))
    return res.status(401).json({ error: "No users" });
  const users = JSON.parse(fs.readFileSync(usersFile, "utf8"));
  const user = users.find((u) => u.username === userKey);
  if (!user || hashPassword(password, user.salt) !== user.pwHash) {
    return res.status(401).json({ error: "Invalid credentials" });
  }
  const token = signToken({ userId: userKey }, SECRET, TOKEN_TTL_MS);
  res.json({ success: true, token, userId: userKey });
});

router.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ success: true, userId: req.userId });
});

// --- USER DATA APIS ---

router.get("/api/user/vocabulary", authMiddleware, (req, res) => {
  res.json(readUserJson(req.userId, "vocabulary.json"));
});

router.post("/api/user/vocabulary", authMiddleware, (req, res) => {
  let list = readUserJson(req.userId, "vocabulary.json");
  const newItem = { id: Date.now(), ...req.body, source_type: "manual" };
  list.unshift(newItem);
  writeUserJson(req.userId, "vocabulary.json", list);
  res.json({ success: true, data: newItem });
});

router.delete("/api/user/vocabulary/:korean", authMiddleware, (req, res) => {
  const korean = req.params.korean;
  let list = readUserJson(req.userId, "vocabulary.json");
  const next = list.filter((item) => (item.korean || item.word) !== korean);
  writeUserJson(req.userId, "vocabulary.json", next);
  res.json({ success: true });
});

router.get("/api/user/grammar", authMiddleware, (req, res) => {
  res.json(readUserJson(req.userId, "grammar.json"));
});

router.post("/api/user/grammar", authMiddleware, (req, res) => {
  let list = readUserJson(req.userId, "grammar.json");
  const newItem = { id: Date.now(), ...req.body, source_type: "manual" };
  list.unshift(newItem);
  writeUserJson(req.userId, "grammar.json", list);
  res.json({ success: true, data: newItem });
});

router.delete("/api/user/grammar/:form", authMiddleware, (req, res) => {
  const form = req.params.form;
  let list = readUserJson(req.userId, "grammar.json");
  const next = list.filter((item) => (item.form || item.pattern) !== form);
  writeUserJson(req.userId, "grammar.json", next);
  res.json({ success: true });
});

router.get("/api/user/search", authMiddleware, (req, res) => {
  const q = String(req.query.q || "").toLowerCase();
  const vocab = readUserJson(req.userId, "vocabulary.json").filter(
    (v) =>
      v.korean.toLowerCase().includes(q) ||
      v.vietnamese.toLowerCase().includes(q),
  );
  const grammar = readUserJson(req.userId, "grammar.json").filter(
    (g) =>
      g.pattern.toLowerCase().includes(q) ||
      g.meaning.toLowerCase().includes(q),
  );
  const topik = readUserJson(req.userId, "topik/topik_questions.json").filter(
    (t) => (t.question_text || "").toLowerCase().includes(q),
  );

  if (!vocab.length && !grammar.length && !topik.length) {
    return res.json({
      success: true,
      message: "Kho dữ liệu của bạn chưa có thông tin này.",
      data: { vocabulary: [], grammar: [], topik: [] },
    });
  }
  res.json({ success: true, data: { vocabulary: vocab, grammar, topik } });
});

router.get("/api/user/debug/storage", authMiddleware, (req, res) => {
  const userId = req.userId;
  res.json({
    success: true,
    data: {
      userId,
      books: loadUserBooksIndex(userId).length,
      vocabulary: readUserJson(userId, "vocabulary.json").length,
      grammar: readUserJson(userId, "grammar.json").length,
      topikQuestions: readUserJson(userId, "topik/topik_questions.json").length,
    },
  });
});

router.post("/api/auth/logout", (req, res) => {
  res.json({ success: true });
});

// Upload & parse sách per-user
router.post(
  "/api/user/books/upload",
  authMiddleware,
  multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => {
        cb(null, getUserTempDir(req.userId));
      },
      filename: (req, file, cb) => {
        cb(null, Date.now() + "_" + sanitizeFilename(file.originalname));
      },
    }),
  }).single("book"),
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ error: "Thiếu file" });
      const filePath = req.file.path;
      const originalname = req.file.originalname;

      const result = await documentParser.parse(
        filePath,
        "book",
        "TOPIK I",
        originalname,
      );
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

      // documentParser.parse output format chưa chắc thống nhất; giữ theo pattern đang dùng trong client
      const vocabulary =
        (result && result.vocabulary) ||
        (result && result[0] && result[0].vocabulary) ||
        result?.vocabulary ||
        [];
      const grammar =
        (result && result.grammar) ||
        (result && result[0] && result[0].grammar) ||
        result?.grammar ||
        [];

      // Thực tế project này thường trả về {vocabulary, grammar} trong api/parse-document (server.js).
      // Nên nếu parser trả array câu OCR thì fallback: không parse được sẽ return.
      const vocabArr = Array.isArray(vocabulary) ? vocabulary : [];
      const grammarArr = Array.isArray(grammar) ? grammar : [];

      const safeName = String(originalname)
        .replace(/[^a-z0-9]/gi, "_")
        .toLowerCase();

      const extPath = getUserExtFilePath(req.userId, safeName);
      fs.writeFileSync(
        extPath,
        JSON.stringify(
          {
            bookName: originalname,
            vocabulary: vocabArr,
            grammar: grammarArr,
            rawText: result?.rawText || "",
            processedAt: new Date().toISOString(),
          },
          null,
          2,
        ),
        "utf8",
      );

      // Update index
      const idx = loadUserBooksIndex(req.userId);
      const existing = idx.find((b) => b.name === originalname);
      const item = {
        name: originalname,
        vocabCount: vocabArr.length,
        grammarCount: grammarArr.length,
        processedAt: new Date().toISOString(),
        extFile: path.basename(extPath),
      };

      const next = idx.filter((b) => b.name !== originalname);
      next.unshift(item);
      saveUserBooksIndex(req.userId, next);

      return res.json({
        success: true,
        bookName: originalname,
        vocabCount: vocabArr.length,
        grammarCount: grammarArr.length,
      });
    } catch (e) {
      return res.status(500).json({ error: e.message || "parse failed" });
    }
  },
);

// List per-user books
router.get("/api/user/books", authMiddleware, (req, res) => {
  const idx = loadUserBooksIndex(req.userId);
  res.json(Array.isArray(idx) ? idx : []);
});

// Get per-user book knowledge for rendering into vocab/grammar arrays
router.get("/api/user/books/ext/:bookName", authMiddleware, (req, res) => {
  const bookName = req.params.bookName;
  const idx = loadUserBooksIndex(req.userId);
  const found = idx.find((b) => b.name === bookName);
  if (!found) return res.status(404).json({ error: "Not found" });

  const safeName = String(bookName)
    .replace(/[^a-z0-9]/gi, "_")
    .toLowerCase();
  const extPath = getUserExtFilePath(req.userId, safeName);
  if (!fs.existsSync(extPath))
    return res.status(404).json({ error: "Ext not found" });

  const content = JSON.parse(fs.readFileSync(extPath, "utf8"));
  res.json({
    success: true,
    vocabulary: content.vocabulary || [],
    grammar: content.grammar || [],
    rawText: content.rawText || "",
  });
});

// Xóa sách per-user
router.delete("/api/user/books/:filename", authMiddleware, (req, res) => {
  const filename = req.params.filename;
  const userId = req.userId;

  // Xóa file trích xuất trong thư mục user
  const safeName = filename.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const extPath = getUserExtFilePath(userId, safeName);
  if (fs.existsSync(extPath)) {
    try {
      fs.unlinkSync(extPath);
    } catch (e) {}
  }

  // Xóa khỏi books-index-user.json
  try {
    let index = loadUserBooksIndex(userId);
    index = index.filter((b) => b.name !== filename);
    saveUserBooksIndex(userId, index);
  } catch (err) {}

  res.json({ success: true });
});

// Get per-user book notes
router.get("/api/user/books/notes/:bookName", authMiddleware, (req, res) => {
  const bookName = req.params.bookName;
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filePath = path.join(getUserRoot(req.userId), `notes_${safeName}.txt`);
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

// Save per-user book notes
router.post("/api/user/books/notes/:bookName", authMiddleware, (req, res) => {
  const bookName = req.params.bookName;
  const { notes } = req.body;
  const safeName = bookName.replace(/[^a-z0-9]/gi, "_").toLowerCase();
  const filePath = path.join(getUserRoot(req.userId), `notes_${safeName}.txt`);
  try {
    ensureDir(path.dirname(filePath));
    fs.writeFileSync(filePath, notes || "", "utf8");
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

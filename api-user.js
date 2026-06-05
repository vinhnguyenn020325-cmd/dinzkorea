const express = require("express");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const crypto = require("crypto");

const { signToken, verifyToken } = require("./auth");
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

function getUserRoot(userId) {
  return path.join(__dirname, "private-knowledge-user", safeId(userId));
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

router.post("/api/auth/login", (req, res) => {
  // Login đơn giản: username + password, lưu username -> password hash trong file (local)
  const { username, password } = req.body || {};
  if (!username || !password)
    return res.status(400).json({ error: "Missing username/password" });

  const userKey = safeId(username);
  const usersDir = path.join(__dirname, "private-knowledge-user", "_users");
  ensureDir(usersDir);
  const usersFile = path.join(usersDir, "users.json");
  let users = [];
  if (fs.existsSync(usersFile)) {
    try {
      users = JSON.parse(fs.readFileSync(usersFile, "utf8"));
    } catch {
      users = [];
    }
  }

  const pwHash = crypto
    .createHash("sha256")
    .update(String(password))
    .digest("hex");

  const existing = users.find((u) => u.username === userKey);
  if (!existing) {
    users.unshift({ username: userKey, pwHash });
    fs.writeFileSync(usersFile, JSON.stringify(users, null, 2), "utf8");
  } else {
    if (existing.pwHash !== pwHash) {
      return res.status(401).json({ error: "Wrong password" });
    }
  }

  const token = signToken({ userId: userKey }, SECRET, TOKEN_TTL_MS);
  res.json({ success: true, token, userId: userKey });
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
        let decodedName = file.originalname;
        try {
          decodedName = Buffer.from(file.originalname, "latin1").toString(
            "utf8",
          );
        } catch {}
        cb(null, Date.now() + "_" + decodedName);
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

module.exports = router;

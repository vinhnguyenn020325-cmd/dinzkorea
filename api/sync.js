const fs = require("fs");
const path = require("path");
const vm = require("vm");

/**
 * Hàm tải thư viện chung từ file data/library.js
 */
function loadSharedLibrary() {
  const filePath = path.join(__dirname, "..", "data", "user_added.js");
  try {
    const source = fs.readFileSync(filePath, "utf8");
    const sandbox = { window: {}, module: { exports: {} }, exports: {} };
    vm.createContext(sandbox);
    vm.runInContext(source, sandbox, { filename: filePath });

    return {
      vocabulary: Array.isArray(sandbox.window.userVocabulary)
        ? sandbox.window.userVocabulary
        : [],
      grammar: Array.isArray(sandbox.window.userGrammar)
        ? sandbox.window.userGrammar
        : [],
    };
  } catch (error) {
    console.error("[Sync API] Lỗi nạp thư viện:", error.message);
    return { vocabulary: [], grammar: [] };
  }
}

module.exports = async function syncHandler(req, res) {
  const item = req.body;
  if (!item || !item.korean || !item.vietnamese) {
    return res
      .status(400)
      .json({ success: false, message: "Dữ liệu nạp không hợp lệ." });
  }

  const library = loadSharedLibrary();
  const isVocab = item.type === "Từ vựng" || !item.type;
  const targetArr = isVocab ? library.vocabulary : library.grammar;
  const key = isVocab ? "korean" : "form";
  const value = isVocab ? item.korean : item.form || item.korean;

  const normalizedValue = String(value || "")
    .normalize("NFC")
    .trim()
    .toLowerCase();

  // Kiểm tra trùng lặp trên server trước khi lưu
  const exists = targetArr.some((x) => {
    const existingVal = String(x[key] || "")
      .normalize("NFC")
      .trim()
      .toLowerCase();
    return existingVal === normalizedValue;
  });

  if (!exists) {
    targetArr.unshift(item); // Thêm vào đầu danh sách để ưu tiên hiển thị
    const filePath = path.join(__dirname, "..", "data", "user_added.js");

    // Tự động dọn dẹp trùng lặp trước khi ghi file
    const dedupe = (list, k) => {
      const seen = new Set();
      return list.filter((i) => {
        const val = (i[k] || "").normalize("NFC").trim().toLowerCase();
        if (!val || seen.has(val)) return false;
        seen.add(val);
        return true;
      });
    };

    library.vocabulary = dedupe(library.vocabulary, "korean");
    library.grammar = dedupe(library.grammar, "form");

    const content = `window.userVocabulary = ${JSON.stringify(library.vocabulary, null, 2)};\n\nwindow.userGrammar = ${JSON.stringify(library.grammar, null, 2)};`;
    fs.writeFileSync(filePath, content, "utf8");
    return res.json({
      success: true,
      message: "Đã nạp và đồng bộ từ mới lên server thành công!",
    });
  }

  return res.json({
    success: true,
    message: "Mục này đã tồn tại trong kho dữ liệu.",
  });
};

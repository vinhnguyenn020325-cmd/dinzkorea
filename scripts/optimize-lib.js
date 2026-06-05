const fs = require("fs");
const path = require("path");

const LIB_PATH = path.join(__dirname, "../data/library.js");

// Giả lập môi trường window để Node.js có thể nạp file library.js
global.window = {};
require(LIB_PATH);

function optimize() {
  console.log("🧹 Đang bắt đầu tối ưu hóa library.js...");

  const processList = (list, key) => {
    if (!list || !Array.isArray(list)) return [];

    const seen = new Map();
    list.forEach((item) => {
      if (!item || !item[key]) return;
      const val = item[key].normalize("NFC").trim();
      const lowerVal = val.toLowerCase();

      // Nếu trùng, ưu tiên giữ mục có ví dụ hoặc đã được dịch
      const existing = seen.get(lowerVal);
      const hasContent = (i) =>
        i.example || (i.vietnamese && i.vietnamese !== "Cần cập nhật");

      if (!existing || (!hasContent(existing) && hasContent(item))) {
        seen.set(lowerVal, { ...item, [key]: val });
      }
    });

    // Chuyển về mảng và sắp xếp theo bảng chữ cái tiếng Hàn (locale 'ko')
    return Array.from(seen.values()).sort((a, b) =>
      a[key].localeCompare(b[key], "ko"),
    );
  };

  const vocabs = processList(global.window.libraryVocabulary, "korean");
  const grammars = processList(global.window.libraryGrammar, "form");

  const output = `window.libraryVocabulary = ${JSON.stringify(vocabs, null, 2)};\n\nwindow.libraryGrammar = ${JSON.stringify(grammars, null, 2)};\n`;

  try {
    fs.writeFileSync(LIB_PATH, output, "utf8");
    console.log(
      `✅ Đã gộp và sắp xếp xong: ${vocabs.length} từ vựng, ${grammars.length} ngữ pháp.`,
    );
  } catch (err) {
    console.error("❌ Lỗi khi ghi file:", err.message);
  }
}

optimize();

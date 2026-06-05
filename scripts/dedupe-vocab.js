/**
 * dedupe-vocab.js
 * Tự động xóa các từ vựng và ngữ pháp bị trùng lặp trong kho dữ liệu.
 * Ưu tiên giữ lại các mục có đầy đủ nghĩa và ví dụ.
 */

const fs = require("fs");
const path = require("path");

const DB_DIR = path.join(__dirname, "../knowledge-db");

function dedupeFile(fileName, keyName) {
  const filePath = path.join(DB_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    console.log(`⚠️  Bỏ qua: ${fileName} (không tồn tại)`);
    return;
  }

  console.log(`🧹 Đang dọn dẹp: ${fileName}...`);
  let data = [];
  try {
    data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`❌ Lỗi đọc file ${fileName}:`, e.message);
    return;
  }

  const initialCount = data.length;
  const seen = new Map();

  data.forEach((item) => {
    // Chuẩn hóa key để so khớp (NFC là định dạng chuẩn cho tiếng Hàn)
    const val = (
      item[keyName] ||
      item.word ||
      item.korean ||
      item.pattern ||
      item.form ||
      ""
    )
      .normalize("NFC")
      .trim()
      .toLowerCase();

    if (!val) return;

    const existing = seen.get(val);

    if (!existing) {
      seen.set(val, item);
    } else {
      // NÂNG CẤP: Gộp dữ liệu thay vì chỉ ghi đè
      const placeholders = [
        "cần cập nhật",
        "chưa dịch",
        "chưa có",
        "n/a",
        "lỗi dịch",
      ];

      const mergeField = (field1, field2) => {
        const parts = [field1, field2]
          .flatMap((s) => (s || "").split(/[;,\/]/).map((p) => p.trim()))
          .filter((p) => p && !placeholders.includes(p.toLowerCase()));
        return [...new Set(parts)].join("; ");
      };

      // 1. Gộp nghĩa (meaning / vietnamese)
      if (existing.meaning !== undefined || item.meaning !== undefined) {
        existing.meaning =
          mergeField(existing.meaning, item.meaning) || "Cần cập nhật";
      }
      if (existing.vietnamese !== undefined || item.vietnamese !== undefined) {
        existing.vietnamese =
          mergeField(existing.vietnamese, item.vietnamese) || "Chưa dịch";
      }

      // 2. Gộp ví dụ (Ưu tiên ví dụ dài và có nghĩa hơn)
      const ex1 = existing.example || existing.example_ko || "";
      const ex2 = item.example || item.example_ko || "";
      if (
        ex2.length > ex1.length ||
        (!existing.example_vi && (item.example_vi || item.exampleMeaning))
      ) {
        const bestKo = ex2.length >= ex1.length ? ex2 : ex1;
        const bestVi =
          item.example_vi ||
          item.exampleMeaning ||
          existing.example_vi ||
          existing.exampleMeaning ||
          "";

        if (existing.example !== undefined) existing.example = bestKo;
        if (existing.example_ko !== undefined) existing.example_ko = bestKo;
        if (existing.example_vi !== undefined) existing.example_vi = bestVi;
        if (existing.exampleMeaning !== undefined)
          existing.exampleMeaning = bestVi;
      }

      // 3. Gộp nguồn (source)
      const s1 = existing.source || "";
      const s2 = item.source || "";
      const sources = [s1, s2]
        .flatMap((s) => s.split(",").map((p) => p.trim()))
        .filter(
          (p) => p && !["manual", "user added"].includes(p.toLowerCase()),
        );

      const uniqueSources = [...new Set(sources)];
      if (uniqueSources.length > 0) {
        existing.source = uniqueSources.join(", ");
      } else if (
        s1.toLowerCase() === "user added" ||
        s2.toLowerCase() === "user added"
      ) {
        existing.source = "User Added";
      }
    }
  });

  const result = Array.from(seen.values());
  fs.writeFileSync(filePath, JSON.stringify(result, null, 2), "utf8");
  console.log(
    `✅ Hoàn tất: Giảm từ ${initialCount} xuống còn ${result.length} mục. (Đã xóa ${initialCount - result.length})`,
  );
}

console.log("🚀 Bắt đầu quy trình tối ưu hóa kho tri thức...");
dedupeFile("vocabulary.json", "word");
dedupeFile("grammar.json", "pattern");
console.log("🏁 Kho dữ liệu đã sạch sẽ!");

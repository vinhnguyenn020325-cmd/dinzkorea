global.window = global;
const path = require("path");

/**
 * Script kiểm tra tính toàn vẹn của dữ liệu trong library.js
 */
const LIB_PATH = path.join(__dirname, "../data/library.js");

function run() {
  console.log(
    "🚀 Đang bắt đầu kiểm tra tính toàn vẹn của dữ liệu trong library.js...",
  );

  try {
    // Xóa cache để đảm bảo đọc dữ liệu mới nhất từ file
    delete require.cache[require.resolve(LIB_PATH)];
    require(LIB_PATH);
  } catch (e) {
    console.error("❌ Lỗi: Không thể nạp file data/library.js.", e.message);
    return;
  }

  const vocabs = global.libraryVocabulary || [];
  const grammars = global.libraryGrammar || [];

  let errorCount = 0;

  // 1. Kiểm tra Từ vựng (Yêu cầu: korean, vietnamese, example, exampleMeaning)
  console.log(`\n📖 Kiểm tra ${vocabs.length} mục từ vựng:`);
  vocabs.forEach((v, index) => {
    const missing = [];
    if (!v.korean) missing.push("korean");
    if (!v.vietnamese) missing.push("vietnamese");
    if (!v.example) missing.push("example");
    if (!v.exampleMeaning) missing.push("exampleMeaning");

    if (missing.length > 0) {
      errorCount++;
      console.log(
        `  [!] Mục ${index + 1} (${v.korean || "???"}): Thiếu trường [${missing.join(", ")}]`,
      );
    }
  });

  // 2. Kiểm tra Ngữ pháp (Yêu cầu: form, meaning, example, vietnamese)
  console.log(`\n📝 Kiểm tra ${grammars.length} mục ngữ pháp:`);
  grammars.forEach((g, index) => {
    const missing = [];
    if (!g.form) missing.push("form");
    if (!g.meaning) missing.push("meaning");
    if (!g.example) missing.push("example");
    if (!g.vietnamese) missing.push("vietnamese (dịch nghĩa ví dụ)");

    if (missing.length > 0) {
      errorCount++;
      console.log(
        `  [!] Mục ${index + 1} (${g.form || "???"}): Thiếu trường [${missing.join(", ")}]`,
      );
    }
  });

  console.log(`\n🏁 Kết thúc kiểm tra!`);
  if (errorCount === 0) {
    console.log(
      "✅ Tuyệt vời! Tất cả các mục trong thư viện đều đầy đủ dữ liệu.",
    );
  } else {
    console.log(`❌ Tìm thấy ${errorCount} lỗi cần được bổ sung.`);
  }
}

run();

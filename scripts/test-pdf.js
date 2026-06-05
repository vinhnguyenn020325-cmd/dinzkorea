const { extractPdfText, extractImageText } = require("../pdf-reader");
const path = require("path");
const fs = require("fs");

async function test() {
  console.log("🧪 ĐANG KIỂM TRA HỆ THỐNG ĐỌC PDF & OCR...\n");

  // Tìm thử một file PDF trong project để test
  const testDirs = [
    path.join(__dirname, "../data/topik/topik1/exams"),
    path.join(__dirname, "../private-knowledge/book"),
  ];

  let targetFile = "";
  for (const dir of testDirs) {
    if (fs.existsSync(dir)) {
      const files = fs
        .readdirSync(dir)
        .filter((f) => f.match(/\.(pdf|jpg|png|webp)$/i));
      if (files.length > 0) {
        targetFile = path.join(dir, files[0]);
        break;
      }
    }
  }

  if (!targetFile) {
    console.warn(
      "⚠️ Không tìm thấy file PDF nào để test. Hãy bỏ 1 file vào thư mục data/topik/.../exams/",
    );
    return;
  }

  const ext = path.extname(targetFile).toLowerCase();
  let text = "";
  let mode = ext === ".pdf" ? "PDF Reader" : "OCR Engine";

  if (ext === ".pdf") {
    text = await extractPdfText(targetFile);
  } else {
    text = await extractImageText(targetFile);
  }

  console.log(`\n📊 KẾT QUẢ TEST:`);
  console.log(`- Tên file: ${path.basename(targetFile)}`);
  console.log(`- Chế độ: ${mode}`);
  console.log(`- Số ký tự: ${text.length}`);
  if (text.includes("không được hỗ trợ")) {
    console.log(`- Trạng thái: ⚠️ Cần chuyển đổi định dạng`);
  } else {
    console.log(`- Trạng thái: ✅ Thành công`);
  }
}
test();

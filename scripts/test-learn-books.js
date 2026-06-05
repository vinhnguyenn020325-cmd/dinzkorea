const fs = require("fs");
const path = require("path");

const vocPath = path.join(__dirname, "../knowledge-db/vocabulary.json");

console.log("🧪 Đang kiểm tra kết quả học sách...");
if (fs.existsSync(vocPath)) {
  const data = JSON.parse(fs.readFileSync(vocPath));
  console.log(`✅ Database từ vựng tồn tại. Số lượng: ${data.length}`);
  if (data.length > 0) console.log("🤖 Mẫu dữ liệu:", data[0]);
} else {
  console.log("❌ Database chưa được tạo. Hãy chạy npm run learn-books.");
}

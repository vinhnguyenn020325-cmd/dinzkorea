const fs = require("fs");
const path = require("path");

const foldersToBackup = ["knowledge-db", "private-knowledge", "data"];
const backupName = `backup_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
const backupPath = path.join(__dirname, "../backups", backupName);

console.log("📦 Đang tạo bản sao lưu dữ liệu...");
const fullData = {};

foldersToBackup.forEach((folder) => {
  const dirPath = path.join(__dirname, "..", folder);
  if (fs.existsSync(dirPath)) {
    fullData[folder] = fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith(".json") || f.endsWith(".js"));
  }
});

// Thực tế nên zip cả thư mục, nhưng đây là ví dụ backup file index
fs.writeFileSync(
  backupPath,
  JSON.stringify({ timestamp: new Date(), manifest: fullData }, null, 2),
);
console.log(`✅ Đã lưu bản sao lưu tại: backups/${backupName}`);
console.log(
  "💡 Lưu ý: Hãy copy thủ công thư mục private-knowledge nếu có nhiều file PDF nặng.",
);

const engine = require("../offline-search-engine");

const testQueries = [
  "kinh tế",
  "chợ",
  "nghệ thuật",
  "toàn quốc",
  "xin chào",
  "abcxyz123",
];

console.log("🧪 ĐANG KIỂM TRA HỆ THỐNG TÌM KIẾM NỘI BỘ (OFFLINE)...\n");

testQueries.forEach((q) => {
  console.log(`❓ Khách tìm: "${q}"`);
  const results = engine.searchData(q);
  if (Array.isArray(results) && results.length > 0) {
    console.log(`✅ Tìm thấy ${results.length} kết quả.`);
    console.log(`🤖 Kết quả đầu tiên:`, JSON.stringify(results[0], null, 2));
  } else {
    console.log(`❌ ${results}`);
  }
  console.log("-------------------\n");
});

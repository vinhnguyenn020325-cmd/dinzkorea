const engine = require("../offline-answer-engine");

const mockResult = {
  korean: "경제",
  vietnamese: "kinh tế",
  example_ko: "한국 경제가 발전하고 있다.",
  example_vi: "Nền kinh tế Hàn Quốc đang phát triển.",
  source: "test.pdf",
  type: "vocabulary",
  score: 200,
};

console.log("🧪 Kiểm tra định dạng câu trả lời...");
const output = engine.formatResponse(mockResult);
console.log(output);

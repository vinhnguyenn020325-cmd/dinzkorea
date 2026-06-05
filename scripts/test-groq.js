require("dotenv").config();
const groq = require("../groq-client");

async function test() {
  console.log("🧪 ĐANG KIỂM TRA KẾT NỐI GROQ API...\n");
  console.log(`📡 Provider: ${process.env.AI_PROVIDER}`);
  console.log(`📡 Model: ${process.env.GROQ_MODEL}`);

  const prompt = "Hãy giải thích từ 경제 dựa trên dữ liệu";
  const context = JSON.stringify([
    {
      type: "vocabulary",
      korean: "경제",
      vietnamese: "kinh tế",
      example_ko: "한국 경제가 발전하고 있다.",
      example_vi: "Nền kinh tế Hàn Quốc đang phát triển.",
      source: "Sách giáo khoa",
    },
  ]);

  console.log("\n📡 Gửi yêu cầu tới Groq...");
  const reply = await groq.askGroq(prompt, context);

  console.log("\n🤖 Groq Response:");
  console.log("-----------------------------------");
  console.log(reply);
}
test();

const aiCore = require("../offline-ai-core");

async function test() {
  const queries = ["경제", "시장", "예술", "전국", "abcxyz123"];

  console.log("🧪 ĐANG KIỂM TRA TRÍ NHỚ AI...\n");

  for (const q of queries) {
    console.log(`❓ Khách hỏi: ${q}`);
    const reply = await aiCore.handleChat(q);
    console.log(`🤖 AI đáp: ${reply}\n-------------------\n`);
  }
}
test();

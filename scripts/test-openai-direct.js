const openaiConnector = require("../openai-connector");

async function test() {
  console.log("🧪 ĐANG KIỂM TRA KẾT NỐI OPENAI TRỰC TIẾP...\n");

  const testQuery =
    "Chào bạn, hãy giới thiệu bản thân bằng tiếng Hàn và tiếng Việt dựa trên ngữ cảnh.";
  const testContext = JSON.stringify([
    {
      type: "vocabulary",
      korean: "선생님",
      vietnamese: "Giáo viên",
      source: "Sách giáo khoa",
    },
  ]);

  console.log("📡 Gửi yêu cầu tới OpenAI (Model: gpt-4o-mini)...");
  try {
    const answer = await openaiConnector.getAIAnswer(testQuery, testContext);
    if (answer) {
      console.log("\n✅ OpenAI phản hồi tốt:");
      console.log(`🤖 AI:\n${answer}`);
    } else {
      console.log(
        "\n❌ OpenAI không trả về kết quả. Kiểm tra lại API Key trong file .env.",
      );
    }
  } catch (error) {
    console.error("\n❌ Lỗi khi gọi OpenAI:", error.message);
  }
}

test();

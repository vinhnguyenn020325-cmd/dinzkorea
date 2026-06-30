/**
 * Module kết nối với Groq
 * Endpoint tương thích hoàn toàn với OpenAI
 */
async function askGroq(prompt, context) {
  const apiKey = process.env.GROQ_API_KEY;
  const model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";

  if (!apiKey) {
    return "Thiếu GROQ_API_KEY trong file .env";
  }

  const systemPrompt = `Bạn là trợ lý học tiếng Hàn thông minh của DinZ Korean.
Nhiệm vụ của bạn là trả lời câu hỏi của người dùng DỰA TRÊN ngữ cảnh được cung cấp từ sách bên dưới.

YÊU CẦU:
1. CHỈ sử dụng thông tin trong ngữ cảnh. KHÔNG tự bịa thêm kiến thức ngoài.
2. Nếu ngữ cảnh không có câu trả lời, hãy nói: "Tôi không tìm thấy thông tin này trong tài liệu."
3. Sử dụng định dạng Markdown: Dùng ## cho tiêu đề, **cho từ khóa** và > cho ví dụ.
4. Trình bày theo cấu trúc: Ý nghĩa -> Cách dùng -> Ví dụ minh họa (nếu có).
5. Luôn kèm theo nguồn sách của dữ liệu đó ở cuối câu trả lời.

Ngữ cảnh dữ liệu từ kho sách:
${context}`;

  try {
    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
          temperature: 0,
        }),
      },
    );

    const data = await response.json();
    if (data.error) throw new Error(data.error.message || "Groq API Error");
    return data.choices[0].message.content;
  } catch (error) {
    console.error("❌ Lỗi gọi Groq API:", error.message);
    return "Có lỗi xảy ra khi kết nối với Groq AI. Hãy kiểm tra kết nối mạng hoặc API Key.";
  }
}

module.exports = { askGroq };

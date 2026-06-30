/**
 * Answer Generator: Tạo câu trả lời dựa trên Template
 */
module.exports = {
  generate(intent, data, query) {
    // Cảnh báo chuyên nghiệp khi thiếu dữ liệu
    if (!data || (Array.isArray(data) && data.length === 0)) {
      console.warn(
        `[AI] Không tìm thấy dữ liệu cho query: "${query}" với intent: ${intent}`,
      );
      return "Mình chưa có dữ liệu này trong kho kiến thức. Bạn hãy thử nạp thêm sách nhé!";
    }

    if (intent === "dictionary_search") {
      const vocabList = data.vocabData || [];
      const grammarList = data.grammarData || [];

      let replyParts = [];
      if (vocabList.length > 0) {
        replyParts.push(`### 📖 Từ vựng tìm thấy:`);
        vocabList.forEach((item) => {
          const word = item.word || item.korean;
          const meaning = item.meaning || item.vietnamese;
          replyParts.push(`- **${word}**: ${meaning}`);
          if (item.example) {
            replyParts.push(
              `  *Ví dụ:* ${item.example}${item.exampleMeaning ? ` (${item.exampleMeaning})` : ""}`,
            );
          }
        });
      }

      if (grammarList.length > 0) {
        if (replyParts.length > 0) replyParts.push("");
        replyParts.push(`### 📝 Ngữ pháp tìm thấy:`);
        grammarList.forEach((item) => {
          const pattern = item.pattern || item.form;
          replyParts.push(`- **${pattern}**: ${item.meaning}`);
          if (item.example) {
            replyParts.push(
              `  *Ví dụ:* ${item.example}${item.vietnamese ? ` (${item.vietnamese})` : ""}`,
            );
          }
        });
      }

      return replyParts.join("\n");
    }

    if (intent === "vocabulary") {
      const item = Array.isArray(data) ? data[0] : data;
      const isInputKorean = /[\uAC00-\uD7AF]/.test(query);
      const meaning = item.meaning || item.vietnamese;
      const word = item.word || item.korean;

      // Nếu mục này chưa được dịch (từ sách nạp vào)
      if (meaning === "Cần cập nhật") {
        return `Mình tìm thấy từ **${word}** trong tài liệu "${item.source}", nhưng hiện tại mình chưa có nghĩa tiếng Việt cụ thể cho từ này. Bạn hãy thử nạp thêm từ điển nhé!`;
      }

      if (isInputKorean) {
        return `Từ **${word}** có nghĩa là: **${meaning}**
- **Ví dụ:** ${item.example || "Chưa có ví dụ trong kho sách."}
- **Nguồn:** ${item.source || "Từ điển hệ thống"}
- **Ghi nhớ nhanh:** ${word} → ${meaning}`;
      }

      return `Từ tiếng Hàn tương ứng cho "**${query}**" là: **${word}**
- **Nghĩa đầy đủ:** ${meaning}
- **Ví dụ:** ${item.example || "Chưa có ví dụ trong kho sách."}
- **Ghi nhớ nhanh:** ${meaning} → ${word}`;
    }

    if (intent === "grammar") {
      const item = Array.isArray(data) ? data[0] : data;
      return `**Ngữ pháp:** ${item.pattern || item.form}
- **Cấu trúc:** V/A + ${item.pattern || item.form}
- **Nghĩa:** ${item.meaning}
- **Ví dụ:** ${item.example}
- **Lỗi hay gặp:** Chú ý chia đuôi câu phù hợp với vế sau.`;
    }

    if (intent === "correction") {
      return `**Câu của bạn:** ${query}
**Câu đúng hơn:** (Đang phân tích cấu trúc...)
**Vì sao sai:** Cần kiểm tra lại trợ từ hoặc đuôi câu.
**Cách nói tự nhiên:** Hãy tham khảo các mẫu câu trong phần hội thoại.`;
    }

    if (intent === "general_knowledge") {
      const best = data[0];
      return `Dựa trên tài liệu **${best.source}**, mình tìm thấy nội dung sau:

> "${best.text}"`;
    }

    return "Mình đã nhận được yêu cầu, nhưng cần thêm dữ liệu để trả lời chính xác.";
  },
};

import { RAGEngine } from "./rag-engine.js";

export const AIChat = {
  async handleUserInput(text) {
    if (!text.trim()) return;

    // Thêm tin nhắn người dùng vào UI
    window.appendMessage("user", text);

    const thinkingEl = window.appendMessage(
      "ai thinking",
      "Đang tra cứu sách...",
    );

    try {
      // AI phản hồi dựa trên kiến thức học được
      const response = await RAGEngine.getResponse(text);

      setTimeout(() => {
        thinkingEl?.remove();
        window.appendMessage("ai", response);
      }, 600);
    } catch (error) {
      thinkingEl?.remove();
      window.appendMessage("ai", "Có lỗi xảy ra khi truy xuất kiến thức.");
    }
  },
};

window.AIChat = AIChat; // Để tương thích với các script cũ nếu cần

export const TextCleaner = {
  clean: function (text) {
    if (!text) return "";
    return text
      .replace(/[^\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\s.,!?;:"'()~]/g, " ") // Giữ ký tự Hàn và dấu câu cơ bản
      .replace(/\r?\n|\r/g, " ") // Chuẩn hóa xuống dòng
      .replace(/\s+/g, " ") // Xóa khoảng trắng thừa
      .trim();
  },

  tokenize: function (text, sentenceLimit = 5) {
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [];
    return sentences.map((s) => s.trim());
  },
};

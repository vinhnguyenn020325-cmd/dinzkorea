/**
 * Module: VocabularyExtractor
 * Trích xuất từ vựng tiếng Hàn từ văn bản thô
 */
window.VocabExtractor = {
  extract: function (text, sourceName) {
    if (!text) return [];

    // Tìm các chuỗi ký tự tiếng Hàn (Hangul)
    const koreanRegex = /[\uAC00-\uD7AF]+/g;
    const matches = text.match(koreanRegex) || [];

    // Lọc trùng và loại bỏ các từ quá ngắn (thường là trợ từ đơn lẻ)
    const uniqueWords = [...new Set(matches)].filter(
      (word) => word.length >= 2,
    );

    return uniqueWords.map((word) => {
      // Tìm câu chứa từ đó để làm ví dụ minh họa
      const sentenceRegex = new RegExp(`[^.!?]*${word}[^.!?]*[.!?]`, "u");
      const exampleMatch = text.match(sentenceRegex);
      return {
        korean: word,
        vietnamese: "Cần cập nhật", // Sẽ được scripts/translate-vocab.js xử lý sau
        example: exampleMatch ? exampleMatch[0].trim() : "",
        exampleMeaning: "Bóc tách từ tài liệu",
        source: sourceName || "Sách đã nạp",
      };
    });
  },
};

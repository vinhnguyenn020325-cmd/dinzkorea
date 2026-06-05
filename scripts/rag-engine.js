const RAGEngine = {
  db: { chunks: [], vocabulary: [], grammar: [] },
  isLoaded: false,
  isLoading: false,

  async loadDatabase() {
    if (this.isLoading) return;
    this.isLoading = true;
    try {
      const t = Date.now(); // Tạo timestamp để tránh cache trình duyệt
      const [chunks, vocab, grammar] = await Promise.all([
        fetch(`/knowledge-db/chunks.json?nocache=${t}`).then((r) => r.json()),
        fetch(`/knowledge-db/vocabulary.json?nocache=${t}`).then((r) =>
          r.json(),
        ),
        fetch(`/knowledge-db/grammar.json?nocache=${t}`).then((r) => r.json()),
      ]);
      this.db = { chunks, vocabulary: vocab, grammar };
      this.isLoaded = true;
      console.log(
        `🧠 Trí nhớ AI đã sẵn sàng: Đã học ${vocab.length} từ vựng, ${grammar.length} ngữ pháp từ sách.`,
      );
    } catch (e) {
      console.warn("Chưa có dữ liệu học tập.");
    } finally {
      this.isLoading = false;
    }
  },

  searchKnowledge(query, limit = 2) {
    if (!query) return null;
    const q = query.toLowerCase().normalize("NFC").trim();
    let contextParts = [];
    const limitCount = 10; // Tăng giới hạn tìm từ vựng/ngữ pháp lên 10

    // Tách từ khóa để tìm kiếm linh hoạt
    const words = q.split(/\s+/).filter((w) => w.length >= 2);

    // Tìm kiếm thông minh: Khớp cả tiếng Hàn lẫn nghĩa Việt
    const matchedVocabs = this.db.vocabulary.filter(
      (v) =>
        (v.word && q.includes(v.word.toLowerCase().normalize("NFC"))) ||
        (v.meaning &&
          v.meaning !== "Cần cập nhật" &&
          v.meaning.toLowerCase().includes(q)) ||
        words.some((w) => v.meaning && v.meaning.toLowerCase().includes(w)),
    );

    matchedVocabs.slice(0, limitCount).forEach((word) => {
      contextParts.push(
        `[Từ vựng học từ sách] ${word.word}: ${word.meaning}. (Sách: ${word.source})`,
      );
    });

    // 2. Tìm ngữ pháp liên quan (Tương tự, tìm cả cấu trúc và ý nghĩa)
    const matchedGrams = this.db.grammar.filter(
      (g) =>
        (g.pattern &&
          q.includes(
            g.pattern.replace("~", "").toLowerCase().normalize("NFC"),
          )) ||
        (g.meaning && q.includes(g.meaning.toLowerCase())),
    );

    matchedGrams.slice(0, limitCount).forEach((gram) => {
      contextParts.push(
        `[Ngữ pháp học từ sách] ${gram.pattern}: ${gram.meaning}. (Sách: ${gram.source})`,
      );
    });

    // 3. Tìm các đoạn văn chứa từ khóa (Top N)
    const relatedChunks = this.db.chunks
      .filter((c) => {
        // Nếu câu hỏi có tiếng Hàn, tìm các đoạn văn chứa những từ tiếng Hàn đó
        const koreanWordsInQuery = q.match(/[\uAC00-\uD7AF]+/g) || [];
        if (koreanWordsInQuery.length > 0) {
          return koreanWordsInQuery.some((kw) =>
            c.text.normalize("NFC").includes(kw),
          );
        }

        // Nếu không, tìm kiếm theo từ khóa tiếng Việt
        const words = q.split(/\s+/).filter((w) => w.length >= 2);
        if (words.length === 0) return false;

        // Nếu không, kiểm tra tỷ lệ khớp từ vựng tiếng Việt
        const matchCount = words.filter((w) =>
          c.text.toLowerCase().includes(w),
        ).length;
        // Chỉ lấy những đoạn có độ tương quan cao (từ 2 từ khóa trở lên nếu câu hỏi dài)
        return words.length > 2 ? matchCount >= 2 : matchCount >= 1;
      })
      .slice(0, 8); // Tăng giới hạn trích dẫn để AI có nhiều dữ liệu hơn

    relatedChunks.forEach((c) =>
      contextParts.push(`[Trích dẫn tài liệu ${c.source}]: "${c.text}"`),
    );

    return contextParts.length > 0 ? contextParts.join("\n---\n") : null;
  },

  async getResponse(query) {
    if (!this.isLoaded) await this.loadDatabase();

    const localKnowledge = this.searchKnowledge(query);
    return localKnowledge; // Trả về context để Chat AI sử dụng
  },
};

// Xuất module để sử dụng type="module"
export { RAGEngine };
// Gắn vào window để các script không phải module (như chat.js) có thể truy cập
window.RAGEngine = RAGEngine;

RAGEngine.loadDatabase();

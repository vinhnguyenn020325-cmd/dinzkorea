const offlineSearch = require("./offline-search-engine");
const answerEngine = require("./offline-answer-engine");
const { generateExamples } = require("./offline-example-generator");

module.exports = {
  async handleChat(query, richContext = {}) {
    console.log(`🔍 Trợ lý tra cứu đang tìm: "${query}"`);

    // Phân tách query và context nếu frontend gửi kèm
    let userMessage = query;
    let providedContext = "";

    // Ưu tiên ngữ cảnh từ ChatController mới
    if (richContext.activeBook) {
      providedContext += `Người dùng đang xem sách: ${richContext.activeBook.bookName}\n`;
      if (richContext.browserData?.vocab?.length > 0) {
        providedContext += `Từ vựng trong sách này: ${richContext.browserData.vocab
          .map((v) => v.korean)
          .join(", ")}\n`;
      }
    }

    // Fallback cho logic cũ (string-based context)
    if (query && query.includes("[CONTEXT]:") && query.includes("[USER]:")) {
      const parts = query.split("[USER]:");
      providedContext += parts[0].replace("[CONTEXT]:", "").trim();
      userMessage = parts[1].trim();
    }

    // Tìm kiếm dữ liệu từ kho offline
    const rawResults = offlineSearch.searchData
      ? offlineSearch.searchData(userMessage)
      : [];
    // searchData có thể trả về string nếu không tìm thấy
    const searchResults = Array.isArray(rawResults) ? rawResults : [];

    // Xây dựng context từ kết quả tìm kiếm
    let contextParts = [];
    if (providedContext)
      contextParts.push(`[DỮ LIỆU TRÌNH DUYỆT]:\n${providedContext}`);

    if (searchResults && searchResults.length > 0) {
      const vocab = searchResults.filter(
        (r) => r.type === "vocabulary" || r.type === "vocabulary.json",
      );
      const grammar = searchResults.filter(
        (r) => r.type === "grammar" || r.type === "grammar.json",
      );
      const chunks = searchResults.filter(
        (r) => r.type === "sentence" || r.type === "chunks.json",
      );

      if (vocab.length > 0) {
        contextParts.push(
          "[KHO TỪ VỰNG]:\n" +
            vocab
              .slice(0, 6)
              .map(
                (v) =>
                  `- ${v.korean}: ${v.vietnamese}` +
                  (v.example_ko ? ` | VD: ${v.example_ko}` : "") +
                  ` (Nguồn: ${v.source || "Thư viện"})`,
              )
              .join("\n"),
        );
      }
      if (grammar.length > 0) {
        contextParts.push(
          "[KHO NGỮ PHÁP]:\n" +
            grammar
              .slice(0, 4)
              .map(
                (g) =>
                  `- ${g.korean || g.pattern}: ${g.vietnamese || g.meaning}` +
                  (g.example_ko ? ` | VD: ${g.example_ko}` : ""),
              )
              .join("\n"),
        );
      }
      if (chunks.length > 0) {
        contextParts.push(
          "[TRÍCH DẪN TÀI LIỆU]:\n" +
            chunks
              .slice(0, 4)
              .map(
                (c) =>
                  `- "${c.text || c.korean}" (Từ sách: ${c.fileName || c.source})`,
              )
              .join("\n"),
        );
      }
    }

    const finalContext = contextParts.join("\n\n---\n\n");
    const hasData = finalContext.trim().length > 0;

    // ─── Xử lý thuần túy bằng công cụ tìm kiếm nội bộ ──────────
    if (!hasData) {
      return "🛈 Không có dữ liệu phù hợp. Hãy hỏi về từ vựng, ngữ pháp tiếng Hàn hoặc luyện thi TOPIK.";
    }

    // Offline trả kết quả tìm kiếm
    const vocab = searchResults.filter((r) => r.type === "vocabulary");
    const grammar = searchResults.filter((r) => r.type === "grammar");
    const sentences = searchResults.filter((r) => r.type === "sentence");

    // Nếu khớp rất mạnh thì trả dạng ngắn từ answerEngine
    if (searchResults[0] && searchResults[0].score >= 180) {
      const directAnswer = answerEngine.formatResponse(searchResults[0]);
      if (directAnswer) return directAnswer;
    }

    // ─── Sinh ví dụ ghép tự động (không dùng AI) ─────────────
    let generatedBlocks = [];
    try {
      const vocabItems = vocab.length
        ? vocab
        : searchResults.filter((r) => r.type === "vocabulary.json");
      const grammarItems = grammar.length
        ? grammar
        : searchResults.filter((r) => r.type === "grammar.json");
      generatedBlocks = generateExamples({
        userQuery: userMessage,
        vocabItems,
        grammarItems,
        sentenceItems: sentences,
      });
    } catch (e) {
      generatedBlocks = [];
    }

    let response = `### 🔍 Kết quả cho: "${userMessage}"\n\n`;

    if (vocab.length > 0) {
      response += "📚 **Từ vựng:**\n";
      response +=
        vocab
          .slice(0, 5)
          .map((v) => {
            let line = `- **${v.korean}** → ${v.vietnamese}`;
            if (v.example_ko) line += `\n  *VD: ${v.example_ko}*`;
            return line;
          })
          .join("\n") + "\n\n";
    }

    if (grammar.length > 0) {
      response += "📝 **Ngữ pháp:**\n";
      response +=
        grammar
          .slice(0, 3)
          .map((g) => {
            let line = `- **${g.korean}** → ${g.vietnamese}`;
            if (g.example_ko) line += `\n  *VD: ${g.example_ko}*`;
            return line;
          })
          .join("\n") + "\n\n";
    }

    if (sentences.length > 0) {
      response +=
        "📖 **Ví dụ (có sẵn trong kho):**\n" +
        sentences
          .slice(0, 3)
          .map((s) => `- "${s.korean}" (${s.source})`)
          .join("\n") +
        "\n\n";
    }

    if (generatedBlocks && generatedBlocks.length > 0) {
      response += "✨ **Ví dụ ghép tự động (từ từ vựng + ngữ pháp):**\n";
      response += generatedBlocks
        .map((b, idx) => {
          const tag = b.kind ? `(${b.kind})` : "";
          const header = idx === 0 ? "" : "\n";
          return `${header}- ${tag}\n  🇰🇷 ${b.korean}\n  🇻🇳 ${b.vietnamese}`.trim();
        })
        .join("\n");
    }

    return response.trim();
  },
};

window.LearningGenerator = {
  generateFromBook: async function (bookName) {
    const allData = await window.VectorStore.getAll();
    const bookChunks = allData.filter((d) => d.fileName === bookName);

    if (bookChunks.length === 0) return;

    const fullText = bookChunks.map((c) => c.text).join(" ");

    // Trích xuất từ vựng và ngữ pháp
    const vocabs = window.VocabExtractor.extract(fullText);
    const grammars = window.GrammarExtractor.extract(fullText);

    // Hàm đồng bộ lên Server
    const syncItem = async (item) => {
      await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(item),
      });
    };

    // Đồng bộ từ vựng & ngữ pháp trích xuất được
    for (let v of vocabs) {
      v.type = "Từ vựng";
      await syncItem(v);
    }
    for (let g of grammars) {
      g.type = "Ngữ pháp";
      g.korean = g.form; // Map form sang korean cho API sync
      await syncItem(g);
    }

    grammars.forEach((g) => {
      if (!window.grammarData.find((x) => x.form === g.form)) {
        window.grammarData.push(g);
      }
    });

    // Buộc Quiz nạp lại dữ liệu mới nhất
    window.loadSharedData?.();

    // Chuyển sang tab Quiz hoặc Flashcards
    alert(
      `✨ Đã tạo xong bài học!\n- ${vocabs.length} từ vựng mới\n- ${grammars.length} cấu trúc ngữ pháp\nBạn có thể luyện tập ngay trong mục Quiz.`,
    );

    if (window.renderVocab) window.renderVocab(window.vocabData);
    if (window.renderGrammar) window.renderGrammar(window.grammarData);

    const switchTabFn = window.DinZ.switchTab || window.switchTab;
    if (switchTabFn) switchTabFn("quiz");
    if (window.renderQuizStart) window.renderQuizStart();
  },
};

// Gán lại hàm trong BookLoader để kết nối logic
if (window.BookLoader) {
  window.BookLoader.generateLesson = (name) =>
    window.LearningGenerator.generateFromBook(name);
}

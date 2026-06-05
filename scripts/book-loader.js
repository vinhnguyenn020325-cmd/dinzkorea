window.BookLoader = {
  init: function () {
    if (window.BooksUI && document.getElementById("booksUploadPanel")) {
      return;
    }

    const input = document.getElementById("bookUploadInput");
    const btn = document.getElementById("btnUploadBook");

    btn?.addEventListener("click", () => input.click());
    input?.addEventListener("change", (e) => this.handleUpload(e));

    this.renderLibrary();
  },

  handleUpload: async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    const status = document.getElementById("bookStatusMessage");
    if (status) status.textContent = `⏳ Đang đọc: ${file.name}...`;

    try {
      // 1. Trích xuất văn bản
      const text = await window.TextParser.extract(file);
      if (!text) {
        if (status) status.textContent = "❌ Lỗi đọc file hoặc file trống.";
        return;
      }

      if (status) status.textContent = `🧠 AI đang mã hóa kiến thức...`;

      // 2. Tạo Vector Embedding (RAG)
      const chunks = window.TextParser.chunkText(text);
      const processedChunks = [];
      for (let i = 0; i < chunks.length; i++) {
        const embedding = await window.OfflineAI.getEmbedding(chunks[i]);
        processedChunks.push({
          text: chunks[i],
          embedding: embedding,
          fileName: file.name,
        });
      }

      // 3. Lưu dữ liệu
      await window.VectorStore.saveChunks(processedChunks);

      // Trích xuất số lượng từ vựng để hiển thị
      const vocabTemp = window.VocabExtractor.extract(text);

      await window.VectorStore.saveBook({
        name: file.name,
        vocabCount: vocabTemp.length,
        addedAt: new Date().toISOString(),
      });

      if (status) status.textContent = `✅ Đã nạp thành công: ${file.name}`;
      this.renderLibrary();

      // Tự động tạo bài học
      if (window.LearningGenerator) {
        await window.LearningGenerator.generateFromBook(file.name);
      }
    } catch (error) {
      console.error("Lỗi nạp sách:", error);
      if (status) status.textContent = "❌ Lỗi khi xử lý tài liệu.";
    }
  },

  renderLibrary: async function () {
    const books = await window.VectorStore.getBooks();
    const grid = document.getElementById("bookGrid");
    const countEl = document.getElementById("countBooks");
    if (!grid) return;

    if (countEl) countEl.textContent = books.length;
    grid.innerHTML = "";

    books.forEach((book) => {
      const card = document.createElement("div");
      card.className = "vocab-card";
      card.style.background = "linear-gradient(135deg, #1e293b, #0f172a)";
      card.innerHTML = `
                <div style="font-size: 0.7rem; color: var(--accent2); margin-bottom: 5px;">${new Date(book.addedAt).toLocaleDateString()}</div>
                <div style="font-weight: 800; color: white; margin-bottom: 10px; word-break: break-all;">${book.name}</div>
                <div style="font-size: 0.85rem; color: #94a3b8;">Học được: <strong>${book.vocabCount}</strong> từ vựng</div>
                <div style="margin-top: 15px; display: flex; gap: 10px;">
                    <button class="card-speak" style="flex:1; background: #ef4444;" onclick="BookLoader.delete('${book.name}')">Xóa</button>
                    <button class="card-speak" style="flex:2; background: var(--accent2);" onclick="window.LearningGenerator.generateFromBook('${book.name}')">Học ngay</button>
                </div>
            `;
      grid.appendChild(card);
    });
  },

  delete: async function (name) {
    if (confirm(`Xóa toàn bộ kiến thức từ sách "${name}"?`)) {
      await window.VectorStore.deleteBook(name);
      this.renderLibrary();
    }
  },
};

document.addEventListener("DOMContentLoaded", () => BookLoader.init());

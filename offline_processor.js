// Module: AI Offline Processor (Transformers.js)
window.OfflineAI = {
  pipe: null,
  modelName: "Xenova/all-MiniLM-L6-v2", // Model nhỏ gọn, chạy tốt trên trình duyệt

  init: async function () {
    if (!this.pipe) {
      const status = document.getElementById("uploadStatus");
      if (status)
        status.textContent = "⚡ Đang tải bộ não AI (chỉ tải một lần)...";
      this.pipe = await window.transformers.pipeline(
        "feature-extraction",
        this.modelName,
      );
      if (status) status.textContent = "✅ AI đã sẵn sàng!";
    }
  },

  getEmbedding: async function (text) {
    await this.init();
    const output = await this.pipe(text, { pooling: "mean", normalize: true });
    return Array.from(output.data);
  },

  // Chia nhỏ văn bản
  chunkText: function (text, size = 500, overlap = 100) {
    const chunks = [];
    for (let i = 0; i < text.length; i += size - overlap) {
      chunks.push(text.substring(i, i + size));
      if (i + size >= text.length) break;
    }
    return chunks;
  },

  processFile: async function (file) {
    const status = document.getElementById("uploadStatus");
    status.textContent = "📂 Đang đọc tài liệu...";

    let text = "";
    if (file.type === "application/pdf") {
      text = await this.parsePDF(file);
    } else if (
      file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      text = result.value;
    } else {
      text = await file.text();
    }

    if (!text) return;

    status.textContent = "✂️ Đang phân tích ngữ nghĩa...";
    const chunks = this.chunkText(text);
    const processedItems = [];

    for (let i = 0; i < chunks.length; i++) {
      status.textContent = `🧠 Đang mã hóa: ${Math.round((i / chunks.length) * 100)}%`;
      const embedding = await this.getEmbedding(chunks[i]);
      processedItems.push({
        text: chunks[i],
        embedding: embedding,
        fileName: file.name,
      });
    }

    await window.VectorStore.saveChunks(processedItems);
    status.textContent = `✨ Đã nạp ${chunks.length} đoạn kiến thức từ "${file.name}"`;
  },

  parsePDF: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      fullText += content.items.map((s) => s.str).join(" ") + "\n";
    }
    return fullText;
  },
  // New method to translate an uploaded book using Google Translate
  translateBook: async function (file) {
    const status = document.getElementById("uploadStatus");
    if (status) status.textContent = "📚 Đang dịch sách...";
    // Read raw text using existing logic
    let text = "";
    if (file.type === "application/pdf") {
      text = await this.parsePDF(file);
    } else if (
      file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      text = result.value;
    } else {
      text = await file.text();
    }
    if (!text) return;
    // Split into sentence chunks (≈200 chars) to stay within URL limits
    const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
    const batchSize = 40;
    const translateBatch = async (words) => {
      const batchText = words.join("\n");
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=${encodeURIComponent(batchText)}`;
      try {
        const res = await fetch(url);
        const data = await res.json();
        if (data && data[0]) {
          let translatedText = "";
          data[0].forEach((part) => {
            if (part && part[0]) translatedText += part[0];
          });
          const meanings = translatedText.split("\n").map((m) => m.trim());
          return meanings;
        }
      } catch (e) {
        console.error("⚠️ Lỗi dịch:", e);
      }
      return words.map(() => "Lỗi dịch");
    };
    const translated = [];
    for (let i = 0; i < sentences.length; i += batchSize) {
      const batch = sentences.slice(i, i + batchSize);
      const result = await translateBatch(batch);
      translated.push(...result);
      if (status)
        status.textContent = `📖 Dịch xong ${i + batch.length}/${sentences.length} câu`;
      await new Promise((r) => setTimeout(r, 200));
    }

    // Thay vì ghi file trực tiếp (không thể làm ở browser), gửi lên server
    await fetch("/api/books/save-translation", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        content: translated,
      }),
    });

    // Index translated chunks into VectorStore for search
    const chunks = translated.map((t) => ({
      text: t,
      embedding: [],
      fileName: file.name,
    }));
    for (let i = 0; i < chunks.length; i++) {
      chunks[i].embedding = await this.getEmbedding(chunks[i].text);
    }
    await window.VectorStore.saveChunks(chunks);
    if (status)
      status.textContent = `✅ Dịch sách "${file.name}" hoàn tất và đã lưu.`;
  },
};

// Lắng nghe sự kiện nạp file
document.addEventListener("DOMContentLoaded", () => {
  const fileInput = document.getElementById("offlineFile");
  fileInput?.addEventListener("change", async (e) => {
    if (e.target.files[0]) {
      await window.OfflineAI.processFile(e.target.files[0]);
    }
  });
});

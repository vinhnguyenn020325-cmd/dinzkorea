import { BookUploadController } from "../ai/book-upload.js";
import { KnowledgeStorage } from "../ai/knowledge-storage.js";

export const BookUI = {
  tempData: null,

  init: function () {
    const uploadBtn = document.getElementById("btnUploadBook");
    const fileInput = document.getElementById("bookUploadInput");

    uploadBtn?.addEventListener("click", () => fileInput.click());
    fileInput?.addEventListener("change", (e) => this.handleFileSelect(e));

    this.renderBookList();
  },

  handleFileSelect: async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    const statusEl = document.getElementById("bookStatusMessage");
    statusEl.innerHTML = `⏳ Đang bóc tách tri thức từ: <b>${file.name}</b>...`;

    try {
      this.tempData = await BookUploadController.processBook(file);
      this.showPreview(this.tempData);
      statusEl.innerHTML = `✅ Bóc tách xong! Vui lòng kiểm tra và lưu vào kho.`;
    } catch (err) {
      statusEl.innerHTML = `❌ Lỗi: ${err.message}`;
    }
  },

  showPreview: function (data) {
    const previewArea = document.getElementById("bookPreviewArea");
    if (!previewArea) return;

    previewArea.style.display = "block";

    // Tạo danh sách xem trước các mục tiêu biểu
    const vocabItems = data.vocabulary
      .slice(0, 15)
      .map(
        (v) =>
          `<span style="background: rgba(255,255,255,0.05); padding: 4px 10px; border-radius: 8px; margin: 4px; display: inline-block; font-size: 0.85rem; border: 1px solid rgba(255,255,255,0.1);">${v.korean}</span>`,
      )
      .join("");

    const grammarItems = data.grammar
      .slice(0, 8)
      .map(
        (g) =>
          `<span style="background: rgba(37, 99, 235, 0.1); color: var(--accent2); padding: 4px 10px; border-radius: 8px; margin: 4px; display: inline-block; font-size: 0.85rem; font-weight: 700; border: 1px solid rgba(79, 142, 247, 0.2);">${g.pattern}</span>`,
      )
      .join("");

    previewArea.innerHTML = `
            <div class="knowledge-preview-card" style="background: var(--bg2); border: 2px solid var(--accent2); padding: 25px; border-radius: var(--radius); box-shadow: 0 10px 40px rgba(0,0,0,0.4); animation: fadeUp 0.4s ease;">
                <h3 style="margin-bottom: 20px; color: var(--text); display: flex; align-items: center; gap: 10px;">📊 Kết quả bóc tách: ${data.book.name}</h3>
                
                <div style="margin-bottom: 20px;">
                  <div style="font-size: 0.75rem; font-weight: 800; color: var(--accent2); text-transform: uppercase; margin-bottom: 10px; letter-spacing: 1px;">✨ Từ vựng mới (${data.book.vocabCount})</div>
                  <div style="line-height: 1.8;">${vocabItems}${data.book.vocabCount > 15 ? ' <small style="color:var(--text-muted)">...</small>' : ""}</div>
                </div>

                <div style="margin-bottom: 30px;">
                  <div style="font-size: 0.75rem; font-weight: 800; color: var(--accent); text-transform: uppercase; margin-bottom: 10px; letter-spacing: 1px;">📝 Ngữ pháp phát hiện (${data.book.grammarCount})</div>
                  <div style="line-height: 1.8;">${grammarItems}${data.book.grammarCount > 8 ? ' <small style="color:var(--text-muted)">...</small>' : ""}</div>
                </div>

                <div style="display: flex; gap: 12px;">
                  <button id="btnSaveToLibrary" class="btn-topik" style="background:var(--accent2); flex: 2; margin: 0; font-weight: 900;">💾 Nạp vào kho tri thức</button>
                  <button id="btnCancelPreview" class="btn-topik" style="background:var(--bg3); flex: 1; margin: 0; color: var(--text-muted);">Hủy bỏ</button>
                </div>
            </div>
        `;

    document
      .getElementById("btnSaveToLibrary")
      .addEventListener("click", async () => {
        try {
          // 1. Lưu vào IndexedDB cục bộ (như cũ)
          await BookUploadController.saveToKnowledge(this.tempData);

          // 2. Gửi yêu cầu lưu thành file .js mới trong thư mục data trên Server
          const response = await fetch("/api/books/save-to-data", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookName: this.tempData.book.name,
              vocabulary: this.tempData.vocabulary,
              grammar: this.tempData.grammar,
            }),
          });
          const result = await response.json();

          alert(
            result.success
              ? `Thành công! ${result.message}`
              : "Lỗi lưu file trên server.",
          );
          previewArea.style.display = "none";
          this.renderBookList();
          window.dispatchEvent(new CustomEvent("knowledgeUpdated"));
        } catch (err) {
          alert("Đã xảy ra lỗi khi lưu dữ liệu: " + err.message);
        }
      });

    document
      .getElementById("btnCancelPreview")
      ?.addEventListener("click", () => {
import { BookUploadController } from "../ai/book-upload.js";
import { KnowledgeStorage } from "../ai/knowledge-storage.js";

export const BookUI = {
  tempData: null,

  init: function () {
    const uploadBtn = document.getElementById("btnUploadBook");
    const fileInput = document.getElementById("bookUploadInput");

    uploadBtn?.addEventListener("click", () => fileInput.click());
    fileInput?.addEventListener("change", (e) => this.handleFileSelect(e));

    this.renderBookList();
  },

  handleFileSelect: async function (e) {
    const file = e.target.files[0];
    if (!file) return;

    const statusEl = document.getElementById("bookStatusMessage");
    statusEl.innerHTML = `⏳ Đang bóc tách tri thức từ: <b>${file.name}</b>...`;

    try {
      this.tempData = await BookUploadController.processBook(file);
      this.showPreview(this.tempData);
      statusEl.innerHTML = `✅ Bóc tách xong! Vui lòng kiểm tra và lưu vào kho.`;
    } catch (err) {
      statusEl.innerHTML = `❌ Lỗi: ${err.message}`;
    }
  },

  showPreview: function (data) {
    const previewArea = document.getElementById("bookPreviewArea");
    if (!previewArea) return;

    previewArea.style.display = "block";

    // Tạo danh sách xem trước các mục tiêu biểu
    const vocabItems = data.vocabulary
      .slice(0, 15)
      .map(
        (v) =>
          `<span style="background: rgba(255,255,255,0.05); padding: 4px 10px; border-radius: 8px; margin: 4px; display: inline-block; font-size: 0.85rem; border: 1px solid rgba(255,255,255,0.1);">${v.korean}</span>`,
      )
      .join("");

    const grammarItems = data.grammar
      .slice(0, 8)
      .map(
        (g) =>
          `<span style="background: rgba(37, 99, 235, 0.1); color: var(--accent2); padding: 4px 10px; border-radius: 8px; margin: 4px; display: inline-block; font-size: 0.85rem; font-weight: 700; border: 1px solid rgba(79, 142, 247, 0.2);">${g.pattern}</span>`,
      )
      .join("");

    previewArea.innerHTML = `
            <div class="knowledge-preview-card" style="background: var(--bg2); border: 2px solid var(--accent2); padding: 25px; border-radius: var(--radius); box-shadow: 0 10px 40px rgba(0,0,0,0.4); animation: fadeUp 0.4s ease;">
                <h3 style="margin-bottom: 20px; color: var(--text); display: flex; align-items: center; gap: 10px;">📊 Kết quả bóc tách: ${data.book.name}</h3>
                
                <div style="margin-bottom: 20px;">
                  <div style="font-size: 0.75rem; font-weight: 800; color: var(--accent2); text-transform: uppercase; margin-bottom: 10px; letter-spacing: 1px;">✨ Từ vựng mới (${data.book.vocabCount})</div>
                  <div style="line-height: 1.8;">${vocabItems}${data.book.vocabCount > 15 ? ' <small style="color:var(--text-muted)">...</small>' : ""}</div>
                </div>

                <div style="margin-bottom: 30px;">
                  <div style="font-size: 0.75rem; font-weight: 800; color: var(--accent); text-transform: uppercase; margin-bottom: 10px; letter-spacing: 1px;">📝 Ngữ pháp phát hiện (${data.book.grammarCount})</div>
                  <div style="line-height: 1.8;">${grammarItems}${data.book.grammarCount > 8 ? ' <small style="color:var(--text-muted)">...</small>' : ""}</div>
                </div>

                <div style="display: flex; gap: 12px;">
                  <button id="btnSaveToLibrary" class="btn-topik" style="background:var(--accent2); flex: 2; margin: 0; font-weight: 900;">💾 Nạp vào kho tri thức</button>
                  <button id="btnCancelPreview" class="btn-topik" style="background:var(--bg3); flex: 1; margin: 0; color: var(--text-muted);">Hủy bỏ</button>
                </div>
            </div>
        `;

    document
      .getElementById("btnSaveToLibrary")
      .addEventListener("click", async () => {
        try {
          // 1. Lưu vào IndexedDB cục bộ (như cũ)
          await BookUploadController.saveToKnowledge(this.tempData);

          // 2. Gửi yêu cầu lưu thành file .js mới trong thư mục data trên Server
          const response = await fetch("/api/books/save-to-data", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookName: this.tempData.book.name,
              vocabulary: this.tempData.vocabulary,
              grammar: this.tempData.grammar,
            }),
          });
          const result = await response.json();

          alert(
            result.success
              ? `Thành công! ${result.message}`
              : "Lỗi lưu file trên server.",
          );
          previewArea.style.display = "none";
          this.renderBookList();
          window.dispatchEvent(new CustomEvent("knowledgeUpdated"));
        } catch (err) {
          alert("Đã xảy ra lỗi khi lưu dữ liệu: " + err.message);
        }
      });

    document
      .getElementById("btnCancelPreview")
      ?.addEventListener("click", () => {
        previewArea.style.display = "none";
        previewArea.innerHTML = "";
        document.getElementById("bookStatusMessage").innerHTML = "";
      });
  },

  renderBookList: async function () {
    // Fetch per‑user books from server
    try {
      const res = await fetch('/api/user/books', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + (localStorage.getItem('dinz_user_token') || ''),
        },
      });
      const books = await res.json();
      const grid = document.getElementById('bookGrid');
      if (!grid) return;
      document.getElementById('countBooks').textContent = books.length;
      grid.innerHTML = books.length === 0 ? '<p>Chưa có sách nào được nạp.</p>' : '';
      books.forEach((book) => {
        const card = document.createElement('div');
        card.className = 'vocab-card';
        card.style.background = 'var(--bg3)';
        card.innerHTML = `
                <div style="font-size:0.75rem; color:var(--accent2); margin-bottom:5px;">${new Date(book.processedAt).toLocaleDateString()}</div>
                <div style="font-weight:700; margin-bottom:10px;">${book.name}</div>
                <div style="font-size:0.85rem; opacity:0.8;">
                    Vocab: ${book.vocabCount} | Grammar: ${book.grammarCount}
                </div>
                <button class="btn-delete-book" data-name="${book.name}" style="margin-top:10px; font-size:0.7rem; color:var(--accent); background:none; border:1px solid var(--accent); padding:2px 8px; border-radius:4px;">Xóa</button>
            `;
        card.querySelector('.btn-delete-book').addEventListener('click', async () => {
          if (confirm(`Bạn muốn xóa tri thức từ sách "${book.name}"?`)) {
            await fetch(`/api/user/books/${encodeURIComponent(book.name)}`, {
              method: 'DELETE',
              headers: {
                Authorization: 'Bearer ' + (localStorage.getItem('dinz_user_token') || ''),
              },
            });
            this.renderBookList();
          }
        });
        grid.appendChild(card);
      });
    } catch (err) {
      console.error('Failed to load books:', err);
    }
  },
};

document.addEventListener("DOMContentLoaded", () =>
  KnowledgeStorage.init().then(() => BookUI.init()),
);

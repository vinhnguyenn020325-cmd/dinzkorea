/**
 * translation-ui.js
 * Controller cho giao diện Dịch nâng cao và Bóc tách Tri thức (Từ vựng, Ngữ pháp)
 */

const TranslationUI = {
  _extractedVocab: [],
  _extractedGrammar: [],
  _translatedText: "",
  _inputText: "",

  init() {
    const btnGo = document.getElementById("btnTranslateGo");
    const btnClear = document.getElementById("btnTranslateClear");
    const btnCopy = document.getElementById("btnCopyTranslation");
    const btnSave = document.getElementById("btnSaveTranslationData");

    if (btnGo) btnGo.addEventListener("click", () => this.translateAndAnalyze());
    if (btnClear) btnClear.addEventListener("click", () => this.clearAll());
    if (btnCopy) btnCopy.addEventListener("click", () => this.copyToClipboard());
    if (btnSave) btnSave.addEventListener("click", () => this.saveToLearningDatabase());

    // Đăng ký tab với app switchTab nếu cần thiết
    console.log("🚀 Translation UI initialized successfully.");
  },

  showAnalysisTab(tab) {
    const vocabArea = document.getElementById("translateExtractedVocabArea");
    const grammarArea = document.getElementById("translateExtractedGrammarArea");
    const tabVocab = document.getElementById("tabTranslateVocab");
    const tabGrammar = document.getElementById("tabTranslateGrammar");

    if (vocabArea) vocabArea.style.display = tab === "vocab" ? "block" : "none";
    if (grammarArea) grammarArea.style.display = tab === "grammar" ? "block" : "none";

    if (tabVocab) tabVocab.classList.toggle("active", tab === "vocab");
    if (tabGrammar) tabGrammar.classList.toggle("active", tab === "grammar");
  },

  async translateAndAnalyze() {
    const input = document.getElementById("translateInput");
    const text = input ? input.value.trim() : "";
    if (!text) {
      this._toast("⚠️ Vui lòng nhập văn bản tiếng Hàn cần dịch.", "warning");
      return;
    }

    this._inputText = text;
    this._showLoading(true);

    try {
      // 1. Dịch đoạn văn bằng API dịch tự động (Không dùng AI)
      const transRes = await fetch("/api/translate-paragraph", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!transRes.ok) throw new Error("Không thể dịch văn bản.");
      const transData = await transRes.json();
      this._translatedText = transData.translated || "";

      // 2. Bóc tách Từ vựng & Ngữ pháp bằng thuật toán quy tắc (SmartBookParser)
      let extracted = { vocabulary: [], grammar: [] };
      if (window.SmartBookParser) {
        extracted = window.SmartBookParser.extract(text, "Đoạn văn dịch");
      }

      this._extractedVocab = extracted.vocabulary || [];
      this._extractedGrammar = extracted.grammar || [];

      // 3. Dịch các từ vựng chưa có nghĩa bằng API dịch từ vựng
      const pendingVocab = this._extractedVocab.filter((v) => !v.vietnamese || v.vietnamese === "Chưa dịch");
      if (pendingVocab.length > 0) {
        const vocabRes = await fetch("/api/translate-words", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ words: pendingVocab.map((v) => v.korean || v.word) }),
        });
        if (vocabRes.ok) {
          const vocabData = await vocabRes.json();
          if (vocabData.success && Array.isArray(vocabData.translations)) {
            vocabData.translations.forEach((t) => {
              const item = this._extractedVocab.find((v) => (v.korean || v.word) === t.korean);
              if (item) {
                item.vietnamese = t.vietnamese;
              }
            });
          }
        }
      }

      this._showLoading(false);
      this.renderResults();
      this._toast("🎉 Dịch và phân tích tri thức thành công!", "success");
    } catch (e) {
      this._showLoading(false);
      this._toast("❌ Lỗi xử lý: " + e.message, "error");
    }
  },

  renderResults() {
    // Ẩn Tip và hiển thị các card kết quả
    const tip = document.getElementById("translationStatusTip");
    const outputCard = document.getElementById("translationOutputCard");
    const analysisCard = document.getElementById("translationAnalysisCard");
    const outputText = document.getElementById("translateOutputText");

    if (tip) tip.style.display = "none";
    if (outputCard) outputCard.style.display = "flex";
    if (analysisCard) analysisCard.style.display = "flex";
    if (outputText) outputText.textContent = this._translatedText;

    // Cập nhật số lượng đếm trên tab
    const vocabCount = document.getElementById("extractedTranslateVocabCount");
    const grammarCount = document.getElementById("extractedTranslateGrammarCount");
    if (vocabCount) vocabCount.textContent = this._extractedVocab.length;
    if (grammarCount) grammarCount.textContent = this._extractedGrammar.length;

    // Render danh sách từ vựng
    const vocabContainer = document.getElementById("translateVocabListContainer");
    if (vocabContainer) {
      vocabContainer.innerHTML = this._extractedVocab.length === 0
        ? '<div style="color:var(--text-muted); font-size:13px; text-align:center; padding:20px 0;">Không bóc tách được từ vựng nào.</div>'
        : this._extractedVocab.map((v) => `
            <div class="extract-item" style="background:var(--bg3); border:1px solid var(--border); padding:10px 14px; border-radius:var(--radius-sm); display:flex; justify-content:space-between; align-items:center; transition: all 0.2s;">
              <div>
                <strong style="color:var(--text); font-size:1.05rem;">${v.korean}</strong>
                <div style="color:var(--vocab-color, var(--accent2)); font-size:0.85rem; font-weight:700; margin-top:2px;">${v.vietnamese}</div>
                ${v.example_ko ? `<div style="font-size:0.75rem; color:var(--text-muted); margin-top:4px; font-style:italic;">Ví dụ: ${v.example_ko}</div>` : ""}
              </div>
              <button class="card-speak" style="width:26px; height:26px; border-radius:50%; background:var(--bg); border:1px solid var(--border); display:flex; align-items:center; justify-content:center; font-size:0.8rem; cursor:pointer;" onclick="event.stopPropagation(); window.speak?.('${v.korean}')">🔊</button>
            </div>
          `).join("");
    }

    // Render danh sách ngữ pháp
    const grammarContainer = document.getElementById("translateGrammarListContainer");
    if (grammarContainer) {
      grammarContainer.innerHTML = this._extractedGrammar.length === 0
        ? '<div style="color:var(--text-muted); font-size:13px; text-align:center; padding:20px 0;">Không tìm thấy ngữ pháp quen thuộc.</div>'
        : this._extractedGrammar.map((g) => `
            <div class="extract-item" style="background:var(--bg3); border:1px solid var(--border); padding:10px 14px; border-radius:var(--radius-sm); display:flex; justify-content:space-between; align-items:center; transition: all 0.2s;">
              <div>
                <strong style="color:var(--text); font-size:1.02rem;">${g.pattern || g.form}</strong>
                <div style="color:var(--grammar-color, var(--accent3)); font-size:0.82rem; font-weight:700; margin-top:2px;">${g.vietnamese || g.meaning}</div>
                <div style="display:inline-block; background:rgba(168, 85, 247, 0.12); color:var(--accent3); font-size:0.68rem; padding:2px 6px; border-radius:4px; margin-top:4px; font-weight:700;">${g.level || "Trung cấp"}</div>
              </div>
              <button class="card-speak" style="width:26px; height:26px; border-radius:50%; background:var(--bg); border:1px solid var(--border); display:flex; align-items:center; justify-content:center; font-size:0.8rem; cursor:pointer;" onclick="event.stopPropagation(); window.speak?.('${g.example_ko || g.pattern || g.form}')">🔊</button>
            </div>
          `).join("");
    }

    this.showAnalysisTab("vocab");
  },

  clearAll() {
    const input = document.getElementById("translateInput");
    if (input) input.value = "";

    this._extractedVocab = [];
    this._extractedGrammar = [];
    this._translatedText = "";
    this._inputText = "";

    const tip = document.getElementById("translationStatusTip");
    const outputCard = document.getElementById("translationOutputCard");
    const analysisCard = document.getElementById("translationAnalysisCard");

    if (tip) tip.style.display = "flex";
    if (outputCard) outputCard.style.display = "none";
    if (analysisCard) analysisCard.style.display = "none";

    this._toast("Đã xóa nội dung", "info");
  },

  copyToClipboard() {
    if (!this._translatedText) return;
    navigator.clipboard.writeText(this._translatedText);
    this._toast("📋 Đã sao chép bản dịch vào bộ nhớ tạm!", "success");
  },

  async saveToLearningDatabase() {
    if (this._extractedVocab.length === 0 && this._extractedGrammar.length === 0) {
      this._toast("Không có dữ liệu để lưu.", "warning");
      return;
    }

    const title = "Dịch nâng cao_" + new Date().toLocaleDateString();

    try {
      // 1. Gộp vào client-side state
      if (window.BooksUI && typeof window.BooksUI._mergeIntoLearningData === "function") {
        window.BooksUI._mergeIntoLearningData(this._extractedVocab, this._extractedGrammar, title);
      }

      // 2. Gửi lên server lưu vào DB chung/riêng
      const res = await fetch("/api/books/save-to-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vocabulary: this._extractedVocab,
          grammar: this._extractedGrammar,
          bookName: title,
        }),
      });
      const data = await res.json();
      if (data.success) {
        this._toast(`💾 Đã lưu thành công ${this._extractedVocab.length} từ vựng và ${this._extractedGrammar.length} ngữ pháp!`, "success");
      } else {
        throw new Error(data.error);
      }
    } catch (e) {
      this._toast("❌ Lỗi lưu kho tri thức: " + e.message, "error");
    }
  },

  _showLoading(show) {
    const btnGo = document.getElementById("btnTranslateGo");
    if (!btnGo) return;
    if (show) {
      btnGo.disabled = true;
      btnGo.innerHTML = '<span class="typing-cursor">⏳ Đang xử lý...</span>';
    } else {
      btnGo.disabled = false;
      btnGo.innerHTML = "🔤 Dịch & Phân tích";
    }
  },

  _toast(message, type = "info") {
    if (window.TopikUI?.showToast) {
      window.TopikUI.showToast(message, type);
    } else if (window.BooksUI?.showToast) {
      window.BooksUI.showToast(message, type);
    } else {
      alert(message);
    }
  },
};

if (typeof window !== "undefined") {
  window.TranslationUI = TranslationUI;
}

document.addEventListener("DOMContentLoaded", () => TranslationUI.init());

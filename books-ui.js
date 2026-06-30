/**
 * books-ui.js
 * UI controller cho Thư viện sách - upload, trích xuất vocab/grammar
 */

const BooksUI = {
  _open: false,
  _extractedData: { vocabulary: [], grammar: [], bookName: "" },
  _lastUploadFile: null,

  _activeTab: "vocab",
  _books: [],
  _query: "",
  _sort: "newest",

  togglePanel() {
    this._open = !this._open;
    const body = document.getElementById("booksUploadBody");
    const arrow = document.getElementById("booksPanelArrow");
    if (body) body.style.display = this._open ? "block" : "none";
    if (arrow) arrow.textContent = this._open ? "▲" : "▼";
  },

  init() {
    this.initTranslationButton();
    const input = document.getElementById("bookFileInput");
    if (input) {
      input.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) this.processFile(file);
        input.value = "";
      });
    }
    const search = document.getElementById("bookSearchInput");
    const sort = document.getElementById("bookSortSelect");
    if (search) {
      search.addEventListener("input", () => {
        this._query = search.value.trim().toLowerCase();
        this._renderBookCards(this._books);
      });
    }
    if (sort) {
      sort.addEventListener("change", () => {
        this._sort = sort.value;
        this._renderBookCards(this._books);
      });
    }
    
    // Thêm nút Đọc lại toàn bộ vào header nếu chưa có
    const controls = document.querySelector('.books-controls');
    if (controls && !document.getElementById('btnReingestAll')) {
      const btn = `<button id="btnReingestAll" class="btn-topik secondary" onclick="BooksUI.reingestBooks()" style="margin-left: 10px;">🔄 Đọc lại toàn bộ</button>`;
      controls.insertAdjacentHTML('beforeend', btn);
    }

    this.initSelectionListener();
    this.renderLibrary();
  },

  onDrop(event) {
    event.preventDefault();
    document.getElementById("booksDropZone")?.classList.remove("dragging");
    const file = event.dataTransfer.files[0];
    if (!file) return;
    if (!/\.(pdf|docx|txt|epub|hwp|hwpx|png|jpg|jpeg|webp)$/i.test(file.name)) {
      this._toast(
        "⚠️ Chỉ hỗ trợ PDF, DOCX, TXT, EPUB, HWP, và định dạng ảnh (PNG, JPG, ...)",
        "warning",
      );
      return;
    }
    this.processFile(file);
  },

  async processFile(file) {
    if (file.size > 100 * 1024 * 1024) {
      this._toast('⚠️ Kích thước file vượt quá 100 MB, không thể tải lên.', 'warning');
      return;
    }
    const cleanBookName = this.sanitizeName(file.name);
    this._showProgress(true, `Đang nạp file: ${cleanBookName}`);
    this._hidePreview();
    this._extractedData = { vocabulary: [], grammar: [], bookName: cleanBookName };
    this._lastUploadFile = file;

    try {
      let vocabulary = [];
      let grammar = [];
      let clientParsed = false;

      const ext = cleanBookName.split(".").pop().toLowerCase();
      if (["txt", "pdf", "docx", "epub", "hwp", "hwpx"].includes(ext)) {
        try {
          this._setProgress(
            15,
            `Đang phân tích nhanh client-side: ${cleanBookName}`,
          );
          const text = await SmartBookParser.readFile(file);
          if (text && text.trim().length > 150) {
            const extracted = SmartBookParser.extract(text, cleanBookName);
            vocabulary = extracted.vocabulary || [];
            grammar = extracted.grammar || [];
            if (vocabulary.length > 0 || grammar.length > 0) {
              clientParsed = true;
              this._extractedData.rawText = text;
              console.log(
                `⚡ [CLIENT-SIDE PARSER] Đã phân tích thành công ${vocabulary.length} từ vựng, ${grammar.length} ngữ pháp từ ${cleanBookName}`,
              );
            }
          }
        } catch (clientErr) {
          console.warn(
            "Client-side parse failed, falling back to server:",
            clientErr,
          );
        }
      }

      if (!clientParsed) {
        this._setProgress(20, `Đang gửi file ${cleanBookName} lên máy chủ...`);

        const formData = new FormData();
        const cleanFile = new File([file], cleanBookName, { type: file.type });
        formData.append("file", cleanFile);
        formData.append("type", "book");

        const response = await fetch("/api/parse-document", {
          method: "POST",
          body: formData,
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || "Không thể phân tích tài liệu.");
        }

        this._setProgress(70, `Đang xử lý kết quả phân tích...`);
        const resData = await response.json();
        const extractedData = resData.data || {};
        vocabulary = extractedData.vocabulary || [];
        grammar = extractedData.grammar || [];
        this._extractedData.rawText = extractedData.rawText || "";
      }

      // Tự động dịch các từ vựng chưa có nghĩa tiếng Việt
      const pendingTranslate = (vocabulary || []).filter(
        (v) => !v.vietnamese || v.vietnamese === "Chưa dịch",
      );
      if (pendingTranslate.length > 0) {
        this._setProgress(
          92,
          `Đang dịch tự động ${pendingTranslate.length} từ vựng...`,
        );
        try {
          const transRes = await fetch("/api/translate-words", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              words: pendingTranslate.map((v) => v.korean),
            }),
          });
          if (transRes.ok) {
            const transData = await transRes.json();
            if (transData.success && Array.isArray(transData.translations)) {
              transData.translations.forEach((t) => {
                const item = vocabulary.find((v) => v.korean === t.korean);
                if (item) {
                  item.vietnamese = t.vietnamese;
                }
              });
            }
          }
        } catch (transErr) {
          console.warn("Tự động dịch từ vựng thất bại:", transErr);
        }
      }

      this._setProgress(
        95,
        `Tìm thấy ${vocabulary ? vocabulary.length : 0} từ, ${grammar ? grammar.length : 0} ngữ pháp`,
      );
      this._extractedData.vocabulary = vocabulary || [];
      this._extractedData.grammar = grammar || [];

      await new Promise((r) => setTimeout(r, 400));
      this._showProgress(false);

      if (
        this._extractedData.vocabulary.length === 0 &&
        this._extractedData.grammar.length === 0
      ) {
        this._toast(
          "⚠️ Không trích xuất được nội dung. File có thể trống hoặc định dạng lỗi.",
          "warning",
        );
      } else {
        this._renderPreview(
          this._extractedData.vocabulary,
          this._extractedData.grammar,
          file.name,
        );
        // Auto-save per‑user after successful extraction
        this.saveBookPrivately();
        this._toast(
          `✅ Trích xuất & dịch thành công ${this._extractedData.vocabulary.length} từ vựng!`,
          "success",
        );
      }
    } catch (err) {
      this._showProgress(false);
      this._toast(`❌ ${err.message}`, "error");
    }
  },

  _renderPreview(vocabulary, grammar, bookName) {
    const area = document.getElementById("booksPreviewArea");
    const vocabList = document.getElementById("previewVocabList");
    const grammarList = document.getElementById("previewGrammarList");
    const vocabCount = document.getElementById("previewVocabCount");
    const grammarCount = document.getElementById("previewGrammarCount");

    if (!area) return;

    if (vocabCount) vocabCount.textContent = vocabulary.length;
    if (grammarCount) grammarCount.textContent = grammar.length;

    // Render vocab (hiển thị tối đa 30)
    if (vocabList) {
      vocabList.innerHTML =
        vocabulary.length === 0
          ? '<p style="color:var(--text-muted); text-align:center; padding:20px;">Không tìm thấy từ vựng nào</p>'
          : vocabulary
              .slice(0, 30)
              .map(
                (v) => `
          <div class="extract-item">
            <div class="extract-item-kr">${v.korean}</div>
            <div class="extract-item-vn">${v.vietnamese}</div>
            ${v.example_ko ? `<div class="extract-item-ex">${v.example_ko}</div>` : ""}
          </div>
        `,
              )
              .join("") +
            (vocabulary.length > 30
              ? `<p class="extract-more">+ ${vocabulary.length - 30} từ nữa...</p>`
              : "");
    }

    // Render grammar
    if (grammarList) {
      grammarList.innerHTML =
        grammar.length === 0
          ? '<p style="color:var(--text-muted); text-align:center; padding:20px;">Không tìm thấy ngữ pháp nào</p>'
          : grammar
              .slice(0, 20)
              .map(
                (g) => `
          <div class="extract-item">
            <div class="extract-item-kr">${g.pattern}</div>
            <div class="extract-item-vn">${g.vietnamese}</div>
            <div class="extract-item-level">${g.level || "Trung cấp"}</div>
            ${g.example_ko ? `<div class="extract-item-ex">${g.example_ko}</div>` : ""}
          </div>
        `,
              )
              .join("") +
            (grammar.length > 20
              ? `<p class="extract-more">+ ${grammar.length - 20} mẫu nữa...</p>`
              : "");
    }

    area.style.display = "block";
    this.showTab("vocab");

    // Mở panel nếu đang đóng
    if (!this._open) this.togglePanel();
  },

  showTab(tab) {
    this._activeTab = tab;
    const vocabEl = document.getElementById("previewVocabList");
    const grammarEl = document.getElementById("previewGrammarList");
    const tabs = document.querySelectorAll(".extract-tab");

    if (vocabEl) vocabEl.style.display = tab === "vocab" ? "block" : "none";
    if (grammarEl)
      grammarEl.style.display = tab === "grammar" ? "block" : "none";
    tabs.forEach((t, i) => {
      t.classList.toggle(
        "active",
        (tab === "vocab" && i === 0) || (tab === "grammar" && i === 1),
      );
    });
  },

  _showProgress(show, label = "") {
    const el = document.getElementById("booksUploadProgress");
    const lbl = document.getElementById("booksProgressLabel");
    if (el) el.style.display = show ? "block" : "none";
    if (lbl && label) lbl.textContent = label;
    if (show) this._setProgress(5);
  },

  _setProgress(pct, label) {
    const fill = document.getElementById("booksProgressFill");
    const lbl = document.getElementById("booksProgressLabel");
    if (fill) fill.style.width = `${Math.min(pct, 100)}%`;
    if (lbl && label) lbl.textContent = label;
  },

  _hidePreview() {
    const area = document.getElementById("booksPreviewArea");
    if (area) area.style.display = "none";
  },

  clearPreview() {
    this._extractedData = { vocabulary: [], grammar: [], bookName: "" };
    this._hidePreview();
    this._toast("Đã xóa dữ liệu tạm", "info");
  },

  async saveToServer() {
    const token = localStorage.getItem('dinz_user_token');
    if (token) {
      await this.saveBookPrivately();
      return;
    }
    const { vocabulary, grammar, bookName, rawText } = this._extractedData;
    const file = this._lastUploadFile;
    if (!vocabulary.length && !grammar.length) {
      this._toast('Không có dữ liệu để lưu', 'warning');
      return;
    }

    try {
      const res = await fetch("/api/books/save-to-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vocabulary, grammar, bookName, rawText }),
      });
      const data = await res.json();
      if (data.success) {
        this._toast(
          `✅ Đã lưu ${vocabulary.length} từ vựng, ${grammar.length} ngữ pháp!`,
          "success",
        );
        this._mergeIntoLearningData(vocabulary, grammar, bookName);
        this._hidePreview();
        this._extractedData = { vocabulary: [], grammar: [], bookName: "" };
        this.renderLibrary();
      } else {
        this._toast("❌ Lỗi lưu dữ liệu: " + (data.error || ""), "error");
      }
    } catch (e) {
      this._toast("❌ Không kết nối được server", "error");
    }
  },

  async renderLibrary() {
    const grid = document.getElementById("bookGrid");
    if (!grid) return;

    try {
      const token = localStorage.getItem("dinz_user_token");
      const url = token ? "/api/user/books" : "/api/books";
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Không thể tải danh sách tài liệu.");
      const books = await res.json();
      this._books = Array.isArray(books) ? books : [];

      document.getElementById("countBooks").textContent = this._books.length;

      let totalVocab = 0;
      let totalGrammar = 0;
      this._books.forEach((b) => {
        totalVocab += b.vocabCount || 0;
        totalGrammar += b.grammarCount || 0;
      });

      document.getElementById("countExtractedVocab").textContent = totalVocab;
      document.getElementById("countExtractedGrammar").textContent =
        totalGrammar;

      this._renderBookCards(this._books);

      // Auto-load vocabulary and grammar of all books on startup/library render
      if (this._books.length > 0) {
        Promise.all(this._books.map(async (book) => {
          try {
            const extUrl = token
              ? `/api/user/books/ext/${encodeURIComponent(book.name)}`
              : `/api/books/ext/${encodeURIComponent(book.name)}`;
            const extRes = await fetch(extUrl, { headers });
            if (extRes.ok) {
              const extData = await extRes.json();
              if (extData.vocabulary || extData.grammar) {
                this._mergeIntoLearningData(extData.vocabulary || [], extData.grammar || [], book.name);
              }
            }
          } catch (e) {
            console.error("Lỗi tự động nạp tri thức của sách:", book.name, e);
          }
        })).then(() => {
          // Force UI update
          try {
            if (window.renderVocab && window.vocabData) window.renderVocab(window.vocabData);
            if (window.renderGrammar && window.grammarData) window.renderGrammar(window.grammarData);
          } catch (e) {}
        });
      }
    } catch (err) {
      console.error(err);
      grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--accent); padding: 20px;">❌ Lỗi: ${err.message}</div>`;
    }
  },

  _renderBookCards(books) {
    const grid = document.getElementById("bookGrid");
    if (!grid) return;
    const query = this._query;
    const normalizeSearch = (value) =>
      String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9가-힣]+/g, "");
    const normalizedQuery = normalizeSearch(query);
    let visibleBooks = [...(books || [])].filter((book) => {
      if (!query) return true;
      return normalizeSearch(book.name).includes(normalizedQuery);
    });

    visibleBooks.sort((a, b) => {
      if (this._sort === "name")
        return String(a.name || "").localeCompare(String(b.name || ""));
      if (this._sort === "vocab")
        return (b.vocabCount || 0) - (a.vocabCount || 0);
      if (this._sort === "grammar")
        return (b.grammarCount || 0) - (a.grammarCount || 0);
      return new Date(b.processedAt || 0) - new Date(a.processedAt || 0);
    });

    grid.innerHTML = "";
    if (visibleBooks.length === 0) {
      grid.innerHTML = `
          <div class="books-empty-state">
            <div class="books-empty-icon">📂</div>
            <h3>${books.length ? "Không tìm thấy tài liệu phù hợp" : "Chưa có tài liệu nào"}</h3>
            <p>${books.length ? "Thử đổi từ khóa hoặc chế độ sắp xếp." : "Kéo thả giáo trình hoặc sách tiếng Hàn để nạp vào kho học."}</p>
            <button class="btn-topik blue" onclick="document.getElementById('bookFileInput').click()">Nạp sách đầu tiên</button>
          </div>
        `;
      return;
    }

    visibleBooks.forEach((book) => {
      const card = document.createElement("div");
      card.className = "library-book-card animate-slide-up";
      const processedAt = book.processedAt
        ? new Date(book.processedAt).toLocaleDateString()
        : "Đã nạp";
      const safeName = this._escapeHtml(book.name || "Tài liệu không tên");
      const attrName = this._escapeAttr(book.name || "");

      card.innerHTML = `
          <div>
            <div class="book-card-date" style="color: var(--book-color)">📅 ${processedAt}</div>
            <div class="book-card-title">📖 ${safeName}</div>
            <div class="book-card-metrics">
              <span><strong>${book.vocabCount || 0}</strong> từ vựng</span>
              <span><strong>${book.grammarCount || 0}</strong> ngữ pháp</span>
            </div>
          </div>
          <div class="book-card-actions">
            <button class="btn-topik danger" data-name="${attrName}" onclick="BooksUI.deleteBook(this)">Xóa</button>
            <button class="btn-topik green" data-name="${attrName}" onclick="BooksUI.openReader(this)">Đọc sách</button>
            <button class="btn-topik blue" data-name="${attrName}" onclick="BooksUI.studyBook(this)">Học ngay</button>
          </div>
        `;
      grid.appendChild(card);
    });
  },

  async deleteBook(btn) {
    const name = btn.getAttribute("data-name");
    if (!confirm(`Bạn có chắc chắn muốn xóa tri thức từ tài liệu "${name}"?`))
      return;
    try {
      const token = localStorage.getItem("dinz_user_token");
      const url = token ? `/api/user/books/${encodeURIComponent(name)}` : `/api/books/${encodeURIComponent(name)}`;
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(url, {
        method: "DELETE",
        headers
      });
      const data = await res.json();
      if (data.success) {
        this._toast(`🗑️ Đã xóa tài liệu: ${name}`, "success");
        this.renderLibrary();
      } else {
        this._toast("❌ Lỗi: Không thể xóa tài liệu.", "error");
      }
    } catch (e) {
      this._toast("❌ Không thể kết nối server.", "error");
    }
  },

  async studyBook(btn) {
    const name = btn.getAttribute("data-name");
    localStorage.setItem("dinz_active_book", name);
    this._toast(
      `📖 Đã kích hoạt tài liệu: ${name}. Đang tải dữ liệu học tập...`,
      "info",
    );

    try {
      const token = localStorage.getItem("dinz_user_token");
      const url = token
        ? `/api/user/books/ext/${encodeURIComponent(name)}`
        : `/api/books/ext/${encodeURIComponent(name)}`;
      
      const headers = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Không thể tải tri thức của sách từ máy chủ");
      
      const data = await res.json();
      if (data.vocabulary || data.grammar) {
        const vocab = data.vocabulary || [];
        const grammar = data.grammar || [];
        
        // Merge vào kho học tập
        this._mergeIntoLearningData(vocab, grammar, name);
        
        this._toast(
          `📖 Đã nạp thành công ${vocab.length} từ vựng và ${grammar.length} ngữ pháp từ sách "${name}"!`,
          "success",
        );
      }
    } catch (err) {
      console.error(err);
      this._toast("❌ Lỗi tải dữ liệu sách: " + err.message, "error");
    }

    // Cập nhật giao diện Chat gợi ý các hành động liên quan đến sách
    if (window.ChatController) {
      window.ChatController.setActiveContext({
        bookName: name,
        vocabCount: window.vocabData?.length || 0,
        grammarCount: window.grammarData?.length || 0
      });
    }

    // Luôn đẩy vocab/grammar từ kho sách đang nạp vào UI (nếu đã có)
    // (sau khi “Học ngay” người dùng cần thấy card vocab/grammar lập tức)
    try {
      if (window.renderVocab && window.vocabData)
        window.renderVocab(window.vocabData);
      if (window.renderGrammar && window.grammarData)
        window.renderGrammar(window.grammarData);
    } catch {}

    // Gợi ý prompt vào chat để hệ thống trả về nội dung học.
    const input = document.getElementById("chatInput");
    if (input) {
      input.value = `Từ tài liệu "${name}", hãy hiện danh sách từ vựng và ngữ pháp quan trọng nhất (kèm ví dụ). Sau đó gợi ý bài luyện nhanh.`;
      input.focus();
    }

    // Chỉ đảm bảo: hiển thị danh sách vocab & grammar trong mục học.
    // Không chuyển tab sang conversation.
    // Lý do: index.html có thể render vocab/grammar theo đúng hàm renderX trên tab.
    try {
      if (window.switchTab && window.renderVocab) window.switchTab("vocab");
      // ép render lại
      if (window.renderVocab && window.vocabData)
        window.renderVocab(window.vocabData);
      if (window.renderGrammar && window.grammarData)
        window.renderGrammar(window.grammarData);
      // nếu switchTab('vocab') che mất grammar, thì ít nhất user vẫn thấy vocab ngay.
    } catch {}
  },

  async reingestBooks() {
    if (!confirm("Bạn có muốn bóc tách lại toàn bộ kho sách không? Quá trình này sẽ cập nhật từ vựng và ví dụ mới nhất cho tất cả tài liệu.")) return;
    
    this._showProgress(true, "Đang quét lại toàn bộ kho tri thức...");
    try {
      const res = await fetch("/api/books/reingest", { method: "POST" });
      const data = await res.json();
      this._showProgress(false);
      
      if (!res.ok || !data.success) throw new Error(data.error || "Đồng bộ thất bại");
      
      this._toast("✅ Đã đọc lại toàn bộ sách thành công!", "success");
      await this.renderLibrary();
    } catch (e) {
      this._showProgress(false);
      this._toast("❌ Không đồng bộ được kho sách", "error");
    }
  },

  _mergeIntoLearningData(vocabulary, grammar, bookName) {
    const vocabTarget = window.vocabData || [];
    const grammarTarget = window.grammarData || [];
    const has = (list, key, value) =>
      list.some(
        (item) =>
          String(item[key] || "")
            .normalize("NFC")
            .trim()
            .toLowerCase() ===
          String(value || "")
            .normalize("NFC")
            .trim()
            .toLowerCase(),
      );

    vocabulary.forEach((v) => {
      const korean = v.korean || v.word;
      if (!korean || has(vocabTarget, "korean", korean)) return;
      vocabTarget.unshift({
        korean,
        vietnamese: v.vietnamese || v.meaning || "Chưa dịch",
        example: v.example_ko || v.example || "",
        exampleMeaning: v.example_vi || "",
        source: bookName,
      });
    });

    grammar.forEach((g) => {
      const form = g.pattern || g.form;
      if (!form || has(grammarTarget, "form", form)) return;
      grammarTarget.unshift({
        form,
        meaning: g.vietnamese || g.meaning || "Mẫu ngữ pháp từ sách",
        example: g.example_ko || g.example || "",
        source: bookName,
      });
    });

    window.vocabData = vocabTarget;
    window.grammarData = grammarTarget;
    window.renderVocab?.(window.vocabData);
    window.renderGrammar?.(window.grammarData);
  },

  _toast(message, type = "info") {
    if (window.TopikUI?.showToast) {
      TopikUI.showToast(message, type);
    } else {
      const icons = { info: "ℹ️", success: "✅", error: "❌", warning: "⚠️" };
      const div = document.createElement("div");
      div.className = `toast-notification ${type}`;
      div.style.cssText = "position: fixed; bottom: 20px; right: 20px; background: var(--card-bg); border: 1px solid var(--border); padding: 12px 24px; border-radius: 12px; box-shadow: var(--shadow); z-index: 10002; display: flex; align-items: center; gap: 8px; color: var(--text); font-weight: 700; animation: slideIn 0.3s ease;";
      div.innerHTML = `${icons[type]} ${message}`;
      document.body.appendChild(div);
      setTimeout(() => div.remove(), 3000);
    }
  },

  _escapeHtml(str) {
    if (!str) return "";
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  _escapeAttr(str) {
    if (!str) return "";
    return str.replace(/"/g, "&quot;").replace(/'/g, "&#039;");
  },

  sanitizeName(str) {
    if (!str) return "unnamed";
    let cleaned = str.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/g, "");
    cleaned = cleaned.replace(/[\\/:*?"<>|]/g, "_");
    return cleaned.trim();
  },

  openReader(btn) {
    const name = btn.getAttribute("data-name");
    this._activeBookName = name;

    // Reset reader state
    this._readerPages = [];
    this._readerCurrentPage = 0;
    this._readerFontSize = parseInt(localStorage.getItem('dinz_reader_font') || '18', 10);
    this._readerSidebarOpen = true;
    this._readerBookmarks = this._loadBookmarks(name);
    this._readerTranslatedText = '';
    this._readerTranslatedSource = '';
    this._currentReaderText = '';
    this._selectedText = '';

    // Hide list elements
    this._toggleListElements(false);

    // Show reader container
    const container = document.getElementById("bookReaderContainer");
    if (container) container.style.display = "block";

    document.getElementById("activeBookName").textContent = name;
    document.getElementById("readerTextContent").textContent = "⏳ Đang tải nội dung sách...";
    document.getElementById("readerNotesTextarea").value = "";
    document.getElementById("notesStatus").textContent = "Đang tải ghi chép...";

    // Set font size
    this._applyFontSize();
    // Render bookmarks
    this._renderBookmarks();

    this.loadBookReaderData(name);
  },

  closeReader() {
    const container = document.getElementById("bookReaderContainer");
    if (container) container.style.display = "none";

    this._toggleListElements(true);
    this._activeBookName = null;
    this.hideSelectionTooltip();
    this.hideTranslateBar();
  },

  _toggleListElements(show) {
    const displayVal = show ? "block" : "none";
    const flexDisplayVal = show ? "flex" : "none";
    const gridDisplayVal = show ? "grid" : "none";

    const hero = document.querySelector(".books-hero");
    if (hero) hero.style.display = flexDisplayVal;

    const toolbar = document.querySelector(".books-toolbar");
    if (toolbar) toolbar.style.display = flexDisplayVal;

    const insights = document.querySelector(".books-insight-grid");
    if (insights) insights.style.display = gridDisplayVal;

    const upload = document.getElementById("booksUploadPanel");
    if (upload) upload.style.display = displayVal;

    const stats = document.querySelector(".books-stats-grid");
    if (stats) stats.style.display = gridDisplayVal;

    const statusMsg = document.getElementById("bookStatusMessage");
    if (statusMsg) statusMsg.style.display = displayVal;

    const grid = document.getElementById("bookGrid");
    if (grid) grid.style.display = gridDisplayVal;
  },

  // ── Font Size ──────────────────────────────────────
  changeFontSize(delta) {
    this._readerFontSize = Math.min(28, Math.max(12, (this._readerFontSize || 18) + delta));
    localStorage.setItem('dinz_reader_font', this._readerFontSize);
    this._applyFontSize();
  },

  _applyFontSize() {
    const body = document.getElementById("readerTextContent");
    const label = document.getElementById("readerFontSizeLabel");
    if (body) body.style.fontSize = `${this._readerFontSize}px`;
    if (label) label.textContent = `${this._readerFontSize}px`;
  },

  // ── Pagination ────────────────────────────────────
  _CHARS_PER_PAGE: 2500,

  _buildPages(text) {
    const paragraphs = text.split(/\n{2,}|\r\n{2,}/);
    const pages = [];
    let current = '';
    for (const para of paragraphs) {
      if ((current + '\n\n' + para).length > this._CHARS_PER_PAGE && current.length > 0) {
        pages.push(current.trim());
        current = para;
      } else {
        current = current ? current + '\n\n' + para : para;
      }
    }
    if (current.trim()) pages.push(current.trim());
    return pages.length > 0 ? pages : [text];
  },

  _renderPage(pageIdx) {
    const pages = this._readerPages;
    if (!pages || pages.length === 0) return;
    const idx = Math.max(0, Math.min(pageIdx, pages.length - 1));
    this._readerCurrentPage = idx;

    const textEl = document.getElementById("readerTextContent");
    if (textEl) {
      textEl.textContent = pages[idx];
      // Scroll to top of page card
      const card = document.getElementById("readerPageCard");
      if (card) card.scrollTop = 0;
    }

    const indicator = document.getElementById("readerPageIndicator");
    if (indicator) indicator.textContent = `Trang ${idx + 1} / ${pages.length}`;

    const prevBtn = document.getElementById("btnReaderPrev");
    const nextBtn = document.getElementById("btnReaderNext");
    if (prevBtn) prevBtn.disabled = idx === 0;
    if (nextBtn) nextBtn.disabled = idx === pages.length - 1;
  },

  prevPage() {
    if (this._readerCurrentPage > 0) {
      this._renderPage(this._readerCurrentPage - 1);
    }
  },

  nextPage() {
    const pages = this._readerPages || [];
    if (this._readerCurrentPage < pages.length - 1) {
      this._renderPage(this._readerCurrentPage + 1);
    }
  },

  // ── Sidebar toggle ────────────────────────────────
  toggleReaderSidebar() {
    this._readerSidebarOpen = !this._readerSidebarOpen;
    const col = document.getElementById("readerSidebarCol");
    if (col) col.style.display = this._readerSidebarOpen ? "flex" : "none";
    const body = document.getElementById("readerBody3Col");
    if (body) {
      body.style.gridTemplateColumns = this._readerSidebarOpen ? "1fr 340px" : "1fr";
    }
  },

  switchSidebarTab(tab) {
    const paneNotes = document.getElementById("sidebarPaneNotes");
    const paneBookmarks = document.getElementById("sidebarPaneBookmarks");
    const tabNotes = document.getElementById("sidebarTabNotes");
    const tabBookmarks = document.getElementById("sidebarTabBookmarks");
    if (tab === 'notes') {
      if (paneNotes) paneNotes.style.display = "flex";
      if (paneBookmarks) paneBookmarks.style.display = "none";
      tabNotes?.classList.add("active");
      tabBookmarks?.classList.remove("active");
    } else {
      if (paneNotes) paneNotes.style.display = "none";
      if (paneBookmarks) paneBookmarks.style.display = "flex";
      tabNotes?.classList.remove("active");
      tabBookmarks?.classList.add("active");
    }
  },

  // ── Bookmark system ───────────────────────────────
  _loadBookmarks(bookName) {
    try {
      const key = `dinz_bookmarks_${bookName}`;
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch { return []; }
  },

  _saveBookmarks() {
    if (!this._activeBookName) return;
    const key = `dinz_bookmarks_${this._activeBookName}`;
    localStorage.setItem(key, JSON.stringify(this._readerBookmarks || []));
  },

  addBookmarkAtCurrent() {
    const page = this._readerCurrentPage;
    const pages = this._readerPages || [];
    const snippet = (pages[page] || '').slice(0, 60).replace(/\s+/g, ' ').trim();
    const label = snippet ? `"${snippet}..."` : `Trang ${page + 1}`;

    // Avoid duplicating same page
    if ((this._readerBookmarks || []).some(b => b.page === page)) {
      this._toast("⚠️ Trang này đã được đánh dấu.", "warning");
      return;
    }

    this._readerBookmarks = this._readerBookmarks || [];
    this._readerBookmarks.unshift({ page, label, addedAt: new Date().toISOString() });
    this._saveBookmarks();
    this._renderBookmarks();
    this._toast(`🔖 Đã đánh dấu trang ${page + 1}`, "success");

    // Switch to bookmark tab
    this.switchSidebarTab('bookmarks');
  },

  _renderBookmarks() {
    const list = document.getElementById("bookmarkList");
    if (!list) return;
    const bms = this._readerBookmarks || [];
    if (bms.length === 0) {
      list.innerHTML = `<div class="bookmark-empty">Chưa có bookmark nào.<br>Bấm <strong>＋ Bookmark</strong> để đánh dấu trang hiện tại.</div>`;
      return;
    }
    list.innerHTML = bms.map((b, i) => `
      <div class="bookmark-item" onclick="BooksUI._goToBookmark(${b.page})">
        <span class="bookmark-item-icon">🔖</span>
        <div class="bookmark-item-body">
          <div class="bookmark-item-title">${this._escapeHtml(b.label)}</div>
          <div class="bookmark-item-page">Trang ${b.page + 1}</div>
        </div>
        <button class="bookmark-item-delete" onclick="event.stopPropagation(); BooksUI._deleteBookmark(${i})" title="Xóa bookmark">✕</button>
      </div>
    `).join('');
  },

  _goToBookmark(page) {
    this._renderPage(page);
    const card = document.getElementById("readerPageCard");
    if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  },

  _deleteBookmark(idx) {
    this._readerBookmarks.splice(idx, 1);
    this._saveBookmarks();
    this._renderBookmarks();
    this._toast("🗑️ Đã xóa bookmark", "info");
  },

  // ── Load book data ────────────────────────────────
  async loadBookReaderData(name) {
    const token = localStorage.getItem("dinz_user_token");
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const url = token
        ? `/api/user/books/ext/${encodeURIComponent(name)}`
        : `/api/books/ext/${encodeURIComponent(name)}`;

      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Không thể tải nội dung sách.");
      const data = await res.json();

      const text = data.rawText || "";
      const textPanel = document.getElementById("readerTextContent");

      if (text.trim().length === 0) {
        if (textPanel) textPanel.innerHTML = `<div style="text-align:center;padding:50px;color:var(--text-muted);">
          <p style="font-size:2rem;margin-bottom:12px;">📭</p>
          <p>Không tìm thấy nội dung văn bản thô.</p>
          <p style="font-size:0.85rem;margin-top:8px;">(Có thể file được nạp trước bản cập nhật này)</p>
        </div>`;
        this._readerPages = [];
      } else {
        this._currentReaderText = text;
        this._readerPages = this._buildPages(text);
        this._renderPage(0);
        this._applyFontSize();
      }
    } catch (err) {
      console.error(err);
      const el = document.getElementById("readerTextContent");
      if (el) el.textContent = `❌ Lỗi: ${err.message}`;
    }

    // Load notes
    try {
      const url = token
        ? `/api/user/books/notes/${encodeURIComponent(name)}`
        : `/api/books/notes/${encodeURIComponent(name)}`;

      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        const notes = data.notes || "";
        document.getElementById("readerNotesTextarea").value = notes;
        document.getElementById("notesStatus").textContent = "Đã tải ghi chép.";
      }
    } catch (err) {
      console.error(err);
      document.getElementById("notesStatus").textContent = "Lỗi tải ghi chép.";
    }
  },

  _notesTimeout: null,
  onNotesInput() {
    const status = document.getElementById("notesStatus");
    if (status) status.textContent = "✍️ Có thay đổi chưa lưu...";

    clearTimeout(this._notesTimeout);
    this._notesTimeout = setTimeout(() => {
      this.saveActiveBookNotes();
    }, 1500);
  },

  async saveActiveBookNotes() {
    const name = this._activeBookName;
    if (!name) return;

    const notes = document.getElementById("readerNotesTextarea").value;
    const status = document.getElementById("notesStatus");
    if (status) status.textContent = "💾 Đang lưu ghi chép...";

    const token = localStorage.getItem("dinz_user_token");
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const url = token
      ? `/api/user/books/notes/${encodeURIComponent(name)}`
      : `/api/books/notes/${encodeURIComponent(name)}`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ notes }),
      });
      if (res.ok) {
        if (status) status.textContent = "✅ Đã lưu tất cả ghi chép";
      } else {
        if (status) status.textContent = "❌ Lưu thất bại.";
      }
    } catch (err) {
      console.error(err);
      if (status) status.textContent = "❌ Lỗi kết nối lưu ghi chép.";
    }
  },

  // ── Selection / Context menu ──────────────────────
  initSelectionListener() {
    // Delegate to document (works for dynamically rendered text too)
    const handleSelection = (e) => {
      // Only inside reader text content
      const textPanel = document.getElementById("readerTextContent");
      if (!textPanel) return;

      const selection = window.getSelection();
      const selectedText = selection?.toString().trim() || '';

      if (!selectedText || selectedText.length < 1) {
        this.hideSelectionTooltip();
        return;
      }

      // Allow selection anywhere in reader area
      const readerContainer = document.getElementById("bookReaderContainer");
      if (readerContainer && !readerContainer.contains(e.target)) {
        this.hideSelectionTooltip();
        return;
      }

      this._selectedText = selectedText;

      // Position context menu above the selection
      try {
        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();
        const tooltip = document.getElementById("selectionTooltip");
        if (tooltip) {
          tooltip.style.display = "block";
          // Recompute after display to get offsetWidth
          const tw = tooltip.offsetWidth || 260;
          const th = tooltip.offsetHeight || 70;
          let x = rect.left + rect.width / 2 - tw / 2;
          let y = rect.top - th - 12;

          // Clamp to viewport
          x = Math.max(8, Math.min(x, window.innerWidth - tw - 8));
          y = Math.max(8, y);

          tooltip.style.left = `${x}px`;
          tooltip.style.top = `${y}px`;
        }
      } catch (err) {
        console.warn("context menu position error:", err);
      }
    };

    document.addEventListener("mouseup", (e) => {
      // Small delay to let selection finalize
      setTimeout(() => handleSelection(e), 60);
    });

    document.addEventListener("touchend", (e) => {
      setTimeout(() => handleSelection(e), 80);
    });

    // Dismiss menu when clicking outside
    document.addEventListener("mousedown", (e) => {
      const tooltip = document.getElementById("selectionTooltip");
      if (tooltip && tooltip.style.display !== "none") {
        if (!tooltip.contains(e.target)) {
          this.hideSelectionTooltip();
        }
      }
    });

    // Bind all context menu buttons
    const btnTranslate = document.getElementById("btnTooltipTranslate");
    const btnVocab = document.getElementById("btnTooltipAddVocab");
    const btnGrammar = document.getElementById("btnTooltipAddGrammar");
    const btnNote = document.getElementById("btnTooltipAddNote");

    if (btnTranslate) {
      btnTranslate.onclick = (e) => {
        e.stopPropagation();
        this.hideSelectionTooltip();
        this.showTranslateBar(this._selectedText);
      };
    }
    if (btnVocab) {
      btnVocab.onclick = (e) => {
        e.stopPropagation();
        this.hideSelectionTooltip();
        this.openStudyItemForm("vocab");
      };
    }
    if (btnGrammar) {
      btnGrammar.onclick = (e) => {
        e.stopPropagation();
        this.hideSelectionTooltip();
        this.openStudyItemForm("grammar");
      };
    }
    if (btnNote) {
      btnNote.onclick = (e) => {
        e.stopPropagation();
        this.hideSelectionTooltip();
        this._appendToNotes(this._selectedText);
      };
    }
  },

  hideSelectionTooltip() {
    const tooltip = document.getElementById("selectionTooltip");
    if (tooltip) tooltip.style.display = "none";
  },

  // Append selected text as a quick note
  _appendToNotes(text) {
    const textarea = document.getElementById("readerNotesTextarea");
    if (!textarea) return;
    const current = textarea.value;
    const note = `\n📌 "${text}"\n`;
    textarea.value = (current + note).trimStart();
    this.onNotesInput();
    this._toast("📝 Đã thêm vào ghi chú!", "success");
    // Switch to notes tab
    this.switchSidebarTab('notes');
    // Scroll textarea to bottom
    textarea.scrollTop = textarea.scrollHeight;
  },

  // ── Translate Bar ─────────────────────────────────
  async showTranslateBar(text) {
    const bar = document.getElementById("readerTranslateBar");
    const sourceEl = document.getElementById("readerTranslateSource");
    const resultEl = document.getElementById("readerTranslateResult");

    if (!bar) return;
    this._readerTranslatedSource = text;
    this._readerTranslatedText = '';

    if (sourceEl) sourceEl.textContent = text;
    if (resultEl) resultEl.innerHTML = '<span class="reader-translate-loading">⌛ Đang dịch...</span>';

    bar.style.display = "block";
    bar.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    // Translate using free API
    const translated = await this._translateFree(text);
    this._readerTranslatedText = translated;
    if (resultEl) resultEl.textContent = translated || "(Không dịch được)";
  },

  hideTranslateBar() {
    const bar = document.getElementById("readerTranslateBar");
    if (bar) bar.style.display = "none";
  },

  // Free translation: tries MyMemory API (ko→vi), falls back to server
  async _translateFree(text) {
    // 1. Try MyMemory API (free, no key needed, 5000 chars/day)
    try {
      const encoded = encodeURIComponent(text.slice(0, 500));
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encoded}&langpair=ko|vi`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.responseStatus === 200 && data.responseData?.translatedText) {
          const t = data.responseData.translatedText;
          // Filter out obvious failures
          if (t && t !== text && !t.includes('MYMEMORY WARNING')) {
            return t;
          }
        }
      }
    } catch (e) {
      console.warn("MyMemory API failed:", e);
    }

    // 2. Fallback: server-side translate endpoint
    try {
      const res = await fetch("/api/translate-paragraph", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(8000)
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.translated) return data.translated;
      }
    } catch (e) {
      console.warn("Server translate failed:", e);
    }

    return "(Không dịch được - Kiểm tra kết nối mạng)";
  },

  // Save translated text as vocabulary
  async saveTranslatedAsVocab() {
    if (!this._readerTranslatedSource) return;
    this._selectedText = this._readerTranslatedSource;
    this.hideTranslateBar();
    this.openStudyItemForm("vocab");
    // Pre-fill Vietnamese meaning with translation
    setTimeout(() => {
      const vi = document.getElementById("studyItemVietnamese");
      if (vi && this._readerTranslatedText) vi.value = this._readerTranslatedText;
    }, 100);
  },

  // Save translated text to notes
  saveTranslatedAsNote() {
    const src = this._readerTranslatedSource;
    const trans = this._readerTranslatedText;
    if (!src) return;
    const note = `\n🌐 "${src}"\n   → ${trans || '(chưa dịch)'}\n`;
    const textarea = document.getElementById("readerNotesTextarea");
    if (textarea) {
      textarea.value = (textarea.value + note).trimStart();
      this.onNotesInput();
    }
    this.hideTranslateBar();
    this.switchSidebarTab('notes');
    this._toast("📝 Đã thêm bản dịch vào ghi chú!", "success");
  },

  // ── Study Item Form ───────────────────────────────
  openStudyItemForm(type) {
    const modal = document.getElementById("addStudyItemModal");
    if (!modal) return;

    modal.style.display = "flex";

    document.getElementById("studyItemType").value = type;
    document.getElementById("studyItemKorean").value = this._selectedText;
    document.getElementById("studyItemVietnamese").value = "";
    document.getElementById("studyItemExampleVi").value = "";

    document.getElementById("modalFormTitle").textContent =
      type === "vocab" ? "➕ Nạp Từ vựng mới" : "➕ Nạp Ngữ pháp mới";

    const sentence = this.findSentenceWithWord(this._selectedText);
    document.getElementById("studyItemExampleKo").value = sentence;

    this.autoTranslateModalItem();
  },

  closeStudyItemModal() {
    const modal = document.getElementById("addStudyItemModal");
    if (modal) modal.style.display = "none";
  },

  async autoTranslateModalItem() {
    const koreanText = document.getElementById("studyItemKorean").value.trim();
    if (!koreanText) return;

    const btn = document.getElementById("btnAutoTranslateItem");
    if (btn) btn.textContent = "⌛ Đang dịch...";

    const exampleText = document.getElementById("studyItemExampleKo").value.trim();

    try {
      // Translate word
      const wordTranslated = await this._translateFree(koreanText);
      if (wordTranslated && wordTranslated !== koreanText) {
        document.getElementById("studyItemVietnamese").value = wordTranslated;
      } else {
        // Fallback to /api/translate-words
        const res = await fetch("/api/translate-words", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ words: [koreanText] })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.success && Array.isArray(data.translations) && data.translations.length > 0) {
            document.getElementById("studyItemVietnamese").value = data.translations[0].vietnamese;
          }
        }
      }

      // Translate example
      if (exampleText) {
        const transEx = await this._translateFree(exampleText);
        if (transEx && transEx !== exampleText) {
          document.getElementById("studyItemExampleVi").value = transEx;
        }
      }
    } catch (err) {
      console.warn("Auto translation failed:", err);
    } finally {
      if (btn) btn.textContent = "🔄 Dịch tự động";
    }
  },

  async saveStudyItem() {
    const type = document.getElementById("studyItemType").value;
    const korean = document.getElementById("studyItemKorean").value.trim();
    const vietnamese = document.getElementById("studyItemVietnamese").value.trim();
    const example = document.getElementById("studyItemExampleKo").value.trim();
    const exampleMeaning = document.getElementById("studyItemExampleVi").value.trim();

    if (!korean || !vietnamese) {
      this._toast("⚠️ Hãy điền đầy đủ tiếng Hàn và nghĩa tiếng Việt.", "warning");
      return;
    }

    const token = localStorage.getItem("dinz_user_token");
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    let url = "";
    let bodyData = {};

    if (token) {
      if (type === "vocab") {
        url = "/api/user/vocabulary";
        bodyData = { korean, vietnamese, example, exampleMeaning, source: this._activeBookName || "Tự thêm" };
      } else {
        url = "/api/user/grammar";
        bodyData = { form: korean, pattern: korean, meaning: vietnamese, example, vietnamese: exampleMeaning, source: this._activeBookName || "Tự thêm" };
      }
    } else {
      url = "/api/sync";
      if (type === "vocab") {
        bodyData = { type: "Từ vựng", korean, vietnamese, example, exampleMeaning, source: this._activeBookName || "Tự thêm" };
      } else {
        bodyData = { type: "grammar", korean, form: korean, pattern: korean, vietnamese, meaning: vietnamese, example, exampleMeaning, source: this._activeBookName || "Tự thêm" };
      }
    }

    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(bodyData)
      });
      const data = await res.json();
      if (res.ok && (data.success || data.id)) {
        this._toast(`✅ Đã lưu ${type === "vocab" ? "từ vựng" : "ngữ pháp"} vào kho cá nhân!`, "success");
        this.closeStudyItemModal();

        if (type === "vocab") {
          const vocabTarget = window.vocabData || [];
          vocabTarget.unshift({ korean, vietnamese, example, exampleMeaning, source: this._activeBookName || "Tự thêm" });
          window.vocabData = vocabTarget;
          if (window.renderVocab) window.renderVocab(window.vocabData);
        } else {
          const grammarTarget = window.grammarData || [];
          grammarTarget.unshift({ form: korean, meaning: vietnamese, example, vietnamese: exampleMeaning, source: this._activeBookName || "Tự thêm" });
          window.grammarData = grammarTarget;
          if (window.renderGrammar) window.renderGrammar(window.grammarData);
        }
      } else {
        this._toast("❌ Lỗi lưu dữ liệu: " + (data.message || data.error || ""), "error");
      }
    } catch (err) {
      console.error(err);
      this._toast("❌ Không thể kết nối đến máy chủ.", "error");
    }
  },

  // Add translate button handler
  initTranslationButton() {
    const btn = document.getElementById('translateBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        const sel = window.getSelection().toString().trim();
        if (!sel) { this._toast('Vui lòng bôi đen đoạn văn bản để dịch.', 'info'); return; }
        this.translateSelectionAdvanced(sel);
      });
    }
  },

  async translateSelectionAdvanced(text) {
    const token = localStorage.getItem('dinz_user_token');
    if (token) {
      try {
        const res = await fetch('/api/secure-translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ text }),
        });
        if (!res.ok) throw new Error('Dịch thất bại');
        const data = await res.json();
        alert(`Bản dịch: ${data.translation}`);
      } catch (e) {
        this._toast('Lỗi dịch: ' + e.message, 'error');
      }
    } else {
      // Fallback client‑side: simple prompt (no actual translation)
      alert('Dịch nâng cao yêu cầu đăng nhập.');
    }
  },

  findSentenceWithWord(word) {
    // Search in current page first, then full text
    const pages = this._readerPages || [];
    const currentPageText = pages[this._readerCurrentPage] || '';
    const searchText = currentPageText || this._currentReaderText || '';
    if (!searchText) return '';
    const sentences = searchText.split(/[.?!。！？\n\r]/);
    for (let s of sentences) {
      s = s.trim();
      if (s.includes(word)) return s;
    }
    return '';
  }
};
     
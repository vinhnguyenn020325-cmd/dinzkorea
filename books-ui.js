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
    this._showProgress(true, `Đang nạp file: ${file.name}`);
    this._hidePreview();
    this._extractedData = { vocabulary: [], grammar: [], bookName: file.name };
    this._lastUploadFile = file;

    try {
      let vocabulary = [];
      let grammar = [];
      let clientParsed = false;

      const ext = file.name.split(".").pop().toLowerCase();
      if (["txt", "pdf", "docx", "epub", "hwp", "hwpx"].includes(ext)) {
        try {
          this._setProgress(
            15,
            `Đang phân tích nhanh client-side: ${file.name}`,
          );
          const text = await SmartBookParser.readFile(file);
          if (text && text.trim().length > 150) {
            const extracted = SmartBookParser.extract(text, file.name);
            vocabulary = extracted.vocabulary || [];
            grammar = extracted.grammar || [];
            if (vocabulary.length > 0 || grammar.length > 0) {
              clientParsed = true;
              console.log(
                `⚡ [CLIENT-SIDE PARSER] Đã phân tích thành công ${vocabulary.length} từ vựng, ${grammar.length} ngữ pháp từ ${file.name}`,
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
        this._setProgress(20, `Đang gửi file ${file.name} lên máy chủ...`);

        const formData = new FormData();
        formData.append("file", file);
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
    const { vocabulary, grammar, bookName } = this._extractedData;
    const token = localStorage.getItem("dinz_user_token");
    const file = this._lastUploadFile;

    if (!vocabulary.length && !grammar.length) {
      this._toast("Không có dữ liệu để lưu", "warning");
      return;
    }

    // Nếu đã login user-layer -> lưu theo user
    if (token) {
      if (!file) {
        this._toast(
          "❌ Thiếu file gốc để lưu per-user. Hãy nạp lại file.",
          "error",
        );
        return;
      }

      try {
        const fd = new FormData();
        fd.append("book", file);

        const userRes = await fetch("/api/user/books/upload", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: fd,
        });

        const userData = await userRes.json().catch(() => ({}));
        if (!userRes.ok || !userData.success) {
          throw new Error(userData.error || "Lưu per-user thất bại");
        }

        this._toast(`✅ Đã lưu sách theo user: ${bookName}`, "success");

        this.clearPreview();
        // Với flow này, lib đang render từ /api/books (global). Để không phá UI hiện tại,
        // tạm không đổi render sang per-user.
        // Từ bước sau có thể thêm renderLibraryUser() theo /api/user/books.
        this.renderLibrary();
        return;
      } catch (e) {
        this._toast(`❌ ${e.message || e}`, "error");
        return;
      }
    }

    // Không login: cho phép nạp/vẫn hiển thị preview (đã làm ở bước processFile),
    // nhưng khi bấm "Lưu" thì KHÔNG ghi server (để sách tự xóa đúng ý).
    this._toast(
      "🔐 Chưa đăng nhập: sách không được lưu. Dữ liệu tạm sẽ tự mất khi refresh.",
      "warning",
    );
    this.clearPreview();
    return;

    // Fallback global (không dùng nữa, giữ comment để dễ khôi phục)
    try {
      const res = await fetch("/api/books/save-to-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vocabulary, grammar, bookName }),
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
            <div class="book-card-date">📅 ${processedAt}</div>
            <div class="book-card-title">📖 ${safeName}</div>
            <div class="book-card-metrics">
              <span><strong>${book.vocabCount || 0}</strong> từ vựng</span>
              <span><strong>${book.grammarCount || 0}</strong> ngữ pháp</span>
            </div>
          </div>
          <div class="book-card-actions">
            <button class="btn-topik danger" data-name="${attrName}" onclick="BooksUI.deleteBook(this)">Xóa</button>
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

  studyBook(btn) {
    const name = btn.getAttribute("data-name");
    localStorage.setItem("dinz_active_book", name);
    this._toast(
      `📖 Đã kích hoạt tài liệu: ${name}. Đang hiện từ vựng/ngữ pháp để học ngay.`,
      "success",
    );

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
    // Dùng TopikUI nếu có, hoặc alert đơn giản
    if (window.TopikUI?.showToast) {
      TopikUI.showToast(message, type);
    } else {
      const icons = { info: "ℹ️", success: "✅", error: "❌", warning: "⚠️" };
      const div = document.createElement("div");
      div.className = `toast-notification ${type}`;
      div.innerHTML = `${icons[type]} ${message}`;
     
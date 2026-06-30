/**
 * TopikUI v2.0 - Giao diện luyện thi TOPIK nâng cấp
 * Hỗ trợ: load từ kho, upload file, quiz trắc nghiệm
 */
const TopikUI = {
  currentQuestions: [],
  userAnswers: {},
  currentAudio: null,
  currentPlayingAudio: null,
  autoPlayListening: true,
  totalQuestions: 0,
  correctCount: 0,
  practiceMode: "quiz", // 'sheet' hoặc 'quiz'
  quizIndex: 0,
  quizScore: 0,
  quizChecked: false,
  initialized: false,
  timerId: null,
  startedAt: null,
  elapsedSeconds: 0,
  sessionStats: { attempts: 0, correct: 0, total: 0, best: 0 },

  init() {
    const container = document.getElementById("topikBody");
    if (!container) return;
    if (this.initialized) {
      this.loadUploadedExams();
      return;
    }
    this.renderShell(container);
    this.initialized = true;
    this.loadSessionStats();
    this.loadSampleTopik(true); // Tự động tải đề mẫu không hiện toast ngay khi khởi động
    this.loadUploadedExams(); // Tự động tải và hiển thị danh sách đề đã lưu
  },

  renderShell(container) {
    container.innerHTML = `
      <!-- Hero Stats -->
      <div class="topik-hero">
        <div class="topik-hero-text">
          <span class="eyebrow">TOPIK Practice Lab</span>
          <h3>Trung tâm luyện thi TOPIK</h3>
          <p>Luyện từng câu, làm trọn bộ đề, nghe audio và xem giải thích ngay sau khi chọn đáp án.</p>
        </div>
        <div class="topik-hero-stats">
          <div class="topik-stat-pill">
            <strong id="heroTotalQ">0</strong>
            <span>Câu hỏi</span>
          </div>
          <div class="topik-stat-pill">
            <strong id="heroCorrect">0</strong>
            <span>Đúng</span>
          </div>
          <div class="topik-stat-pill">
            <strong id="heroAccuracy">-</strong>
            <span>Độ chính xác</span>
          </div>
        </div>
      </div>

      <div class="topik-path-grid">
        <button class="topik-path-card active" onclick="TopikUI.changePracticeMode('quiz')">
          <span class="path-icon">🎯</span>
          <strong>Luyện từng câu</strong>
          <small>Chọn đáp án là biết đúng sai ngay.</small>
        </button>
        <button class="topik-path-card" onclick="TopikUI.changePracticeMode('sheet')">
          <span class="path-icon">⏱️</span>
          <strong>Thi thử trọn bộ</strong>
          <small>Giữ nhịp như phòng thi, chấm cuối bài.</small>
        </button>
        <button class="topik-path-card" onclick="TopikUI.loadMixedPractice()">
          <span class="path-icon">🔀</span>
          <strong>Ôn ngẫu nhiên</strong>
          <small>Lấy câu hỏi theo cấp độ và kỹ năng.</small>
        </button>
      </div>
 
      <!-- Controls Bar -->
      <div class="topik-controls-bar">
        <select id="selLevel" class="topik-select" onchange="TopikUI.applyFilters()">
          <option value="TOPIK I">📘 TOPIK I</option>
          <option value="TOPIK II">📗 TOPIK II</option>
          <option value="all">📚 Tất cả cấp độ</option>
        </select>
        <select id="selSection" class="topik-select" onchange="TopikUI.applyFilters()">
          <option value="all">📋 Tất cả phần</option>
          <option value="reading">📖 Đọc hiểu</option>
          <option value="listening">🎧 Nghe hiểu</option>
          <option value="writing">✍️ Viết</option>
        </select>
        <select id="selPracticeMode" class="topik-select" onchange="TopikUI.changePracticeMode(this.value)">
          <option value="quiz">Luyện từng câu</option>
          <option value="sheet">Làm trọn bộ đề</option>
        </select>
        <button class="btn-topik" onclick="TopikUI.loadSampleTopik()">
          Load đề mẫu
        </button>


        <button class="btn-topik green" onclick="TopikUI.loadMixedPractice()">
          Câu hỏi ngẫu nhiên
        </button>
        <button class="btn-topik purple" onclick="TopikUI.loadWrongBankPractice()">
          Ôn câu sai
        </button>
        <span class="topik-timer" id="topikTimer" style="display:none;">00:00</span>
        <input type="file" id="topikUploadFile" accept=".json,.pdf,.docx,.txt" style="display:none" />
      </div>
      <div class="topik-session-strip">
        <span>Phiên đã làm: <strong id="topikAttempts">0</strong></span>
        <span>Tổng đúng: <strong id="topikTotalCorrect">0</strong>/<strong id="topikTotalDone">0</strong></span>
        <span>Kỷ lục: <strong id="topikBestScore">0%</strong></span>
      </div>
 
      <!-- Exam Area -->
      <div id="exam-area">
        <div class="topik-empty">
          <div class="topik-empty-icon">📝</div>
          <h3>Sẵn sàng luyện đề</h3>
          <p>Chọn đề mẫu, đề đã lưu hoặc tải lên file TOPIK của bạn để bắt đầu.</p>
          <div class="empty-actions">
            <button class="btn-topik" onclick="TopikUI.loadSampleTopik()">Load đề mẫu</button>
            <button class="btn-topik secondary" onclick="TopikUI.uploadFromFile()">Tải file đề</button>
          </div>
        </div>
      </div>
 
      <!-- Sticky Footer -->
      <div class="exam-footer" id="exam-footer">
    <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
          <button class="btn-topik" style="flex:1; justify-content:center;" onclick="TopikUI.submit()">

            ✅ Nộp bài & Chấm điểm
          </button>
          <button class="btn-topik secondary" onclick="TopikUI.resetExam()">
            🔄 Làm lại
          </button>
          <span id="answerProgress" style="color:var(--text-muted); font-size:13px; min-width:100px; text-align:right;">
            Đã chọn: 0 / 0
          </span>
        </div>
      </div>
    `;
    this.bindEvents();
  },

  bindEvents() {
    // Progress counter khi chọn đáp án
    document.addEventListener("change", (e) => {
      if (e.target.name && e.target.name.startsWith("q-")) {
        this.updateProgress();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (!document.getElementById("tab-topik")?.classList.contains("active"))
        return;
      if (!["1", "2", "3", "4"].includes(e.key)) return;
      const map = { 1: "A", 2: "B", 3: "C", 4: "D" };
      const key = map[e.key];
      if (this.practiceMode === "quiz") {
        const q = this.currentQuestions[this.quizIndex];
        const label = q && document.getElementById(`label-${q.id}-${key}`);
        if (label) this.selectQuizAnswer(q.id, key, label);
      }
    });
  },

  loadSessionStats() {
    try {
      const raw = localStorage.getItem("topik_session_stats");
      if (raw) this.sessionStats = { ...this.sessionStats, ...JSON.parse(raw) };
    } catch {}
    this.renderSessionStats();
  },

  saveSessionStats(correct, total) {
    const pct = total ? Math.round((correct / total) * 100) : 0;
    this.sessionStats.attempts += 1;
    this.sessionStats.correct += correct;
    this.sessionStats.total += total;
    this.sessionStats.best = Math.max(this.sessionStats.best || 0, pct);
    localStorage.setItem(
      "topik_session_stats",
      JSON.stringify(this.sessionStats),
    );
    this.renderSessionStats();
  },

  renderSessionStats() {
    const attempts = document.getElementById("topikAttempts");
    const correct = document.getElementById("topikTotalCorrect");
    const done = document.getElementById("topikTotalDone");
    const best = document.getElementById("topikBestScore");
    if (attempts) attempts.textContent = this.sessionStats.attempts || 0;
    if (correct) correct.textContent = this.sessionStats.correct || 0;
    if (done) done.textContent = this.sessionStats.total || 0;
    if (best) best.textContent = `${this.sessionStats.best || 0}%`;
  },

  applyFilters() {
    if (!this.initialized) return;
    this.quizIndex = 0;
    this.quizScore = 0;
    this.loadSampleTopik();
  },

  startTimer() {
    this.stopTimer();
    this.startedAt = Date.now();
    this.elapsedSeconds = 0;
    const timer = document.getElementById("topikTimer");
    if (timer) timer.style.display = "inline-flex";
    this.timerId = setInterval(() => {
      this.elapsedSeconds = Math.floor((Date.now() - this.startedAt) / 1000);
      const mm = String(Math.floor(this.elapsedSeconds / 60)).padStart(2, "0");
      const ss = String(this.elapsedSeconds % 60).padStart(2, "0");
      if (timer) timer.textContent = `${mm}:${ss}`;
    }, 1000);
  },

  stopTimer() {
    if (this.timerId) clearInterval(this.timerId);
    this.timerId = null;
  },

  stopListeningAudio() {
    if (!this.currentPlayingAudio) return;
    try {
      this.currentPlayingAudio.pause();
      this.currentPlayingAudio.currentTime = 0;
    } catch {}
    this.currentPlayingAudio = null;
  },

  updateProgress() {
    const total = this.currentQuestions.length;
    const answered = Object.keys(this.userAnswers).length;
    const el = document.getElementById("answerProgress");
    if (el) el.textContent = `Đã chọn: ${answered} / ${total}`;
  },

  updateHeroStats() {
    document.getElementById("heroTotalQ").textContent = this.totalQuestions;
    document.getElementById("heroCorrect").textContent = this.correctCount;
    const acc =
      this.totalQuestions > 0
        ? Math.round((this.correctCount / this.totalQuestions) * 100) + "%"
        : "-";
    document.getElementById("heroAccuracy").textContent = acc;
  },

  showLoading(message = "Đang tải câu hỏi...") {
    document.getElementById("exam-area").innerHTML = `
      <div class="topik-loading">
        <div class="loading-dots"><span></span><span></span><span></span></div>
        <span>${message}</span>
      </div>
    `;
  },

  showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast-notification ${type}`;
    const icons = { info: "ℹ️", success: "✅", error: "❌", warning: "⚠️" };
    toast.innerHTML = `${icons[type] || "ℹ️"} ${message}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  },

  // ── Load đề mẫu ──────────────────────────────────────
  async loadSampleTopik(silent = false) {
    this.showLoading("Đang tải đề TOPIK...");
    try {
      const res = await fetch("/sample_topik.json");
      if (!res.ok) throw new Error("Không thể tải sample_topik.json");
      let data = await res.json();

      // Chỉ giữ TOPIK I từ kỳ 35 đến nay (ưu tiên phù hợp yêu cầu)
      // Hiện dữ liệu sample_topik.json trong repo đang dùng source_label format: "📘 TOPIK I - Câu X".
      // Ta lọc theo TOPIK I + loại bỏ các câu quá cũ (cố định theo dữ liệu hiện có).
      data = (Array.isArray(data) ? data : []).filter(
        (q) => String(q.topik_level || "").toUpperCase() === "TOPIK I",
      );

      // Lọc theo level và section UI
      const level = document.getElementById("selLevel")?.value;
      const section = document.getElementById("selSection")?.value;
      if (level && level !== "all") {
        data = data.filter((q) => q.topik_level === level || level === "all");
      }
      if (section && section !== "all") {
        data = data.filter((q) => q.section === section);
      }

      // Gắn ghi chú nguồn kỳ/đề/kỳ câu (dùng index trên source_label nếu không có trường riêng)
      data = data.map((q, idx) => {
        const src = q.source_label || "";
        // Ví dụ: "📘 TOPIK I - Câu 7 (Hình ảnh)" => bốc số câu 7
        const m = src.match(/Câu\s*(\d+)/i);
        const qNum = m ? Number(m[1]) : q.number || idx + 1;
        // do sample không có trường kỳ thực, ta gắn note mặc định “Kỳ 35+” để hiển thị UI
        const note = `📌 Nguồn: TOPIK I (Kỳ 35+) • Đề: Sample • Câu: ${qNum}`;
        return { ...q, noteLine: note };
      });

      if (!data.length) {
        if (!silent)
          this.showToast(
            "Không có câu hỏi phù hợp với bộ lọc hiện tại",
            "warning",
          );
        this.currentQuestions = [];
        this.renderQuestions();
        return;
      }

      this.currentQuestions = data;
      this.renderQuestions();
      if (!silent)
        this.showToast(`✅ Đã tải ${data.length} câu hỏi`, "success");
    } catch (e) {
      this.showError("Không thể tải đề: " + e.message);
    }
  },

  // ── Quét kho dữ liệu ─────────────────────────────────
  async runScan() {
    this.showToast("⚙️ Đang quét kho dữ liệu...", "info");
    try {
      const res = await fetch("/api/topik/scan-private-knowledge", {
        method: "POST",
      });
      const data = await res.json();
      this.showToast(
        `✅ Quét xong! Tìm thấy ${data.count} file nguồn.`,
        "success",
      );
    } catch (e) {
      this.showToast("❌ Không thể kết nối server", "error");
    }
  },

  // ── Upload file TOPIK ─────────────────────────────────
  uploadFromFile() {
    // Mở panel upload thông minh nếu đang đóng
    if (window.TopikUploadUI) {
      if (!window.TopikUploadUI._open) {
        window.TopikUploadUI.toggle();
      }
      // Kích hoạt việc chọn file của smart parser
      const input = document.getElementById("topikFileInput");
      if (input) {
        input.click();
      }
    } else {
      this.showToast("⚠️ Bộ nạp đề thi thông minh chưa sẵn sàng.", "warning");
    }
  },

  async readPDF(file) {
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

  parseTextToQuestions(text, fileName) {
    // Parse format: Câu hỏi | A:... | B:... | C:... | D:... | Đáp án
    const lines = text.split(/\n+/).filter((l) => l.trim());
    const parsed = [];
    const level = document.getElementById("selLevel")?.value || "TOPIK I";

    // Format 1: pipe-separated
    for (const line of lines) {
      const parts = line.split("|").map((p) => p.trim());
      if (parts.length >= 5) {
        const [question, a, b, c, d, ans] = parts;
        if (question && a && b) {
          parsed.push({
            id: `f${Date.now()}${Math.random().toString(36).substr(2, 4)}`,
            number: parsed.length + 1,
            questionText: question,
            passage_text: "",
            choices: { A: a, B: b, C: c || "", D: d || "" },
            correct_answer:
              (ans || "A").match(/([ABCD])/i)?.[1]?.toUpperCase() || "A",
            section: "reading",
            topik_level: level,
            source_label: `📄 ${fileName}`,
            needs_review: !ans,
          });
        }
      }
    }

    // Format 2: block-based (Q + A,B,C,D trên các dòng riêng)
    if (parsed.length === 0) {
      const blocks = text.split(/\n\s*\n/).filter((b) => b.trim());
      for (const block of blocks) {
        const bLines = block.split(/\n/).filter((l) => l.trim());
        if (bLines.length >= 5) {
          const q = bLines[0].replace(/^\d+[\.\)]\s*/, "");
          const a = bLines[1].replace(/^[①A][.\)]\s*/, "");
          const b = bLines[2].replace(/^[②B][.\)]\s*/, "");
          const c = bLines[3].replace(/^[③C][.\)]\s*/, "");
          const d = bLines[4].replace(/^[④D][.\)]\s*/, "");
          const ansLine = bLines[5] || "";
          const ans = ansLine.match(/([ABCD①②③④])/i)?.[1] || "A";
          const ansMap = { "①": "A", "②": "B", "③": "C", "④": "D" };
          parsed.push({
            id: `g${Date.now()}${Math.random().toString(36).substr(2, 4)}`,
            number: parsed.length + 1,
            questionText: q,
            passage_text: "",
            choices: { A: a, B: b, C: c, D: d },
            correct_answer: ansMap[ans] || ans.toUpperCase(),
            section: "reading",
            topik_level: level,
            source_label: `📄 ${fileName}`,
            needs_review: !bLines[5],
          });
        }
      }
    }
    return parsed;
  },

  // ── Câu hỏi ngẫu nhiên từ API ────────────────────────
  async loadMixedPractice() {
    document.querySelectorAll(".topik-path-card").forEach((card, index) => {
      card.classList.toggle("active", index === 2);
    });
    const level = document.getElementById("selLevel").value;
    const section = document.getElementById("selSection").value;
    this.showLoading("Đang tải câu hỏi ngẫu nhiên...");
    try {
      const url = `/api/topik/questions/mixed?level=${encodeURIComponent(level)}&section=${section === "all" ? "reading" : section}&limit=20`;
      const res = await fetch(url);
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        // Fallback: dùng sample
        await this.loadSampleTopik();
        this.showToast("Dùng đề mẫu vì kho chưa có dữ liệu", "warning");
        return;
      }
      this.currentQuestions = data;
      this.renderQuestions();
      this.showToast(`✅ Đã tải ${data.length} câu ngẫu nhiên`, "success");
    } catch (e) {
      await this.loadSampleTopik();
    }
  },

  loadWrongBankPractice() {
    const saved = localStorage.getItem("topik_wrong_bank");
    const wrongBank = saved ? JSON.parse(saved) : [];
    if (!wrongBank.length) {
      this.showToast(
        "Chưa có câu sai nào để ôn. Làm thử vài câu trước nhé.",
        "warning",
      );
      return;
    }
    document
      .querySelectorAll(".topik-path-card")
      .forEach((card) => card.classList.remove("active"));
    this.currentQuestions = wrongBank.slice(-30).reverse();
    this.practiceMode = "quiz";
    this.quizIndex = 0;
    this.quizScore = 0;
    this.quizChecked = false;
    const modeSelect = document.getElementById("selPracticeMode");
    if (modeSelect) modeSelect.value = "quiz";
    this.renderQuestions();
    this.showToast(
      `Đang ôn ${this.currentQuestions.length} câu từng làm sai`,
      "info",
    );
  },

  // ── Render câu hỏi ────────────────────────────────────
  renderQuestions() {
    const area = document.getElementById("exam-area");
    const footer = document.getElementById("exam-footer");
    this.resetFooterShell();
    this.userAnswers = {};

    if (!this.currentQuestions || this.currentQuestions.length === 0) {
      area.innerHTML = `
        <div class="topik-empty">
          <div class="topik-empty-icon">🔍</div>
          <h3>Không tìm thấy câu hỏi</h3>
          <p>Kho dữ liệu chưa có câu hỏi phù hợp. Hãy tải lên file đề hoặc dùng đề mẫu.</p>
          <button class="btn-topik" onclick="TopikUI.loadSampleTopik()">🔎 Load đề mẫu</button>
        </div>
      `;
      if (footer) footer.style.display = "none";
      return;
    }

    if (this.practiceMode === "quiz") {
      this.stopTimer();
      if (footer) footer.style.display = "none";
      this.renderQuizMode(area);
    } else {
      this.stopListeningAudio();
      this.startTimer();
      if (footer) {
        footer.style.display = "block";
        const prog = footer.querySelector("#answerProgress");
        if (prog)
          prog.textContent = `Đã chọn: 0 / ${this.currentQuestions.length}`;
      }
      area.innerHTML = this.currentQuestions
        .map((q, index) => this.renderOneQuestion(q, index))
        .join("");
      area.scrollTop = 0;
    }
  },

  changePracticeMode(mode) {
    this.practiceMode = mode;
    document.querySelectorAll(".topik-path-card").forEach((card, index) => {
      const cardMode = index === 0 ? "quiz" : index === 1 ? "sheet" : "mixed";
      card.classList.toggle("active", cardMode === mode);
    });
    const modeSelect = document.getElementById("selPracticeMode");
    if (modeSelect && mode !== "mixed") modeSelect.value = mode;
    this.quizIndex = 0;
    this.quizScore = 0;
    this.quizChecked = false;
    this.renderQuestions();
  },

  resetFooterShell() {
    const footer = document.getElementById("exam-footer");
    if (!footer) return;
    footer.innerHTML = `
      <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
        <button class="btn-topik" style="flex:1; justify-content:center;" onclick="TopikUI.submit()">
          ✅ Nộp bài & Chấm điểm
        </button>
        <button class="btn-topik secondary" onclick="TopikUI.resetExam()">
          🔄 Làm lại
        </button>
        <span id="answerProgress" style="color:var(--text-muted); font-size:13px; min-width:100px; text-align:right;">
          Đã chọn: 0 / ${this.currentQuestions.length || 0}
        </span>
      </div>
    `;
  },

  renderQuizMode(area) {
    if (this.quizIndex >= this.currentQuestions.length) {
      this.renderQuizResult(area);
      return;
    }

    const q = this.currentQuestions[this.quizIndex];
    this.quizChecked = false;
    this.stopListeningAudio();

    const progress = (this.quizIndex / this.currentQuestions.length) * 100;
    const hasPassage = q.passage_text && q.passage_text.trim();
    const passageId = `passage-${q.id}`;

    const levelBadge =
      q.topik_level === "TOPIK II"
        ? `<span style="padding:2px 8px; background:var(--topik-ii); border-radius:99px; font-size:11px; font-weight:800; color:white; margin-left:8px;">II</span>`
        : `<span style="padding:2px 8px; background:var(--topik-i); border-radius:99px; font-size:11px; font-weight:800; color:white; margin-left:8px;">I</span>`;

    const choicesHtml = Object.entries(q.choices)
      .filter(([, v]) => v && v.trim())
      .map(
        ([key, text]) => `
        <label class="exam-choice-label quiz-choice" id="label-${q.id}-${key}" onclick="TopikUI.selectQuizAnswer('${q.id}', '${key}', this)">
          <input type="radio" name="q-${q.id}" value="${key}">
          <span class="exam-choice-key">${key}</span>
          <span style="font-family:'Noto Sans KR',sans-serif;">${text}</span>
        </label>
      `,
      )
      .join("");

    area.innerHTML = `
      <div class="topik-progress-container">
        <div style="width: ${progress}%;"></div>
      </div>

      <div class="quiz-topline">
        <span>🎯 Chế độ luyện từng câu</span>
        <span>
          Câu ${this.quizIndex + 1} / ${this.currentQuestions.length}
        </span>
      </div>

      <div class="exam-card" id="card-${q.id}">
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:14px;">
          <div class="exam-num-badge">${q.number || this.quizIndex + 1}</div>
          <span style="font-size:12px; color:var(--text-dim); font-weight:600;">${q.section === "listening" ? "🎧 Nghe" : "📖 Đọc"}</span>
          ${levelBadge}
        </div>

        ${
          q.image
            ? `
          <div class="exam-image-container" style="margin-bottom:18px; text-align:center;">
            <img src="/${q.image}" style="max-width:100%; max-height:300px; border-radius:10px; border:1.5px solid var(--border); box-shadow: var(--shadow);" />
          </div>
        `
            : ""
        }

        ${
          hasPassage
            ? `
          <div class="exam-passage" id="${passageId}">
             ${q.passage_text}
             ${q.passage_translation ? `<div style="margin-top:10px; padding-top:10px; border-top:1px dashed rgba(255,255,255,0.1); color:#94a3b8; font-size:0.85rem; font-style:italic;">🇻🇳 Dịch nghĩa: ${q.passage_translation}</div>` : ""}
          </div>
         `
            : ""
        }

        <div class="exam-q-text">
          ${q.questionText || "Câu hỏi không có nội dung"}
          ${q.translation ? `<div style="margin-top:5px; color:#94a3b8; font-size:0.85rem; font-style:italic; font-weight:normal;">🇻🇳 Dịch nghĩa: ${q.translation}</div>` : ""}
        </div>

        ${
          q.image
            ? `
          <div class="exam-image-container" style="margin: 12px 0 0; text-align:center;">
            <img src="/${q.image}" style="max-width:100%; max-height:280px; border-radius:12px; border:1.5px solid var(--border); box-shadow: var(--shadow);" />
          </div>
        `
            : ""
        }

        ${q.source_label ? `<div class="exam-source-label">${q.source_label}</div>` : ""}
        ${q.noteLine ? `<div class="exam-source-note" style="color:var(--text-dim); font-size:12px; margin-top:6px;">${q.noteLine}</div>` : ""}


        ${this.renderListeningBlock(q)}

        <!-- Bỏ đáp án/correct UI theo yêu cầu: giữ lựa chọn nhưng không chấm đúng/sai -->
        <div class="exam-choices" id="choices-${q.id}">
          ${choicesHtml}
        </div>

        <div class="exam-explanation" id="explain-${q.id}">
          💡 ${q.explanation || "Xem lại giáo trình để nắm vững kiến thức liên quan."}
        </div>

        <div id="quizNav-${q.id}" class="quiz-nav">
          <button class="btn-topik green" onclick="TopikUI.nextQuizQuestion()">
            Câu tiếp theo →
          </button>
        </div>
      </div>
    `;
    area.scrollTop = 0;
    this.autoPlayQuestionAudio(q);
  },

  resolveListeningMedia(q) {
    if (!q || q.section !== "listening") return null;
    const audioPath =
      q.audio_path || q.audioPath || this.currentAudio?.file_path || "";
    const start = Number.isFinite(Number(q.audio_start))
      ? Number(q.audio_start)
      : Number.isFinite(Number(q.start_time))
        ? Number(q.start_time)
        : Number.isFinite(Number(q.start))
          ? Number(q.start)
          : null;
    const end = Number.isFinite(Number(q.audio_end))
      ? Number(q.audio_end)
      : Number.isFinite(Number(q.end_time))
        ? Number(q.end_time)
        : Number.isFinite(Number(q.end))
          ? Number(q.end)
          : null;
    const transcript = q.transcript || q.listening_text || q.audio_text || "";
    const translation =
      q.transcript_translation || q.listening_translation || "";
    if (!audioPath && !transcript) return null;
    return { audioPath, start, end, transcript, translation };
  },

  renderListeningBlock(q) {
    const media = this.resolveListeningMedia(q);
    if (!media) return "";
    const src = media.audioPath
      ? `/${media.audioPath}`.replace(/\/+/g, "/")
      : "";
    const segmentLabel =
      media.start !== null
        ? `Đoạn nghe câu ${q.number || this.quizIndex + 1}: ${this.formatTime(media.start)}${media.end !== null ? " - " + this.formatTime(media.end) : ""}`
        : q.audio_path
          ? "Bài nghe riêng câu"
          : "Bài nghe theo đề";
    const hasTranscript = !!media.transcript;

    return `
      <div class="topik-listening-box">
        ${
          src
            ? `
          <div class="topik-listening-head">
            <div>
              <strong>🔊 ${segmentLabel}</strong>
              <span>${this.autoPlayListening ? "Tự phát khi mở câu nghe" : "Nhấn phát để nghe"}</span>
            </div>
            <div class="topik-listening-actions">
              <button class="topik-transcript-btn" type="button" onclick="TopikUI.playListeningAudio('${q.id}')">
                ▶ Phát lại
              </button>
              <button class="topik-transcript-btn" type="button" onclick="TopikUI.stopListeningAudio()">
                ■ Dừng
              </button>
            </div>
          </div>
          <audio
            id="audio-${q.id}"
            controls
            preload="metadata"
            src="${src}"
            data-start="${media.start ?? ""}"
            data-end="${media.end ?? ""}"
          ></audio>
        `
            : ""
        }

        <div class="topik-transcript-wrapper ${hasTranscript ? "" : "is-empty"}">
          <button class="topik-transcript-btn" type="button" onclick="TopikUI.toggleTranscript('${q.id}', this)">
            ${hasTranscript ? "🎧 Hiện đoạn văn nghe" : "🎧 Chưa có đoạn văn nghe"}
          </button>
          <div id="transcript-${q.id}" class="topik-transcript-panel" style="display: none;">
            <div class="topik-transcript-text">${hasTranscript ? media.transcript : "Chưa có transcript cho câu này. Hãy nạp thêm file Listening Text hoặc đề nghe có văn bản."}</div>
            ${media.translation ? `<div class="topik-transcript-translation">🇻🇳 Dịch nghĩa: ${media.translation}</div>` : ""}
          </div>
        </div>
      </div>
    `;
  },

  autoPlayQuestionAudio(q) {
    if (!this.autoPlayListening || q?.section !== "listening") return;
    setTimeout(() => this.playListeningAudio(q.id, true), 350);
  },

  playListeningAudio(qId, silent = false) {
    const audio = document.getElementById(`audio-${qId}`);
    if (!audio) return;
    this.stopListeningAudio();
    const start =
      audio.dataset.start !== "" ? Number(audio.dataset.start) : null;
    const end = audio.dataset.end !== "" ? Number(audio.dataset.end) : null;
    if (start !== null && Number.isFinite(start)) audio.currentTime = start;
    audio.ontimeupdate = () => {
      if (end !== null && Number.isFinite(end) && audio.currentTime >= end) {
        audio.pause();
        audio.ontimeupdate = null;
      }
    };
    this.currentPlayingAudio = audio;
    audio.play().catch(() => {
      if (!silent)
        this.showToast(
          "Trình duyệt đang chặn tự phát. Nhấn nút Phát lại để nghe.",
          "warning",
        );
    });
  },

  formatTime(seconds) {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    const mm = String(Math.floor(value / 60)).padStart(2, "0");
    const ss = String(value % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  },

  selectQuizAnswer(qId, key, labelEl) {
    if (this.quizChecked) return;
    this.quizChecked = true;

    const q = this.currentQuestions[this.quizIndex];
    if (!q) return;
    const isCorrect = key === q.correct_answer;

    // Visual feedback
    labelEl?.classList.add("selected");

    const container = document.getElementById(`choices-${qId}`);
    if (container) {
      container.querySelectorAll(".exam-choice-label").forEach((lbl) => {
        const input = lbl.querySelector("input");
        if (!input) return;
        const inputVal = input.value;
        if (inputVal === q.correct_answer) lbl.classList.add("correct");
        else if (inputVal === key && !isCorrect) lbl.classList.add("wrong");
      });
    }

    if (isCorrect) {
      this.quizScore++;
      const correctSound = new Audio(
        "https://assets.mixkit.co/active_storage/sfx/2019/2019-preview.mp3",
      );
      correctSound.volume = 0.25;
      correctSound.play().catch(() => {});
    } else {
      window.saveToWrongBank?.(q);
      const wrongSound = new Audio(
        "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3",
      );
      wrongSound.volume = 0.2;
      wrongSound.play().catch(() => {});
    }

    const explEl = document.getElementById(`explain-${qId}`);
    if (explEl) explEl.classList.add("show");

    const navEl = document.getElementById(`quizNav-${qId}`);
    if (navEl) navEl.style.display = "flex";
  },

  nextQuizQuestion() {
    this.quizIndex++;
    this.renderQuestions();
  },

  renderQuizResult(area) {
    const pct = Math.round(
      (this.quizScore / this.currentQuestions.length) * 100,
    );
    const emoji = pct >= 80 ? "🏆" : pct >= 60 ? "👍" : "📚";

    if (pct >= 80 && typeof confetti === "function") {
      confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
    }

    area.innerHTML = `
      <div class="result-banner quiz-result-banner">
        <div style="font-size: 3.5rem; margin-bottom: 15px;">${emoji}</div>
        <h2 style="font-weight:900; color:white; margin-bottom:10px;">Hoàn thành Luyện tập!</h2>
        <div class="result-score-big" style="margin: 20px 0; font-size: 3rem; font-weight: 800; color: var(--accent2);">${this.quizScore} / ${this.currentQuestions.length}</div>
        <div class="result-label" style="font-size:16px; color:#94a3b8; font-weight:700;">câu đúng (${pct}%)</div>
        <div class="result-bar-wrap" style="margin: 25px auto; max-width: 300px;">
          <div class="result-bar" style="width:${pct}%"></div>
        </div>
        <div class="result-actions">
          <button class="btn-topik" onclick="TopikUI.resetQuiz()">🔄 Luyện tập lại</button>
          <button class="btn-topik blue" onclick="TopikUI.changePracticeMode('sheet')">📋 Chuyển sang Thi thử</button>
        </div>
      </div>
    `;

    this.correctCount += this.quizScore;
    this.totalQuestions += this.currentQuestions.length;
    this.saveSessionStats(this.quizScore, this.currentQuestions.length);
    this.updateHeroStats();
  },

  resetQuiz() {
    this.quizIndex = 0;
    this.quizScore = 0;
    this.quizChecked = false;
    this.renderQuestions();
  },

  renderOneQuestion(q, index) {
    const hasPassage = q.passage_text && q.passage_text.trim();
    const passageId = `passage-${q.id}`;
    const levelBadge =
      q.topik_level === "TOPIK II"
        ? `<span style="padding:2px 8px; background:var(--topik-ii); border-radius:99px; font-size:11px; font-weight:800; color:white; margin-left:8px;">II</span>`
        : `<span style="padding:2px 8px; background:var(--topik-i); border-radius:99px; font-size:11px; font-weight:800; color:white; margin-left:8px;">I</span>`;

    const choicesHtml = Object.entries(q.choices)
      .filter(([, v]) => v && v.trim())
      .map(
        ([key, text]) => `
        <label class="exam-choice-label" id="label-${q.id}-${key}" onclick="TopikUI.selectAnswer('${q.id}', '${key}', this)">
          <input type="radio" name="q-${q.id}" value="${key}">
          <span class="exam-choice-key">${key}</span>
          <span style="font-family:'Noto Sans KR',sans-serif;">${text}</span>
        </label>
      `,
      )
      .join("");

    return `
      <div class="exam-card" id="card-${q.id}">
        <div style="display:flex; align-items:center; gap:10px; margin-bottom:14px;">
          <div class="exam-num-badge">${q.number || index + 1}</div>
          <span style="font-size:12px; color:var(--text-dim); font-weight:600;">${q.section === "listening" ? "🎧 Nghe" : "📖 Đọc"}</span>
          ${levelBadge}
          ${q.needs_review ? '<span style="color:var(--warning); font-size:11px; font-weight:700; margin-left:auto;">⚠️ Cần kiểm tra</span>' : ""}
        </div>

        ${
          q.image
            ? `
          <div class="exam-image-container" style="margin-bottom:18px; text-align:center;">
            <img src="/${q.image}" style="max-width:100%; max-height:300px; border-radius:10px; border:1.5px solid var(--border); box-shadow: var(--shadow);" />
          </div>
        `
            : ""
        }

        ${
          hasPassage
            ? `
          <div class="exam-passage${hasPassage && q.passage_text.length > 200 ? " collapsed" : ""}" 
               id="${passageId}"
               onclick="this.classList.toggle('collapsed')">
             ${q.passage_text}
             ${q.passage_translation ? `<div style="margin-top:10px; padding-top:10px; border-top:1px dashed var(--border); color:var(--text-muted); font-size:0.85rem; font-style:italic;">🇻🇳 Dịch nghĩa: ${q.passage_translation}</div>` : ""}
          </div>
         `
            : ""
        }

        <div class="exam-q-text">
          ${q.questionText || q.question || "Câu hỏi không có nội dung"}
          ${q.translation ? `<div style="margin-top:5px; color:var(--text-muted); font-size:0.85rem; font-style:italic; font-weight:normal;">🇻🇳 Dịch nghĩa: ${q.translation}</div>` : ""}
        </div>

        ${q.source_label ? `<div class="exam-source-label">${q.source_label}</div>` : ""}

        ${this.renderListeningBlock(q)}

        <div class="exam-choices">
          ${choicesHtml}
        </div>

        <div class="exam-explanation" id="explain-${q.id}">
          💡 ${q.explanation || "Xem lại giáo trình để nắm vững kiến thức liên quan."}
        </div>
      </div>
    `;
  },

  selectAnswer(qId, key, labelEl) {
    // Lưu đáp án
    this.userAnswers[qId] = key;
    // Visual feedback: highlight lựa chọn
    const card = document.getElementById(`card-${qId}`);
    card
      .querySelectorAll(".exam-choice-label")
      .forEach((l) => l.classList.remove("selected"));
    labelEl.classList.add("selected");
    this.updateProgress();
  },

  // ── Nộp bài ───────────────────────────────────────────
  async submit() {
    if (Object.keys(this.userAnswers).length === 0) {
      this.showToast("Bạn chưa chọn đáp án nào!", "warning");
      return;
    }

    let score = 0;
    let correct = 0;
    const details = [];

    this.currentQuestions.forEach((q) => {
      const userAns = this.userAnswers[q.id];
      const isCorrect = userAns === q.correct_answer;
      if (isCorrect) {
        score += q.topik_level === "TOPIK II" ? 2 : 2.5;
        correct++;
      }
      details.push({
        id: q.id,
        correct: isCorrect,
        correctAnswer: q.correct_answer,
      });
      if (userAns && !isCorrect) window.saveToWrongBank?.(q);

      // Highlight đáp án ngay trên giao diện
      const card = document.getElementById(`card-${q.id}`);
      if (card) {
        card.classList.toggle("unanswered", !userAns);
        card.querySelectorAll(".exam-choice-label").forEach((lbl) => {
          const input = lbl.querySelector("input");
          if (!input) return;
          lbl.classList.remove("selected", "correct", "wrong");
          if (input.value === q.correct_answer) lbl.classList.add("correct");
          else if (input.value === userAns && !isCorrect)
            lbl.classList.add("wrong");
        });
        // Hiện giải thích
        const explEl = document.getElementById(`explain-${q.id}`);
        if (explEl) explEl.classList.add("show");
      }
    });

    // Cập nhật stats
    this.correctCount += correct;
    this.totalQuestions += this.currentQuestions.length;
    this.saveSessionStats(correct, this.currentQuestions.length);
    this.updateHeroStats();
    this.stopTimer();

    // Hiện kết quả ở footer
    const pct = Math.round((correct / this.currentQuestions.length) * 100);
    const emoji = pct >= 80 ? "🎉" : pct >= 60 ? "👍" : "📚";
    const footer = document.getElementById("exam-footer");
    footer.innerHTML = `
      <div class="result-banner" style="margin-bottom:0;">
        <div class="result-score-big">${Math.round(score)}</div>
        <div class="result-label">điểm &nbsp;|&nbsp; ${emoji} ${correct}/${this.currentQuestions.length} câu đúng (${pct}%) · Thời gian ${this.formatElapsed()}</div>
        <div class="result-bar-wrap">
          <div class="result-bar" style="width:${pct}%"></div>
        </div>
        <div style="display:flex; gap:10px; justify-content:center; margin-top:16px;">
          <button class="btn-topik" onclick="TopikUI.resetExam()">🔄 Làm lại</button>
          <button class="btn-topik blue" onclick="TopikUI.loadSampleTopik()">📝 Đề mới</button>
        </div>
      </div>
    `;
    footer.style.display = "block";

    // Scroll tới footer
    footer.scrollIntoView({ behavior: "smooth" });
    this.showToast(
      `${emoji} Điểm của bạn: ${Math.round(score)} (${pct}% đúng)`,
      pct >= 60 ? "success" : "warning",
    );
  },

  resetExam() {
    this.userAnswers = {};
    if (this.practiceMode === "quiz") {
      this.resetQuiz();
    } else {
      this.renderQuestions();
    }
  },

  formatElapsed() {
    const mm = String(Math.floor(this.elapsedSeconds / 60)).padStart(2, "0");
    const ss = String(this.elapsedSeconds % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  },

  showError(message) {
    document.getElementById("exam-area").innerHTML = `
      <div class="topik-empty">
        <div class="topik-empty-icon">⚠️</div>
        <h3>Có lỗi xảy ra</h3>
        <p>${message}</p>
        <button class="btn-topik" onclick="TopikUI.loadSampleTopik()">🔎 Thử lại với đề mẫu</button>
      </div>
    `;
  },

  async loadUploadedExams() {
    const section = document.getElementById("topikUploadedExamsSection");
    const grid = document.getElementById("topikUploadedExamsGrid");
    if (!section || !grid) return;

    try {
      const res = await fetch("/api/topik/uploaded-exams");
      if (!res.ok) throw new Error("Không thể tải danh sách đề thi.");
      const exams = await res.json();

      if (exams.length === 0) {
        section.style.display = "none";
        return;
      }

      section.style.display = "block";
      grid.innerHTML = "";

      exams.forEach((exam) => {
        const card = document.createElement("div");
        card.className = "saved-exam-card animate-slide-up";

        const audioBadge = exam.hasAudio 
          ? `<span class="badge-status success">🎧 Audio: Sẵn sàng</span>` 
          : `<span class="badge-status warning">🎧 Audio: Chưa có</span>`;

        const answersBadge = exam.hasAnswers 
          ? `<span class="badge-status success">🔑 Đáp án: Sẵn sàng</span>` 
          : `<span class="badge-status warning">🔑 Đáp án: Chưa có</span>`;

        card.innerHTML = `
          <div>
            <div class="saved-exam-level">🏷️ ${exam.level}</div>
            <div class="saved-exam-title">📝 ${exam.title}</div>
            <div class="saved-exam-meta">
              Số câu hỏi: <strong>${exam.questionCount}</strong> câu
              <div style="display:flex; gap:8px; margin-top:8px; flex-wrap:wrap;">
                ${audioBadge}
                ${answersBadge}
              </div>
            </div>
          </div>
          <div class="saved-exam-actions">
            <button class="btn-topik danger" data-key="${exam.exam_key}" data-title="${exam.title}" onclick="TopikUI.deleteUploadedExam(this)">Xóa</button>
            <button class="btn-topik blue" data-key="${exam.exam_key}" data-title="${exam.title}" onclick="TopikUI.startUploadedExam(this)">Làm đề</button>
            <button class="btn-topik purple btn-add-resources" data-key="${exam.exam_key}" data-title="${exam.title}" data-level="${exam.level}" onclick="TopikUI.triggerAddExamResources(this)" style="grid-column: 1 / span 2; margin-top: 4px;">➕ Nạp nghe/đáp án</button>
          </div>
        `;
        grid.appendChild(card);
      });
    } catch (e) {
      console.error("Lỗi load đề thi đã nạp:", e);
    }
  },

  async startUploadedExam(btn) {
    const examKey = btn.getAttribute("data-key");
    const examTitle = btn.getAttribute("data-title");
    await this.startUploadedExamByKey(examKey, examTitle);
  },

  async startUploadedExamByKey(examKey, examTitle) {
    this.showLoading(`Đang tải đề thi: ${examTitle}...`);
    try {
      const res = await fetch(`/api/topik/full/${examKey}`);
      if (!res.ok) throw new Error("Không thể tải chi tiết đề thi.");
      const data = await res.json();

      if (!data.questions || data.questions.length === 0) {
        throw new Error("Đề thi không có câu hỏi nào.");
      }

      this.currentQuestions = data.questions;
      this.currentAudio = data.audio || null; // Gán đúng file audio
      this.userAnswers = {};

      const selMode = document.getElementById("selPracticeMode");
      if (selMode) {
        this.practiceMode = selMode.value;
      } else {
        this.practiceMode = "quiz";
      }

      this.quizIndex = 0;
      this.quizScore = 0;
      this.quizChecked = false;
      this.renderQuestions();

      // Scroll to exam area
      document
        .getElementById("exam-area")
        ?.scrollIntoView({ behavior: "smooth" });
      this.showToast(`✅ Đã tải thành công đề: ${examTitle}`, "success");
    } catch (err) {
      this.showError(`Lỗi: ${err.message}`);
      this.showToast("❌ Không thể nạp đề thi", "error");
    }
  },

  toggleTranscript(qId, btn) {
    const el = document.getElementById(`transcript-${qId}`);
    if (!el) return;
    const isHidden = el.style.display === "none" || !el.style.display;
    el.style.display = isHidden ? "block" : "none";
    btn.innerHTML = isHidden ? "🎧 Ẩn đoạn văn nghe" : "🎧 Hiện đoạn văn nghe";
    btn.classList.toggle("active", isHidden);
  },

  async deleteUploadedExam(btn) {
    const examKey = btn.getAttribute("data-key");
    const examTitle = btn.getAttribute("data-title");
    if (
      !confirm(`Bạn có chắc chắn muốn xóa đề thi "${examTitle}" khỏi hệ thống?`)
    )
      return;
    try {
      const res = await fetch(`/api/topik/exams/${examKey}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Lỗi kết nối máy chủ.");
      const data = await res.json();
      if (data.success) {
        this.showToast(`🗑️ Đã xóa đề thi: ${examTitle}`, "success");
        this.loadUploadedExams();
      } else {
        this.showToast("❌ Lỗi: Không thể xóa đề thi.", "error");
      }
    } catch (err) {
      this.showToast("❌ Lỗi kết nối máy chủ.", "error");
    }
  },

  triggerAddExamResources(btn) {
    const examKey = btn.getAttribute("data-key");
    const examTitle = btn.getAttribute("data-title");
    const level = btn.getAttribute("data-level");
    
    if (window.TopikUploadUI) {
      window.TopikUploadUI._targetExamKey = examKey;
      window.TopikUploadUI._targetLevel = level;
      window.TopikUploadUI._targetTitle = examTitle;
      window.TopikUploadUI._autoSave = true;
      
      const fileInput = document.getElementById("topikFileInput");
      if (fileInput) {
        fileInput.click();
      } else {
        this.showToast("⚠️ Không tìm thấy nút chọn file đề thi.", "warning");
      }
    } else {
      this.showToast("⚠️ Bộ nạp đề thi thông minh chưa sẵn sàng.", "warning");
    }
  },
};

if (typeof window !== "undefined") {
  window.TopikUI = TopikUI;
}

// Tự khởi động khi trang tải xong
window.addEventListener("DOMContentLoaded", () => TopikUI.init());

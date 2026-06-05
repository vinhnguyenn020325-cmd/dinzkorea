// DinZ Korean - Final Version for Deployment
document.addEventListener("DOMContentLoaded", () => {
  // Khởi tạo âm thanh hiệu ứng
  const clickSound = new Audio(
    "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3",
  );
  clickSound.volume = 0.2;

  let isFocusMode = false;

  const { $, $$, state } = window.DinZ;

  // Tối ưu hóa CSS cho thiết bị cũ bằng cách Inject CSS một lần duy nhất
  const style = document.createElement("style");
  style.textContent = `
    :root {
      --bg: #05070a;
      --bg-alt: #0d1117;
      --text: #f8fafc;
      --text-muted: #8b949e;
      --border: rgba(255, 255, 255, 0.06);
      --accent: #059669;
      --accent-rgb: 16, 185, 129;
      --accent-secondary: #8b5cf6;
      --topik-i: #059669;
      --topik-ii: #f43f5e;
      --card-bg: #0d1117;
      --shadow: 0 20px 50px rgba(0, 0, 0, 0.6);
    }

    body.light-mode {
      --bg: #fdfdfd;
      --bg-alt: #f1f5f9;
      --text: #1e293b;
      --text-muted: #94a3b8;
      --border: rgba(30, 41, 59, 0.08);
      --accent: #059669;
      --accent-rgb: 5, 150, 105;
      --accent-secondary: #7c3aed;
      --topik-i: #059669;
      --topik-ii: #e11d48;
      --card-bg: #ffffff;
      --shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
    }

    /* Hiệu ứng chuyển đổi mượt mà */
    body { 
      background-color: var(--bg); 
      color: var(--text); 
      transition: background-color 0.4s cubic-bezier(0.4, 0, 0.2, 1), color 0.4s ease; 
    }

    .theme-transition * {
      transition: background-color 0.4s ease, color 0.4s ease, border-color 0.4s ease, box-shadow 0.4s ease !important;
    }

    /* Tối ưu hóa UI TOPIK - Limited & Luxury Edition */
    .topik-hero {
      background: linear-gradient(165deg, var(--bg-alt), #000);
      border: 1px solid var(--border);
      border-radius: 32px;
      padding: 40px;
      margin-bottom: 25px;
      box-shadow: inset 0 0 40px rgba(16, 185, 129, 0.03);
      position: relative;
    }
    .topik-stat-pill {
      background: var(--bg);
      border: 1px solid var(--border);
      color: var(--text);
    }
    .topik-path-card {
      background: var(--card-bg);
      border: 1px solid rgba(255, 255, 255, 0.03);
      box-shadow: var(--shadow);
      color: var(--text);
      transition: all 0.3s ease;
      border-radius: 28px;
    }
    .topik-path-card:hover {
      border-color: rgba(16, 185, 129, 0.3);
      transform: translateY(-5px);
    }
    .topik-path-card.active {
      background: var(--accent);
      color: white;
      border-color: var(--accent);
    }
    .exam-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      box-shadow: var(--shadow);
    }

    .typing-cursor { font-weight: bold; animation: blink 0.7s infinite; }
    @keyframes blink { 50% { opacity: 0; } }
  `;
  document.head.appendChild(style);

  async function init() {
    // 1. Nạp dữ liệu cơ bản (Library + User added)
    window.loadSharedData?.();

    // 2. Cập nhật thống kê
    window.updateStats?.();

    bindNav();
    bindSidebar();
    window.bindChat?.();
    window.bindVocab?.();
    window.bindGrammar?.();
    window.bindQuiz?.();
    bindThemeToggle();
    window.loadWrongBank?.();

    // Render dữ liệu ban đầu
    window.renderVocab?.(window.vocabData);
    window.renderGrammar?.(window.grammarData);

    // Hiệu ứng Fade-in cho ứng dụng
    document.body.style.opacity = "0";
    document.body.style.transition = "opacity 1s ease";
    setTimeout(() => (document.body.style.opacity = "1"), 100);

    $$(".pane-header").forEach((el) => (el.style.position = "static"));
    switchTab("conversation");
  }

  function bindThemeToggle() {
    const toggleBtn = document.getElementById("darkToggle");
    if (!toggleBtn) return;

    const savedTheme = localStorage.getItem("theme") || "dark";
    if (savedTheme === "light") {
      document.body.classList.add("light-mode");
      toggleBtn.innerHTML = "☀️";
    } else {
      document.body.classList.remove("light-mode");
      toggleBtn.innerHTML = "🌙";
    }

    toggleBtn.addEventListener("click", (e) => {
      e.preventDefault();
      // Thêm class tạm thời để kích hoạt transition mượt mà trên toàn bộ các thành phần
      document.documentElement.classList.add("theme-transition");
      const isLight = document.body.classList.toggle("light-mode");
      setTimeout(
        () => document.documentElement.classList.remove("theme-transition"),
        500,
      );

      toggleBtn.innerHTML = isLight ? "☀️" : "🌙";
      localStorage.setItem("theme", isLight ? "light" : "dark");
      clickSound.play().catch(() => {});
    });
  }

  function bindNav() {
    $$(".nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        clickSound.play().catch(() => {});
        const tab = btn.dataset.tab || "conversation";
        if (tab === "quiz") {
          // Quiz logic handles its own start view in exams.js
        }
        switchTab(tab);
        if (window.innerWidth <= 900) closeSidebar();
      });
    });
  }

  window.switchTab = function (tab) {
    // Tự động tắt giọng đọc khi chuyển tab
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    state.currentTab = tab;

    $$(".nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });

    $$(".tab-pane").forEach((pane) => {
      pane.classList.toggle("active", pane.id === `tab-${tab}`);
    });

    const titles = {
      conversation: "Nói chuyện với AI",
      vocab: "Từ vựng",
      grammar: "Ngữ pháp",
      topik: "Giải đề TOPIK",
      quiz: "Luyện tập Quiz",
      books: "Thư viện sách",
      "ai-practice": "AI Luyện Phát Âm & Giao Tiếp",
      flashcards: "Flash card - Thẻ ghi nhớ",
    };

    const titleEl = $("#tabTitle");
    if (titleEl) titleEl.textContent = titles[tab] || tab;

    const modeBar = $("#topbarMode");
    if (modeBar)
      modeBar.style.display =
        state.currentTab === "conversation" ? "flex" : "none";

    // Tự động hiển thị tất cả dữ liệu khi điều hướng vào tab Từ vựng/Ngữ pháp
    if (tab === "topik" && window.TopikUI) window.TopikUI.init();
    if (tab === "vocab" && window.renderVocab) {
      const vSearch = $("#vocabSearch");
      if (vSearch) vSearch.value = ""; // Xóa nội dung tìm kiếm cũ
      window.renderVocab(window.vocabData);
    }
    if (tab === "grammar" && window.renderGrammar) {
      const gSearch = $("#grammarSearch");
      if (gSearch) gSearch.value = ""; // Xóa nội dung tìm kiếm cũ
      window.renderGrammar(window.grammarData);
    }

    // Đảm bảo Quiz luôn ở trạng thái sẵn sàng khi chuyển tab
    if (tab === "quiz" && window.renderQuizStart) {
      window.renderQuizStart();
    }

    if (tab === "ai-practice" && window.AIConversation) {
      window.AIConversation.render();
    }

    // Cập nhật gọi renderFlashcards thay cho renderFahcards
    if (tab === "flashcards" && window.renderFlashcards)
      window.renderFlashcards();
  };

  window.toggleFocusMode = function (enable) {
    isFocusMode = enable;
    document.body.classList.toggle("focus-mode", enable);
    const sidebar = $("#sidebar");
    const topbar = $(".topbar");
    if (enable) {
      sidebar.style.display = "none";
      topbar.style.paddingLeft = "20px";
    } else {
      sidebar.style.display = "flex";
      topbar.style.paddingLeft = "";
    }
  };

  function bindSidebar() {
    const toggle = $("#menuToggle");
    const close = $("#sidebarClose");
    const overlay = $("#overlay");
    const sidebar = $("#sidebar");

    toggle?.addEventListener("click", () => {
      sidebar?.classList.add("open");
      overlay?.classList.add("show");
    });

    close?.addEventListener("click", closeSidebar);
    overlay?.addEventListener("click", closeSidebar);
  }

  function closeSidebar() {
    $("#sidebar")?.classList.remove("open");
    $("#overlay")?.classList.remove("show");
  }

  init();
});

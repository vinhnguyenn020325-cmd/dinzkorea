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
    /* Hiệu ứng chuyển đổi mượt mà */
    body { 
      background-color: var(--bg); 
      color: var(--text); 
      transition: background-color 0.4s cubic-bezier(0.4, 0, 0.2, 1), color 0.4s ease; 
    }
    /* Các style khác giữ nguyên, tham chiếu đến các biến trong mau-sac.css */

    .theme-transition * {
      transition: background-color 0.4s ease, color 0.4s ease, border-color 0.4s ease, box-shadow 0.4s ease !important;
    }

    /* Tối ưu hóa UI TOPIK - Limited & Luxury Edition */
    .topik-hero {
      background: var(--topik-gradient-i);
      border: 1px solid rgba(var(--accent-rgb), 0.2);
      border-radius: 32px;
      padding: 40px;
      margin-bottom: 25px;
      box-shadow: 0 20px 50px rgba(11, 31, 58, 0.15);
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
    window.bindGrammar?.(); // Giữ nguyên
    window.bindQuiz?.();
    bindThemeToggle();
    bindTopbarAuth();
    window.loadWrongBank?.();

    // Render dữ liệu ban đầu
    window.renderVocab?.(window.vocabData);
    window.renderGrammar?.(window.grammarData);

    // Hiệu ứng Fade-in cho ứng dụng
    document.body.style.opacity = "0";
    document.body.style.transition = "opacity 1s ease";
    setTimeout(() => (document.body.style.opacity = "1"), 100);

    $$(".pane-header").forEach((el) => (el.style.position = "static"));
    switchTab("vocab");
  }

  async function loadDashboardStats() {
    const token = localStorage.getItem("dinz_user_token");
    if (!token) return;
    try {
      const res = await fetch("/api/user/debug/storage", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const json = await res.json();
      if (json.success) {
        const data = json.data;
        const grid = document.getElementById("homeStatsGrid");
        const stats = [
          {
            label: "Sách đã nạp",
            val: data.books,
            icon: "📚",
            color: "var(--primary)",
          },
          {
            label: "Từ vựng",
            val: data.vocabulary,
            icon: "Aa",
            color: "var(--mint)",
          },
          {
            label: "Ngữ pháp",
            val: data.grammar,
            icon: "📝",
            color: "var(--purple)",
          },
          {
            label: "Câu hỏi TOPIK",
            val: data.topikQuestions,
            icon: "🏆",
            color: "var(--orange)",
          },
        ];
        grid.innerHTML = stats
          .map(
            (s) => `
          <div class="stat-card">
            <div style="background: ${s.color}15; color: ${s.color}; width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 16px; font-size: 20px;">${s.icon}</div>
            <div style="font-size: 30px; font-weight: 800;">${s.val}</div>
            <div style="color: var(--muted); font-size: 14px;">${s.label}</div>
          </div>
        `,
          )
          .join("");
      }
    } catch (e) {}
  }

  function bindThemeToggle() {
    const toggleBtn = document.getElementById("darkToggle");
    if (!toggleBtn) return;

    const savedTheme = localStorage.getItem("theme") || "light";
    if (savedTheme === "dark") {
      document.documentElement.classList.add("dark-mode");
      toggleBtn.innerHTML = "🌙";
    } else {
      document.documentElement.classList.remove("dark-mode");
      toggleBtn.innerHTML = "☀️";
    }

    toggleBtn.addEventListener("click", (e) => {
      e.preventDefault();
      // Thêm class tạm thời để kích hoạt transition mượt mà trên toàn bộ các thành phần
      document.documentElement.classList.add("theme-transition");
      const isDark = document.documentElement.classList.toggle("dark-mode");
      setTimeout(
        () => document.documentElement.classList.remove("theme-transition"),
        500,
      );

      toggleBtn.innerHTML = isDark ? "🌙" : "☀️";
      localStorage.setItem("theme", isDark ? "dark" : "light");
      clickSound.play().catch(() => {});
    });
  }

  // ── Kết nối nút Đăng nhập / Đăng xuất trên Topbar ──
  function bindTopbarAuth() {
    const loginBtn = $("#topbarLoginBtn");
    const logoutBtn = $("#topbarLogoutBtn");
    const userName = $("#topbarUserName");

    // Đọc trạng thái đăng nhập từ localStorage
    const userId = localStorage.getItem("dinz_user_id");
    const userEmail = localStorage.getItem("dinz_user_email") || "";
    const token = localStorage.getItem("dinz_user_token");

    if (token && userId) {
      // Đã đăng nhập
      if (loginBtn) loginBtn.style.display = "none";
      if (logoutBtn) logoutBtn.style.display = "inline-flex";
      if (userName) {
        userName.textContent = userEmail.split("@")[0] || "Thành viên";
        userName.style.display = "inline";
      }
    }

    loginBtn?.addEventListener("click", () => {
      // Mở modal đăng nhập nếu có AuthUI, nếu không chuyển sang trang login
      if (window.AuthUI?.showLoginModal) {
        window.AuthUI.showLoginModal();
      } else {
        window.location.href = "/login.html";
      }
    });

    logoutBtn?.addEventListener("click", () => {
      localStorage.removeItem("dinz_user_token");
      localStorage.removeItem("dinz_user_id");
      localStorage.removeItem("dinz_user_email");
      if (loginBtn) {
        loginBtn.style.display = "inline-flex";
      }
      if (logoutBtn) {
        logoutBtn.style.display = "none";
      }
      if (userName) {
        userName.style.display = "none";
      }
      window.DinZ?.showToast?.("Đã đăng xuất thành công", "info");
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
      conversation: "Tra cứu thông minh",
      vocab: "Từ vựng",
      grammar: "Ngữ pháp",
      topik: "Giải đề TOPIK",
      quiz: "Luyện tập Quiz",
      books: "Thư viện sách",
      translation: "Dịch nâng cao",
      "ai-practice": "Luyện Phát Âm",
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
      // Ẩn header điểm khi ở màn hình bắt đầu
      const quizHeader = $("#quizHeader");
      if (quizHeader) quizHeader.style.display = "none";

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

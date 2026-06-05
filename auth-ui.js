// auth-ui.js - Dynamic Account/Login Manager

(function () {
  const SECRET = "dev-secret-change-me"; // match with server/api-user

  function ensureModal() {
    let modal = document.getElementById("authPanel");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "authPanel";
    modal.className = "auth-modal";
    
    modal.innerHTML = `
      <div class="auth-card">
        <button id="authCloseBtn" class="auth-close">✕</button>
        <div style="font-weight: 900; font-size: 1.15rem; margin-bottom: 8px; display: flex; align-items: center; gap: 8px;">
          <span>🔐</span> Đăng nhập DinZ Korean
        </div>
        <div style="font-size: 13px; color: var(--text-muted); margin-bottom: 20px; line-height: 1.4;">
          Đăng nhập để lưu trữ đề thi và giáo trình tải lên vào tài khoản cá nhân của bạn.
          <br/>
          <span style="color: var(--accent2); font-weight: 600;">* Nhập tên bất kỳ để tự động đăng ký tài khoản mới.</span>
        </div>

        <label style="display: block; font-size: 12px; color: var(--text-muted); margin-bottom: 6px; font-weight: 600;">Tên đăng nhập (Username)</label>
        <input
          id="authUsername"
          placeholder="Ví dụ: dinz_korean"
          autocapitalize="none"
          autocomplete="username"
          class="input-style"
          style="width: 100%; margin-bottom: 14px; box-sizing: border-box;"
        />

        <label style="display: block; font-size: 12px; color: var(--text-muted); margin-bottom: 6px; font-weight: 600;">Mật khẩu (Password)</label>
        <input
          id="authPassword"
          placeholder="Tối thiểu 4 ký tự"
          type="password"
          autocomplete="current-password"
          class="input-style"
          style="width: 100%; margin-bottom: 20px; box-sizing: border-box;"
        />

        <div style="display: flex; gap: 10px;">
          <button
            id="authSubmitBtn"
            class="btn-topik blue"
            style="flex: 1; margin: 0; padding: 12px;"
          >Đăng nhập / Đăng ký</button>
        </div>

        <div style="margin-top: 14px; display: flex; align-items: flex-start; gap: 8px;">
          <div id="authSpinner" style="display: none; width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(79,142,247,0.3); border-top-color: var(--accent2); animation: spin 0.7s linear infinite; margin-top: 3px;"></div>
          <div id="authMsg" style="font-size: 13px; color: var(--accent2); line-height: 1.25;"></div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    // Bind close actions
    const closeBtn = modal.querySelector("#authCloseBtn");
    closeBtn.addEventListener("click", () => {
      modal.classList.remove("open");
    });
    
    // Close on clicking backdrop
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.classList.remove("open");
      }
    });

    const submitBtn = modal.querySelector("#authSubmitBtn");
    submitBtn.addEventListener("click", handleLogin);

    // Enter key support
    const inputs = [modal.querySelector("#authUsername"), modal.querySelector("#authPassword")];
    inputs.forEach(input => {
      input.addEventListener("keypress", (e) => {
        if (e.key === "Enter") handleLogin();
      });
    });

    return modal;
  }

  function renderSidebarPanel() {
    const container = document.getElementById("sidebarUserPanel");
    if (!container) return;

    const token = localStorage.getItem("dinz_user_token");
    const userId = localStorage.getItem("dinz_user_id");

    if (token && userId) {
      container.innerHTML = `
        <div style="background: rgba(255, 255, 255, 0.02); border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px;">
          <div style="font-size: 12.5px; font-weight: 600; color: var(--text); margin-bottom: 8px; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;">
            👤 Chào, <strong>${userId}</strong>
          </div>
          <button id="sidebarLogoutBtn" class="btn-topik danger" style="padding: 7px 10px; font-size: 11px; font-weight: 700; width: 100%; border-radius: 8px; margin: 0; box-shadow: none;">Đăng xuất</button>
        </div>
      `;
      document.getElementById("sidebarLogoutBtn")?.addEventListener("click", handleLogout);
    } else {
      container.innerHTML = `
        <button id="sidebarLoginBtn" class="nav-btn active" style="width: 100%; text-align: left; padding: 10px 12px; border-radius: 10px; background: rgba(79, 142, 247, 0.08); color: var(--accent2); border-left: none; margin: 0; font-weight: 700; box-shadow: none; display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 14px;">🔑</span>
          <span>Đăng nhập / Đăng ký</span>
        </button>
      `;
      document.getElementById("sidebarLoginBtn")?.addEventListener("click", () => {
        const modal = ensureModal();
        modal.classList.add("open");
        document.getElementById("authUsername")?.focus();
      });
    }
  }

  async function handleLogin() {
    const username = document.getElementById("authUsername")?.value?.trim();
    const password = document.getElementById("authPassword")?.value || "";
    const msg = document.getElementById("authMsg");
    const spinner = document.getElementById("authSpinner");
    const submitBtn = document.getElementById("authSubmitBtn");

    if (!username || !password) {
      if (msg) msg.textContent = "Vui lòng nhập tên và mật khẩu.";
      return;
    }

    if (password.length < 4) {
      if (msg) msg.textContent = "Mật khẩu tối thiểu 4 ký tự.";
      return;
    }

    try {
      if (spinner) spinner.style.display = "block";
      if (msg) msg.textContent = "Đang kết nối...";
      if (submitBtn) submitBtn.disabled = true;

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Đăng nhập thất bại");
      }

      localStorage.setItem("dinz_user_token", data.token);
      localStorage.setItem("dinz_user_id", data.userId);

      if (msg) {
        msg.style.color = "var(--success)";
        msg.textContent = "✅ Thành công! Đang tải lại...";
      }

      // Đóng modal & reload
      setTimeout(() => {
        const modal = document.getElementById("authPanel");
        if (modal) modal.classList.remove("open");
        window.location.reload();
      }, 500);

    } catch (err) {
      if (msg) {
        msg.style.color = "var(--accent)";
        msg.textContent = `❌ ${err.message}`;
      }
    } finally {
      if (spinner) spinner.style.display = "none";
      if (submitBtn) submitBtn.disabled = false;
    }
  }

  function handleLogout() {
    if (confirm("Bạn có chắc chắn muốn đăng xuất tài khoản?")) {
      localStorage.removeItem("dinz_user_token");
      localStorage.removeItem("dinz_user_id");
      window.location.reload();
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    ensureModal();
    renderSidebarPanel();
  });
})();

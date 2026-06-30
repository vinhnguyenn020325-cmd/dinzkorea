(function () {
  // Pre-auth gate: bắt buộc login trước khi dùng đầy đủ trang.
  // Nếu chưa login -> che UI, hiển thị panel hướng dẫn.

  function ensureGate() {
    let gate = document.getElementById("preAuthGate");
    if (gate) return gate;

    gate = document.createElement("div");
    gate.id = "preAuthGate";
    gate.style.position = "fixed";
    gate.style.inset = "0";
    gate.style.background = "rgba(2,6,23,0.85)";
    gate.style.zIndex = "999999";
    gate.style.display = "flex";
    gate.style.alignItems = "center";
    gate.style.justifyContent = "center";
    gate.innerHTML = `
      <div style="width:min(520px, calc(100vw - 32px)); background:rgba(15,23,42,0.95); color:white; border:1px solid rgba(255,255,255,0.12); border-radius:18px; padding:18px;">
      <div style="font-weight:900; font-size:18px; margin-bottom:8px;">🔐 Đăng nhập để mở đầy đủ DinZ Korean</div>
        <div style="font-size:14px; color:#93c5fd; margin-bottom:14px;">
          Nếu là layer mới: chỉ cần nhập username/password. Hệ thống sẽ tạo tài khoản tự động.
        </div>


      </div>
    `;

    document.body.appendChild(gate);
    return gate;
  }

  function hasToken() {
    const t = localStorage.getItem("dinz_user_token");
    return !!t;
  }

  window.addEventListener("DOMContentLoaded", () => {
    const gate = ensureGate();
    const focusBtn = document.getElementById("preAuthFocusBtn");
    const passBtn = document.getElementById("preAuthPasswordFocusBtn");

    // Chặn tương tác toàn trang khi chưa đăng nhập
    // (overlay đã phủ full screen nhưng thêm pointer-events để chắc chắn)
    const lockPage = (locked) => {
      gate.style.pointerEvents = locked ? "auto" : "none";
      document.body.style.overflow = locked ? "hidden" : "";
    };

    const applyGate = () => {
      const ok = hasToken();
      const locked = !ok;
      gate.style.display = ok ? "none" : "flex";
      lockPage(locked);
    };

    focusBtn?.addEventListener("click", () => {
      // Mở hoàn toàn panel đăng nhập
      const panel = document.getElementById("authPanel");
      if (panel) {
        panel.style.display = "block";
        panel.style.pointerEvents = "auto";
      }
      // Ẩn toàn bộ các mục đăng nhập khác để chỉ còn 1 màn hình đăng nhập
      document
        .querySelectorAll("#authEntry, .auth-entry, #loginPanel, #loginModal")
        .forEach((el) => {
          el.style.display = "none";
        });

      gate.style.display = "flex"; // giữ overlay để chặn thao tác ngoài
      const userInput = document.getElementById("authUsername");
      userInput?.focus();
    });

    applyGate();

    // Nếu auth-ui reload page sau login thì không cần watch.
    // Nhưng cũng handle case: người dùng login xong không reload
    window.addEventListener("storage", (e) => {
      if (e.key === "dinz_user_token") applyGate();
    });
  });
})();

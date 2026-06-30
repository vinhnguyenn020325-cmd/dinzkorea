// Module Flashcards Pro Max
window.renderFlashcards = function () {
  const { $, sounds, state } = window.DinZ || {};
  const body = document.querySelector("#tab-flashcards");
  if (!body) return;

  window.loadSharedData?.();
  const totalItems = window.vocabData.length + window.grammarData.length;
  if (!state.flashcardPool || state.flashcardPool.length !== totalItems) {
    state.flashcardPool = [
      ...window.vocabData.map((v) => ({
        front: v.korean,
        back: v.vietnamese,
        example: v.example,
        exampleMeaning: v.exampleMeaning,
        type: "Từ vựng",
      })),
      ...window.grammarData.map((g) => ({
        front: g.form,
        back: g.meaning,
        example: g.example,
        exampleMeaning: g.vietnamese || g.exampleMeaning,
        type: "Ngữ pháp",
      })),
    ];
    state.flashcardPool.sort(() => Math.random() - 0.5);
  }

  if (state.flashcardPool.length === 0) {
    body.innerHTML = `<p style="padding:40px; text-align:center; color:#64748b;">Kho dữ liệu đang trống...</p>`;
    return;
  }

  if (state.flashcardIndex >= state.flashcardPool.length)
    state.flashcardIndex = 0;
  if (state.flashcardIndex < 0)
    state.flashcardIndex = state.flashcardPool.length - 1;

  const item = state.flashcardPool[state.flashcardIndex];

  body.innerHTML = `
      <style>
        .flashcard-wrapper {
          perspective: 2000px;
          width: 100%;
          height: 420px;
          margin-bottom: 40px;
          cursor: pointer;
        }
        .flashcard-inner {
          position: relative;
          width: 100%;
          height: 100%;
          text-align: center;
          transition: transform 0.8s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          transform-style: preserve-3d;
        }
        .flashcard-inner.is-flipped {
          transform: rotateY(180deg);
        }
        .flashcard-front, .flashcard-back {
          position: absolute;
          width: 100%;
          height: 100%;
          backface-visibility: hidden;
          border-radius: 32px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 40px;
          box-shadow: 0 20px 40px rgba(0,0,0,0.1);
        }
        .flashcard-front {
          background: var(--topik-gradient-i);
          color: white;
          border: 1px solid var(--gold);
        }
        .flashcard-back {
          background: var(--card-bg);
          color: var(--text);
          transform: rotateY(180deg);
          border: 1px solid var(--border);
        }
        .flashcard-btn-nav {
          background: rgba(255,255,255,0.05);
          color: #ffffff;
          border: 1px solid rgba(255,255,255,0.1);
          padding: 18px 25px;
          border-radius: 20px;
          font-weight: 800;
          cursor: pointer;
          transition: 0.2s;
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .flashcard-btn-nav:hover {
          background: rgba(255,255,255,0.1);
          transform: translateY(-2px);
        }
      </style>

      <div style="padding: 20px; max-width: 700px; margin: 0 auto; font-family: 'Inter', sans-serif;">
        <!-- Header Ultra Pro -->
        <div style="background: var(--bg-alt); border-radius: 40px; padding: 40px; box-shadow: var(--shadow); margin-bottom: 40px; border: 1px solid var(--border);">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 25px;">
            <div>
              <h2 style="font-weight: 900; color: var(--text); margin: 0; font-size: 2rem; letter-spacing: -1px;">Thẻ ghi nhớ <span style="color: var(--gold);">Elite</span></h2>
              <p style="font-size: 0.95rem; color: #94a3b8; margin: 5px 0 0 0; font-weight: 500;">Luyện tập ghi nhớ từ vựng & ngữ pháp</p>
            </div>
            <button id="shuffleFlashcards" style="background: rgba(38, 48, 90, 0.1); border: none; width: 54px; height: 54px; border-radius: 20px; cursor: pointer; color: #ffffff; display: flex; align-items: center; justify-content: center; transition: 0.3s;" title="Xáo trộn">🔀</button>
          </div>
          
          <div style="height: 10px; background: rgba(255,255,255,0.05); border-radius: 10px; margin-bottom: 12px; overflow: hidden; border: 1px solid rgba(255,255,255,0.1);">
            <div style="height: 100%; width: ${((state.flashcardIndex + 1) / state.flashcardPool.length) * 100}%; background: linear-gradient(90deg, var(--topik-i), var(--gold)); transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1);"></div>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.8rem; font-weight: 800; color: var(--text-muted); text-transform: uppercase; letter-spacing: 1px;">
             <span>Tiến độ</span>
             <span style="color: var(--accent); background: var(--bg); padding: 2px 10px; border-radius: 8px;">${state.flashcardIndex + 1} / ${state.flashcardPool.length}</span>
          </div>
        </div>

        <div class="flashcard-wrapper" id="flashcardMain">
          <div class="flashcard-inner" id="cardInner">
            <div class="flashcard-front">
              <div style="position: absolute; top: 25px; left: 25px; background: rgba(255,255,255,0.2); backdrop-filter: blur(10px); padding: 6px 18px; border-radius: 12px; font-size: 0.75rem; font-weight: 900; letter-spacing: 1px; border: 1px solid rgba(255,255,255,0.3);">${item.type.toUpperCase()}</div>
              <h1 style="font-size: 4.5rem; margin: 0; font-weight: 900; text-shadow: 0 10px 20px rgba(0,0,0,0.1);">${item.front}</h1>
              <div style="position: absolute; bottom: 35px; display: flex; align-items: center; gap: 10px; background: rgba(0,0,0,0.1); padding: 12px 24px; border-radius: 50px; border: 1px solid rgba(255,255,255,0.1);">
                <span style="font-size: 1.2rem;">🔄</span>
                <p style="margin: 0; font-size: 0.85rem; font-weight: 800; letter-spacing: 1px;">CHẠM ĐỂ LẬT THẺ</p>
              </div>
            </div>
            <div class="flashcard-back">
              <div style="width: 100%;">
                <span style="color: #60a5fa; font-weight: 900; font-size: 0.8rem; letter-spacing: 2.5px; text-transform: uppercase; display: block; margin-bottom: 10px;">Ý NGHĨA</span>
                <h2 style="font-size: 3rem; color: #ffffff; margin: 0 0 30px 0; font-weight: 900; line-height: 1.1;">${item.back}</h2>
                ${
                  item.example
                    ? `
                  <div style="background: rgba(255,255,255,0.05); padding: 25px; border-radius: 24px; border-left: 6px solid #3b82f6; text-align: left; margin-bottom: 30px;">
                    <div style="color: #94a3b8; font-size: 0.7rem; font-weight: 900; margin-bottom: 8px; letter-spacing: 1px;">VÍ DỤ</div>
                    <div style="font-size: 1.15rem; font-weight: 700; color: #f8fafc; line-height: 1.5;">${item.example}</div>
                    ${item.exampleMeaning ? `<div style="font-size: 0.9rem; color: #94a3b8; margin-top: 6px; font-weight: 500; font-style: italic;">(${item.exampleMeaning})</div>` : ""}
                  </div>`
                    : ""
                }
                <button id="speakFlashcard" style="width: 100%; justify-content: center; background: var(--btn-speak-bg); color: var(--btn-speak-text); border: none; padding: 16px; border-radius: 18px; font-weight: 900; cursor: pointer; display: flex; align-items: center; gap: 12px; transition: 0.2s; font-size: 1rem;">
                  <span style="font-size: 1.3rem;">🔊</span> NGHE PHÁT ÂM
                </button>
              </div>
            </div>
          </div>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; gap: 20px; margin-bottom: 50px;">
           <button id="prevFlash" class="flashcard-btn-nav" style="flex: 1;"><span>←</span> TRƯỚC</button>
           <button id="nextFlash" class="flashcard-btn-nav" style="flex: 1.3; background: #0f172a; color: white; border: none;">KẾ TIẾP <span>→</span></button>
        </div>

        <!-- Form Thêm Từ Mới Pro -->
        <div style="background: linear-gradient(135deg, #0f172a, #020617); padding: 35px; border-radius: 35px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 60px; box-shadow: 0 20px 40px rgba(0,0,0,0.3);">
          <div style="display: flex; align-items: center; gap: 15px; margin-bottom: 25px;">
            <div style="background: #2563eb; color: white; width: 42px; height: 42px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 1.4rem; font-weight: 900;">+</div>
            <h4 style="margin: 0; color: #ffffff; font-weight: 900; font-size: 1.3rem; letter-spacing: -0.5px;">Nạp từ vựng mới</h4>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <label style="font-size: 0.8rem; font-weight: 800; color: #94a3b8; margin-left: 5px; letter-spacing: 0.5px;">TIẾNG HÀN</label>
              <input type="text" id="newFlashKo" placeholder="Ví dụ: 학교" style="padding: 18px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); color: #ffffff; font-size: 1.1rem; font-weight: 700; outline: none; transition: 0.3s;">
            </div>
            <div style="display: flex; flex-direction: column; gap: 8px;">
              <label style="font-size: 0.8rem; font-weight: 800; color: #94a3b8; margin-left: 5px; letter-spacing: 0.5px;">NGHĨA VIỆT</label>
              <input type="text" id="newFlashVi" placeholder="Ví dụ: Trường học" style="padding: 18px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.05); color: #ffffff; font-size: 1.1rem; font-weight: 700; outline: none; transition: 0.3s;">
            </div>
          </div>
          <button id="btnAddFlash" style="width: 100%; background: #2563eb; color: white; border: none; padding: 18px; border-radius: 20px; font-weight: 900; cursor: pointer; font-size: 1rem; letter-spacing: 1px; box-shadow: 0 10px 20px rgba(37, 99, 235, 0.2);">LƯU VÀO KHO DỮ LIỆU</button>
        </div>

        <div style="border-top: 2px dashed #e2e8f0; padding-top: 50px;">
           <h3 style="font-weight: 900; color: #0f172a; margin-bottom: 30px; display: flex; align-items: center; gap: 12px; font-size: 1.4rem;">🔴 Sổ tay câu sai <span style="font-size: 0.8rem; background: #f1f5f9; color: #64748b; padding: 4px 12px; border-radius: 10px; font-weight: 700;">HỆ THỐNG</span></h3>
           <div id="wrongBankContainer" style="display: grid; grid-template-columns: 1fr; gap: 15px;"></div>
        </div>
      </div>`;

  const cardMain = $("#flashcardMain");
  cardMain?.addEventListener("click", (e) => {
    // Sử dụng closest để đảm bảo nhấn vào icon hay text bên trong button vẫn kích hoạt được
    if (e.target.closest("#speakFlashcard")) {
      window.speak?.(item.front);
      return;
    }
    $("#cardInner").classList.toggle("is-flipped");
    sounds?.click?.play().catch(() => {});
  });

  // Xử lý điều hướng bằng nút bấm (Dành cho Desktop/Laptop)
  $("#prevFlash")?.addEventListener("click", () => {
    state.flashcardIndex--;
    sounds.click.play();
    window.renderFlashcards();
  });

  $("#nextFlash")?.addEventListener("click", () => {
    state.flashcardIndex++;
    sounds.click.play();
    window.renderFlashcards();
  });

  // Hỗ trợ phím tắt bàn phím
  if (!window._flashcardKeysBound) {
    window._flashcardKeysBound = true;
    document.addEventListener("keydown", (e) => {
      if (state.currentTab !== "flashcards") return;
      if (e.key === "ArrowRight") document.getElementById("nextFlash")?.click();
      if (e.key === "ArrowLeft") document.getElementById("prevFlash")?.click();
      if (e.key === " ") {
        e.preventDefault();
        document.getElementById("cardInner")?.classList.toggle("is-flipped");
        window.DinZ.sounds?.click?.play().catch(() => {});
      }
    });
  }

  // Xử lý nạp từ mới
  $("#btnAddFlash")?.addEventListener("click", async () => {
    const ko = $("#newFlashKo").value.trim();
    const vi = $("#newFlashVi").value.trim();
    if (!ko || !vi) return alert("Vui lòng nhập đủ thông tin!");

    const newItem = {
      korean: ko,
      vietnamese: vi,
      example: "",
      type: "Từ vựng",
    };

    try {
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newItem),
      });
      const data = await response.json();

      if (data.success) {
        window.vocabData.unshift(newItem); // Cập nhật local để hiển thị ngay
        state.flashcardPool = null; // Buộc hệ thống rebuild lại kho thẻ
        state.flashcardIndex = 0; // Quay về thẻ đầu tiên để thấy từ vừa nạp
        sounds?.correct?.play().catch(() => {});
        alert(data.message);
        window.renderFlashcards();
      } else {
        alert("Lỗi đồng bộ: " + data.message);
      }
    } catch (error) {
      console.error("Lỗi đồng bộ:", error);
      alert("Không thể kết nối với server để lưu từ vựng.");
    }
  });

  document
    .querySelector("#shuffleFlashcards")
    ?.addEventListener("click", () => {
      state.flashcardPool.sort(() => Math.random() - 0.5);
      state.flashcardIndex = 0;
      sounds?.click?.play().catch(() => {});
      window.renderFlashcards();
    });

  let startX = 0;
  cardMain?.addEventListener(
    "touchstart",
    (e) => (startX = e.touches[0].clientX),
  );
  cardMain?.addEventListener("touchend", (e) => {
    const diff = startX - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 60) {
      diff > 0 ? state.flashcardIndex++ : state.flashcardIndex--;
      sounds?.click?.play().catch(() => {});
      window.renderFlashcards();
    }
  });

  const container = document.querySelector("#wrongBankContainer");
  if (container) {
    const topikBank = window.topikWrongBank || [];
    const pronunBank = JSON.parse(
      localStorage.getItem("pronunciation_errors") || "[]",
    );

    if (topikBank.length === 0 && pronunBank.length === 0) {
      container.innerHTML = `<p style="color:#94a3b8; font-size:0.9rem;">Chưa có nội dung cần luyện tập thêm.</p>`;
      return;
    }

    let html = "";
    if (pronunBank.length > 0) {
      html += `<h4 style="color: #ffffff; margin-bottom: 15px; font-weight: 800; display: flex; align-items: center; gap: 8px;">🎤 Phát âm chưa chuẩn (${pronunBank.length})</h4>`;
      html += pronunBank
        .map(
          (e) => `
        <div class="vocab-card" style="border-left:5px solid #10b981; margin-bottom: 15px; background: rgba(16, 185, 129, 0.05);">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <div class="card-tag" style="background:rgba(16,185,129,0.2); color:#10b981;">ĐIỂM: ${e.score}%</div>
            <button onclick="window.speak('${e.word.replace(/'/g, "\\'")}')" style="background:none; border:none; cursor:pointer; font-size:1.1rem; filter: grayscale(1) brightness(2);">🔊</button>
          </div>
          <div style="font-weight:700; margin:10px 0; color:#ffffff; font-size:1.2rem;">${e.word}</div>
          <div style="font-size:0.85rem; color:#94a3b8;">Bạn đã nói: <span style="font-style:italic;">"${e.transcript || "..."}"</span></div>
        </div>
      `,
        )
        .join("");
    }

    if (topikBank.length > 0) {
      html += `<h4 style="color: #ffffff; margin-top: 30px; margin-bottom: 15px; font-weight: 800;">📝 Lỗi bài tập TOPIK (${topikBank.length})</h4>`;
      html += topikBank
        .map(
          (q) => `
        <div class="vocab-card" style="border-left:5px solid #ef4444; margin-bottom: 15px;">
          <div class="card-tag" style="background:#fee2e2; color:#ef4444;">${q.level}</div>
          <div style="font-weight:700; margin:10px 0; color:#ffffff;">${q.question}</div>
          <div style="font-size:0.85rem; color:#94a3b8;"><strong>Đáp án đúng:</strong> ${q.answer}</div>
        </div>
      `,
        )
        .join("");
    }
    container.innerHTML = html;
  }
};

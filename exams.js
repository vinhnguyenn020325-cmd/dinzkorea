// Module Exams: TOPIK & Quiz Pro Max
window.bindTopik = function () {
  const { $ } = window.DinZ;
  window.renderTopikCategories();
};

window.renderTopikCategories = function () {
  const { $ } = window.DinZ;
  const body = $("#topikBody");
  if (!body) return;
  body.innerHTML = `
    <div style="margin-bottom: 40px; text-align: center;">
      <h2 style="font-size: 2rem; font-weight: 900; color: var(--text); margin-bottom: 10px;">Trung tâm Luyện thi TOPIK</h2>
      <p style="color: var(--text-muted); font-size: 1.1rem; letter-spacing: 0.5px;">Hệ thống đề thi chính thức với trải nghiệm cao cấp</p>
    </div>

    <div class="topik-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 40px;">
      <!-- TOPIK I CARD -->
      <div class="vocab-card topik-selectable-card" style="background: var(--card-bg); border-radius: 40px; color: var(--text); padding: 40px; border: 1px solid var(--border); box-shadow: var(--shadow);">
        <div style="font-size: 2.5rem; margin-bottom: 15px; filter: drop-shadow(0 5px 10px rgba(11,31,58,0.1));">📚</div>
        <h3 style="margin: 0 0 10px 0; font-size: 1.5rem; font-weight: 800;">TOPIK I (Sơ cấp)</h3>
        <p style="color: var(--text-muted); font-size: 0.95rem; margin-bottom: 30px;">Cấp độ 1-2. Luyện tập kỹ năng nghe và đọc hiểu cơ bản.</p>
        <div style="display: flex; flex-direction: column; gap: 10px;">
           <button class="btn-topik" style="width: 100%; background: var(--topik-i); color: #fff; border-radius: 20px; font-weight: 700;" data-level="TOPIK I" data-type="Đọc">📖 Phần Đọc</button>
           <button class="btn-topik" style="width: 100%; background: var(--topik-i); color: #fff; border-radius: 20px; font-weight: 700;" data-level="TOPIK I" data-type="Nghe">🎧 Phần Nghe</button>
           <button class="btn-topik" style="width: 100%; background: transparent; border: 1.5px solid var(--border); color: var(--text-muted); border-radius: 20px; font-weight: 700;" data-level="TOPIK I" data-type="Full">🏁 Full Đề (Trộn)</button>
        </div>
      </div>

      <!-- TOPIK II CARD -->
      <div class="vocab-card topik-selectable-card" style="background: var(--card-bg); border-radius: 40px; color: var(--text); padding: 40px; border: 1px solid var(--border); box-shadow: var(--shadow);">
        <div style="font-size: 2.5rem; margin-bottom: 15px; filter: drop-shadow(0 5px 10px rgba(15,76,129,0.1));">🎓</div>
        <h3 style="margin: 0 0 10px 0; font-size: 1.5rem; font-weight: 800;">TOPIK II (Trung-Cao)</h3>
        <p style="color: var(--text-muted); font-size: 0.95rem; margin-bottom: 30px;">Cấp độ 3-6. Thử thách với văn bản và hội thoại học thuật.</p>
        <div style="display: flex; flex-direction: column; gap: 10px;">
           <button class="btn-topik" style="width: 100%; background: var(--topik-ii); color: #fff; border-radius: 20px; font-weight: 700;" data-level="TOPIK II" data-type="Đọc">📖 Phần Đọc</button>
           <button class="btn-topik" style="width: 100%; background: var(--topik-ii); color: #fff; border-radius: 20px; font-weight: 700;" data-level="TOPIK II" data-type="Nghe">🎧 Phần Nghe</button>
           <button class="btn-topik" style="width: 100%; background: transparent; border: 1.5px solid var(--gold); color: var(--gold); border-radius: 20px; font-weight: 700;" data-level="TOPIK II" data-type="Full">🏁 Full Đề (Trộn)</button>
        </div>
      </div>
    </div>

    <div style="margin-bottom: 30px; border-bottom: 1px solid var(--border); padding-bottom: 20px;">
      <h2 style="font-size: 1.6rem; font-weight: 800; color: var(--text); margin: 0; display: flex; align-items: center; gap: 12px;">📑 Đề thi các kỳ (Past Papers)</h2>
      <p style="color: var(--text-muted); margin-top: 5px;">Luyện tập trọn bộ đề thi thực tế theo từng năm</p>
    </div>

    <div class="past-exams-grid" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 15px; padding-bottom: 40px;">
        <div class="vocab-card past-exam-btn" style="background: var(--card-bg); border-radius: 30px; padding: 30px; text-align: center; cursor: pointer; border: 1px solid var(--border); box-shadow: 0 4px 20px rgba(0,0,0,0.05); transition: all 0.3s;" data-level="TOPIK I" data-type="Full" data-exam="60">
            <div style="font-size: 1.8rem; margin-bottom: 10px;">📝</div>
            <div style="font-weight: 800; color: var(--text);">Kỳ thi thứ 60</div>
            <div style="font-size: 0.8rem; color: var(--topik-i); margin-top: 8px; font-weight: 800; letter-spacing: 1px;">TOPIK I</div>
        </div>
        <div class="vocab-card past-exam-btn" style="background: var(--card-bg); border-radius: 30px; padding: 30px; text-align: center; cursor: pointer; border: 1px solid var(--border); box-shadow: 0 4px 20px rgba(0,0,0,0.05); transition: all 0.3s;" data-level="TOPIK I" data-type="Full" data-exam="61">
            <div style="font-size: 1.8rem; margin-bottom: 10px;">📝</div>
            <div style="font-weight: 800; color: var(--text);">Kỳ thi thứ 61</div>
            <div style="font-size: 0.8rem; color: var(--topik-i); margin-top: 8px; font-weight: 800; letter-spacing: 1px;">TOPIK I</div>
        </div>
    </div>`;

  body.querySelectorAll(".btn-topik, .past-exam-btn").forEach((btn) => {
    btn.onclick = () => {
      const { level, type, exam } = btn.dataset;
      window.startTopikSession(level, type, exam);
    };
  });
};

window.startTopikSession = function (level, type, examSet) {
  const { state, sounds } = window.DinZ;
  sounds?.click?.play();

  // Tự động phân tách và ánh xạ dữ liệu động từ topikReading và topikListening nếu có
  if (
    window.topikReading &&
    (!window.topikI_Reading || !window.topikII_Reading)
  ) {
    window.topikI_Reading = window.topikReading.filter(
      (q) => q.level === "TOPIK I",
    );
    window.topikII_Reading = window.topikReading.filter(
      (q) => q.level === "TOPIK II",
    );
  }
  if (
    window.topikListening &&
    (!window.topikI_Listening || !window.topikII_Listening)
  ) {
    window.topikI_Listening = window.topikListening.filter(
      (q) => q.level === "TOPIK I",
    );
    window.topikII_Listening = window.topikListening.filter(
      (q) => q.level === "TOPIK II",
    );
  }

  // Định dạng và đưa bộ đề topik60Reading vào danh sách
  if (window.topik60Reading) {
    window.topik60Reading.forEach((q, idx) => {
      q.examSet = "60";
      if (!q.id) q.id = `T1_60_R_${idx}`;
      if (q.category === "60th Reading") q.category = "Đọc";
    });
    if (window.topikI_Reading) {
      window.topik60Reading.forEach((q) => {
        if (!window.topikI_Reading.find((x) => x.id === q.id)) {
          window.topikI_Reading.push(q);
        }
      });
    }
  }

  // Khởi tạo bộ câu hỏi chất lượng cao (Sample Data)
  const sampleData = [
    {
      id: "T1_60_L_01",
      level: "TOPIK I",
      category: "Nghe",
      number: 1,
      question: "남자가 가려는 곳은 어디입니까?",
      image: "https://i.imgur.com/8Q9Z5X9.png", // Link ảnh minh họa
      audio_path:
        "https://www.topikguide.com/wp-content/uploads/2021/01/60th_TOPIK_I_Listening_Q1.mp3",
      transcript:
        "남: 실례합니다. 우체국이 어디에 있어요?\n여: 저기 은행 옆에 있어요.",
      options: ["우체국", "은행", "학교", "병원"],
      answer: "우체국",
      source: "Kỳ thi 60",
    },
    {
      id: "T1_60_R_01",
      level: "TOPIK I",
      category: "Đọc",
      number: 31,
      question: "무엇에 대한 이야기입니까?",
      passage: "사과가 있습니다. 포도가 있습니다. 맛있습니다.",
      options: ["과일", "나라", "이름", "날씨"],
      answer: "과일",
      source: "Kỳ thi 60",
    },
  ];

  let pool = sampleData.filter((q) => q.level === level);

  if (type === "Đọc") pool = pool.filter((q) => q.category === "Đọc");
  else if (type === "Nghe") pool = pool.filter((q) => q.category === "Nghe");

  if (!pool.length) {
    return alert(`Dữ liệu đề thi cho ${level} đang được cập nhật.`);
  }

  state.quizState = {
    type: "topik",
    questions: pool.sort(() => Math.random() - 0.5),
    index: 0,
    score: 0,
    total: pool.length,
    userChoices: [],
    isFirstAttempt: true,
  };
  window.toggleFocusMode(true);
  window.renderTopikQuestion();
};

window.renderTopikQuestion = function () {
  const { $, state } = window.DinZ;
  const body = $("#topikBody");
  if (state.quizState.index >= state.quizState.total)
    return window.showTopikResult();

  const item = state.quizState.questions[state.quizState.index];
  state.quizState.currentItem = item;
  const isListening = item.category === "Nghe";
  const themeColor =
    item.level === "TOPIK I" ? "var(--topik-i)" : "var(--topik-ii)";
  const bgGradient =
    item.level === "TOPIK I"
      ? "var(--topik-gradient-i)"
      : "var(--topik-gradient-ii)";

  const progress = (state.quizState.index / state.quizState.total) * 100;

  body.innerHTML = `
    <div class="topik-exam-box" style="background: ${bgGradient}; padding: 45px; border-radius: 45px; border: 1px solid rgba(255,255,255,0.1); max-width: 850px; margin: 0 auto; color: white; box-shadow: 0 30px 60px rgba(0,0,0,0.5);">
      <div class="topik-progress-container" style="width: 100%; height: 6px; background: rgba(255,255,255,0.05); border-radius: 10px; margin-bottom: 30px; overflow: hidden;">
        <div style="width: ${progress}%; height: 100%; background: ${themeColor}; transition: width 0.4s ease;"></div>
      </div>

      <div style="display:flex; justify-content:space-between; align-items: center; margin-bottom:35px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 25px;">
        <button id="btnExitTopik" class="btn-topik" style="background: rgba(255,255,255,0.1); color:#fff; margin: 0; padding: 12px 24px; font-weight: 800; border-radius: 18px;">← Thoát</button>
        <div style="font-weight:900; color:${themeColor}; font-size: 1.5rem; letter-spacing: 1px;">${item.level} • ${item.category}</div>
        <div style="background: rgba(255,255,255,0.05); color: #fff; padding: 8px 18px; border-radius: 15px; font-weight: 900; font-size: 1.2rem; border: 1px solid ${themeColor}66;">${state.quizState.index + 1} / ${state.quizState.total}</div>
      </div>

      ${item.image ? `<div style="text-align:center; margin-bottom:25px;"><img src="${item.image}" style="max-width:100%; border-radius:20px; border:2px solid rgba(255,255,255,0.1);"></div>` : ""}

      ${
        isListening && item.audio_path
          ? `
        <div style="margin-bottom: 30px; text-align: center;">
          <audio id="topikAudio" src="${item.audio_path}" autoplay></audio>
          <div style="display: flex; gap: 10px; justify-content: center;">
            <button onclick="document.getElementById('topikAudio').play()" class="btn-topik" style="background: var(--btn-speak-bg); color: var(--btn-speak-text); flex: 1;">▶ Nghe lại</button>
            <button id="btnShowTranscript" class="btn-topik" style="background:rgba(255,255,255,0.1); flex: 1;">👁 Xem văn bản</button>
          </div>
          <div id="topikTranscript" style="display:none; margin-top: 15px; padding: 20px; background: rgba(0,0,0,0.3); border-radius: 15px; text-align: left; font-family: 'Noto Sans KR'; line-height: 1.6;">
            ${item.transcript.replace(/\n/g, "<br>")}
          </div>
        </div>
      `
          : ""
      }

      ${
        item.passage
          ? `
        <div class="topik-passage" style="background: rgba(0,0,0,0.2); padding: 25px; border-radius: 25px; border: 1px solid rgba(255,255,255,0.05); margin-bottom: 30px; line-height: 1.8; font-size: 1.15rem; color: #e2e8f0; font-family: 'Noto Sans KR';">
          ${item.passage}
        </div>
      `
          : ""
      }

      <div style="font-weight:800; font-size:2rem; margin-bottom:10px; color:#fff; line-height: 1.7; padding: 0 10px; font-family: 'Noto Sans KR';">${item.question}</div>
      <div style="font-size: 0.8rem; color: rgba(255,255,255,0.5); margin-bottom: 35px; padding: 0 10px; font-weight: 500;">
        📍 Nguồn: ${item.source} • Kỳ thi: ${item.examSet || item.exam || "N/A"} • Câu số: ${item.number || (item.id && item.id.includes("_Q") ? item.id.split("_Q")[1] : "N/A")}
      </div>
      <div class="quiz-options" style="display:grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap:18px;"></div>
    </div>`;

  $("#btnShowTranscript")?.addEventListener("click", () => {
    const t = $("#topikTranscript");
    t.style.display = t.style.display === "none" ? "block" : "none";
  });

  $("#btnExitTopik")?.addEventListener("click", () => {
    if (confirm("Hủy làm đề?")) {
      window.toggleFocusMode(false);
      window.renderTopikCategories();
    }
  });
  const optBox = body.querySelector(".quiz-options");
  item.options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.className = "quiz-opt";
    btn.textContent = opt;
    btn.style.cssText =
      "background: rgba(255,255,255,0.05); color: #ffffff; border: 1px solid rgba(255,255,255,0.1); padding: 22px; border-radius: 25px; font-weight: 700; font-size: 1.2rem; cursor: pointer; transition: 0.2s;";
    btn.onclick = () => window.checkAnswer(btn, item.answer);
    optBox.appendChild(btn);
  });
  if (isListening)
    $("#btnToggleAudio").onclick = () =>
      window.speak(item.passage || item.question);
};

window.bindQuiz = function () {
  const { $ } = window.DinZ;
  $("#startQuiz")?.addEventListener("click", window.startQuiz);
};

// Hàm reset giao diện Quiz về màn hình bắt đầu
window.renderQuizStart = function () {
  const { $ } = window.DinZ;
  const body = $("#quizBody");
  if (!body) return;
  body.innerHTML = `
    <div class="quiz-start" style="padding: 10px;">
      <div style="text-align: center; margin-bottom: 35px;">
        <div class="quiz-icon" style="font-size: 3.5rem; margin-bottom: 10px;">🎯</div>
        <h3 style="font-size: 1.8rem; font-weight: 900; color: var(--text);">Thử thách kiến thức</h3>
        <p style="color: var(--text-muted);">Chọn nội dung bạn muốn luyện tập hôm nay</p>
      </div>
      
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 15px; max-width: 800px; margin: 0 auto;">
        <div class="vocab-card quiz-select-card" style="cursor: pointer; border-bottom: 4px solid #3b82f6; text-align: center; padding: 25px;" data-type="vocab">
          <div style="font-size: 2rem; margin-bottom: 10px;">📖</div>
          <h4 style="font-weight: 800; margin-bottom: 5px;">Từ vựng</h4>
          <p style="font-size: 0.8rem; color: var(--text-muted);">Ghi nhớ nghĩa và ví dụ</p>
        </div>
        
        <div class="vocab-card quiz-select-card" style="cursor: pointer; border-bottom: 4px solid #7c3aed; text-align: center; padding: 25px;" data-type="grammar">
          <div style="font-size: 2rem; margin-bottom: 10px;">📝</div>
          <h4 style="font-weight: 800; margin-bottom: 5px;">Ngữ pháp</h4>
          <p style="font-size: 0.8rem; color: var(--text-muted);">Củng cố cấu trúc câu</p>
        </div>

        <div class="vocab-card quiz-select-card" style="cursor: pointer; border-bottom: 4px solid #10b981; text-align: center; padding: 25px;" data-type="mixed">
          <div style="font-size: 2rem; margin-bottom: 10px;">⚡</div>
          <h4 style="font-weight: 800; margin-bottom: 5px;">Tổng hợp</h4>
          <p style="font-size: 0.8rem; color: var(--text-muted);">Trộn lẫn cả hai loại</p>
        </div>
      </div>
    </div>`;

  body.querySelectorAll(".quiz-select-card").forEach((card) => {
    card.onclick = () => {
      const type = card.dataset.type;
      window.startQuiz(type); // Gọi trực tiếp hàm startQuiz với type đã chọn
    };
  });
};

window.startQuiz = function (forcedType) {
  const { $, state, sounds } = window.DinZ || {};
  if (!state) return;
  sounds?.click?.play().catch(() => {});

  // Đảm bảo các kho dữ liệu toàn cục đã được nạp và gộp.
  window.loadSharedData?.();

  // Lọc forcedType: chỉ chấp nhận string hợp lệ (tránh nhận Event object từ addEventListener)
  const validTypes = ["vocab", "grammar", "mixed"];
  const type = (typeof forcedType === "string" && validTypes.includes(forcedType))
    ? forcedType
    : $("#quizType")?.value || "vocab";

  let dataPool = [];
  if (type === "mixed") {
    const vocabPool = window.getGeneralVocabPool
      ? window.getGeneralVocabPool()
      : window.vocabData || [];
    const grammarPool = window.getGeneralGrammarPool
      ? window.getGeneralGrammarPool()
      : window.grammarData || [];

    dataPool = [
      ...vocabPool.map((v) => ({ ...v, quizItemType: "vocab" })),
      ...grammarPool.map((g) => ({ ...g, quizItemType: "grammar" })),
    ];
  } else {
    dataPool =
      type === "grammar"
        ? window.getGeneralGrammarPool
          ? window.getGeneralGrammarPool()
          : window.grammarData || []
        : window.getGeneralVocabPool
          ? window.getGeneralVocabPool()
          : window.vocabData || [];
  }

  if (!dataPool || dataPool.length < 4)
    return alert("Cần ít nhất 4 mục dữ liệu để bắt đầu Quiz.");

  const questions = [...dataPool].sort(() => Math.random() - 0.5).slice(0, 10);
  if (!questions.length) return alert("Không thể khởi tạo bộ câu hỏi.");

  state.quizState = {
    type,
    questions,
    index: 0,
    score: 0,
    total: questions.length,
    currentItem: null,
    pool: dataPool, // Lưu lại pool để trích xuất đáp án nhiễu
    consecutiveCorrect: 0,
  };

  if ($("#quizScore")) $("#quizScore").style.display = "flex";
  window.renderQuestion();
};

const FALLBACK_WRONG_OPTIONS = [
  "Trường học",
  "Bệnh viện",
  "Công ty",
  "Nhà hàng",
  "Điện thoại",
  "Máy tính",
];
/**
 * Hàm tạo dữ liệu câu hỏi từ một mục dữ liệu trong kho
 */
window.generateQuizQuestion = function (item, type, pool) {
  // Tự động phát hiện loại câu hỏi dựa trên item (đặc biệt quan trọng cho Mixed mode)
  const isGrammar =
    type === "grammar" ||
    (type === "mixed" && (item.quizItemType === "grammar" || !!item.form));

  const targetWord = isGrammar ? item.form : item.korean;
  const targetMeaning = isGrammar ? item.meaning : item.vietnamese;

  // Các trường định danh để lọc đáp án nhiễu (tránh lấy chính từ đó làm đáp án sai)
  const keyField = isGrammar ? "form" : "korean";
  const wrongField = isGrammar ? "meaning" : "vietnamese";
  const altField = isGrammar ? "form" : "korean";
  // Quyết định loại câu hỏi: Điền vào chỗ trống (nếu có ví dụ) hoặc Chọn nghĩa
  const hasValidExample = item.example && item.example.includes(targetWord);
  const questionType =
    hasValidExample && Math.random() > 0.5 ? "fill" : "meaning";

  let questionText = "";
  let correctOption = "";
  let currentWrongField = wrongField;

  if (questionType === "fill") {
    correctOption = targetWord;
    currentWrongField = altField;
    const placeholder = '<span class="quiz-placeholder">?</span>';
    const safeTarget = targetWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    questionText = `
      <div class="quiz-q-tag">Thử thách: Điền từ khuyết</div>
      <div class="quiz-q-main">${item.example.replace(new RegExp(safeTarget, "g"), placeholder)}</div>
      <div class="quiz-q-hint">💡 Nghĩa: <b>${targetMeaning}</b></div>`;
  } else {
    correctOption = targetMeaning;
    currentWrongField = wrongField;
    questionText = `
      <div class="quiz-q-tag">Câu hỏi: Chọn nghĩa đúng</div>
      <div class="quiz-q-main" style="font-size: 4.5rem;">${targetWord}</div>`;
  }

  // Trộn đáp án nhiễu
  // Logic mới: Luôn ưu tiên lấy đáp án nhiễu cùng loại (Từ vựng đi với từ vựng, Ngữ pháp đi với ngữ pháp)
  let wrongOptions = pool
    .filter((x) => {
      if (!x) return false;
      const xIsGrammar =
        type === "grammar" ||
        (type === "mixed" && (x.quizItemType === "grammar" || !!x.form));
      return (
        xIsGrammar === isGrammar &&
        x[keyField] &&
        x[keyField] !== item[keyField] &&
        x[currentWrongField]
      );
    })
    .map((x) => x[currentWrongField]);

  // Nếu không đủ đáp án cùng loại, lấy từ toàn bộ pool
  if (wrongOptions.length < 3) {
    const additionalOptions = pool
      .filter(
        (x) =>
          x &&
          x[keyField] &&
          x[keyField] !== item[keyField] &&
          x[currentWrongField],
      )
      .map((x) => x[currentWrongField]);
    wrongOptions.push(...additionalOptions);
  }

  // Lọc trùng nội dung đáp án (ví dụ: nhiều từ cùng nghĩa "Trích từ sách")
  wrongOptions = [...new Set(wrongOptions)].filter(
    (opt) => opt !== correctOption,
  );

  // Trộn và lấy tối đa 3 đáp án sai
  wrongOptions.sort(() => Math.random() - 0.5);
  let selectedWrongs = wrongOptions.slice(0, 3);

  // Nếu vẫn thiếu đáp án nhiễu, lấy từ danh sách mặc định để đảm bảo UI đẹp
  while (selectedWrongs.length < 3) {
    const fallback =
      FALLBACK_WRONG_OPTIONS[
        Math.floor(Math.random() * FALLBACK_WRONG_OPTIONS.length)
      ];
    if (!selectedWrongs.includes(fallback) && fallback !== correctOption) {
      selectedWrongs.push(fallback);
    }
  }

  const finalOptions = [...selectedWrongs, correctOption].sort(
    () => Math.random() - 0.5,
  );

  return { questionText, options: finalOptions, correctOption };
};

window.renderQuestion = function () {
  const { $, state } = window.DinZ;
  const body = $("#quizBody");
  if (state.quizState.index >= state.quizState.total)
    return window.showQuizResult();

  const item = state.quizState.questions[state.quizState.index];
  state.quizState.currentItem = item;

  const { questionText, options, correctOption } = window.generateQuizQuestion(
    item,
    state.quizState.type,
    state.quizState.pool,
  );

  const progress = (state.quizState.index / state.quizState.total) * 100;

  body.innerHTML = `
    <div class="quiz-progress-mini" style="width:100%; height:4px; background:var(--border); border-radius:10px; margin-bottom:20px; overflow:hidden;">
      <div style="width:${progress}%; height:100%; background:var(--accent); transition: width 0.4s ease;"></div>
    </div>
    <div class="quiz-question animate-fade-in" style="background:var(--card-bg); padding:30px; border-radius:24px; border:1px solid var(--border); box-shadow:var(--shadow);">
      <div style="display:flex; justify-content:space-between; margin-bottom:15px; font-size:0.8rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:1px;">
        <span>⚡ Thử thách nhanh</span>
        <span>Câu ${state.quizState.index + 1} / ${state.quizState.total}</span>
      </div>
      <div style="margin-bottom: 30px;">${questionText}</div>
      <div class="quiz-options"></div>
    </div>`;

  const optBox = body.querySelector(".quiz-options");
  options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.className = "quiz-opt";
    btn.textContent = opt;
    btn.style.cssText =
      "background:var(--bg-alt); color:var(--text); border:1px solid var(--border); padding:18px; border-radius:16px; font-weight:700; transition:all 0.2s;";
    btn.onclick = () => window.checkAnswer(btn, correctOption);
    optBox.appendChild(btn);
  });
};

window.checkAnswer = function (btn, correct) {
  const { $, state, sounds, sarcasticRemarks } = window.DinZ;
  const isCorrect = btn.textContent === correct;
  const item = state.quizState.currentItem;

  if (!isCorrect) {
    btn.style.background = "#dc2626";
    btn.style.color = "#ffffff";
    btn.style.borderColor = "#ef4444";
    btn.disabled = true;
    sounds?.wrong?.play().catch(() => {});
    window.saveToWrongBank(item);

    btn.style.animation = "none";
    setTimeout(() => (btn.style.animation = "shake 0.4s"), 10);

    const remark =
      sarcasticRemarks[Math.floor(Math.random() * sarcasticRemarks.length)];
    // Châm biếm: tốc độ nhanh hơn (1.25), pitch cao hơn (1.2) tạo cảm giác đanh đá
    window.speak?.(remark, "vi-VN", 1.25, 1.2, "female");
    state.quizState.consecutiveCorrect = 0;
  } else {
    const questionBox = $(".quiz-question");
    if (questionBox && item.example) {
      const explanation = document.createElement("div");
      explanation.style.cssText =
        "margin-top: 25px; padding: 20px; background: rgba(16,185,129,0.1); border-radius: 20px; border: 1px solid #2d7960; animation: fadeIn 0.5s; text-align: left;";
      explanation.innerHTML = `
        <div style="font-size: 0.8rem; color: #3b8268; font-weight: 900; margin-bottom: 8px; letter-spacing: 1px;">✓ GHI NHỚ NGỮ CẢNH:</div>
        <div style="font-size: 1.25rem; font-weight: 800; color: #ffffff; margin-bottom: 5px;">${item.example}</div>
        <div style="font-size: 0.95rem; color: #94a3b8; opacity: 0.8;">${item.exampleMeaning || item.vietnamese || ""}</div>
      `;
      questionBox.appendChild(explanation);
    }

    document.querySelectorAll(".quiz-opt").forEach((b) => {
      b.disabled = true;
      if (b.textContent === correct) {
        b.style.background = "#579983";
        b.style.color = "#ffffff";
      }
    });
    sounds?.correct?.play().catch(() => {});
    state.quizState.score++;
    state.quizState.consecutiveCorrect++;

    // Hiệu ứng cổ vũ khi đúng 3 câu liên tiếp
    if (state.quizState.consecutiveCorrect === 3) {
      const cheers = [
        "Ôi giỏi quá đi nè!",
        "Đỉnh chóp luôn bạn ơi!",
        "3 câu liên tiếp luôn, quá là xuất sắc!",
        "Giỏi xỉu luôn á nha!",
      ];
      const randomCheer = cheers[Math.floor(Math.random() * cheers.length)];
      // Pitch 1.3 để giọng điệu đà, cao vút và đáng yêu hơn
      window.speak?.(randomCheer, "vi-VN", 1.1, 1.3, "female");
      state.quizState.consecutiveCorrect = 0;
    }

    setTimeout(() => {
      state.quizState.index++;
      window.updateScoreBar?.();
      if (state.quizState.type === "topik") window.renderTopikQuestion();
      else window.renderQuestion();
    }, 1500);
  }
};

window.updateScoreBar = function () {
  const { $, state } = window.DinZ;
  const scoreEl = $("#scoreDisplay");
  const totalEl = $("#totalDisplay");
  const fillEl = $("#scoreFill");
  if (scoreEl) scoreEl.textContent = state.quizState.score;
  if (totalEl) totalEl.textContent = state.quizState.total;
  if (fillEl)
    fillEl.style.width = `${(state.quizState.index / state.quizState.total) * 100}%`;
};

window.showQuizResult = function () {
  const { $, state } = window.DinZ;
  const pct = Math.round((state.quizState.score / state.quizState.total) * 100);
  if (pct >= 80 && typeof confetti === "function")
    confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 } });
  $("#quizBody").innerHTML =
    `<div class="quiz-result" style="background: white; padding: 50px; border-radius: 35px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.05); border: 1px solid #f1f5f9;"><div style="font-size: 4rem; margin-bottom: 20px;">${pct >= 80 ? "🏆" : "🔥"}</div><h2 style="font-weight:900; color:#0f172a; margin-bottom: 10px;">Hoàn thành bài tập!</h2><h3 style="color:#2563eb; margin-bottom: 30px;">Điểm số: ${state.quizState.score}/${state.quizState.total} (${pct}%)</h3><button class="btn-start-quiz" style="width: auto; padding: 15px 40px;" onclick="window.startQuiz()">Luyện tập lại</button></div>`;
  state.studiedCount += state.quizState.total;
  window.updateStats();
};

window.showTopikResult = function () {
  const { $, state } = window.DinZ;
  $("#topikBody").innerHTML =
    `<div style="text-align:center;"><h2>Hoàn thành: ${state.quizState.score}/${state.quizState.total}</h2><button class="btn-topik" onclick="window.renderTopikCategories()">Quay lại</button></div>`;
  window.toggleFocusMode(false);
};

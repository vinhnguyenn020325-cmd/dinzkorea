// DinZ Core Utils & Global State
window.DinZ = {
  state: {
    studiedCount: 0,
    quizState: null,
    flashcardIndex: 0,
    flashcardPool: null,
    chatMode: "general",
    currentTab: "conversation",
  },
  sarcasticRemarks: [
    "Con bé này lại chọn sai nữa rồi.",
    "haizz thật sự là có học không đếy",
    "Thật sự? Câu này mà cũng sai á? Bạn có đang nhìn màn hình không thế?",
    "Học hành kiểu này thì định bao giờ mới lấy được TOPIK đây hả bạn?",
    "Sai bét rồi! Hình như kiến thức đang bay màu sạch sẽ rồi phải không?",
    "Ôi trời, dễ như ăn kẹo mà vẫn chọn sai. Tôi cũng đến lạy cái sự thông minh này luôn.",
    "Lại sai nữa! Bạn đang học tiếng Hàn nghiêm túc hay đang cưỡi ngựa xem hoa đấy?",
    "Ô kìa, chọn sai rồi. Có vẻ hôm nay não bộ không được tỉnh táo lắm nhỉ?",
    "Đáp án lù lù ra đấy mà vẫn chọn trượt. Thật là một tài năng thiên bẩm trong việc chọn sai!",
    "Chúc mừng bạn đã chọn đúng... đáp án sai nhất! Cố gắng lên, kiến thức này lạ quá phải không?",
    "Tôi bắt đầu nghi ngờ là bạn đang chọn bừa đấy nhé. Đọc kỹ lại hộ tôi cái!",
  ],
  sounds: {
    correct: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3",
    ),
    wrong: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2572/2572-preview.mp3",
    ),
    click: new Audio(
      "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3",
    ),
  },
  $: (sel) => document.querySelector(sel),
  $$: (sel) => document.querySelectorAll(sel),

  // Hệ thống thông báo mới
  showToast: function (message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast toast-${type} animate-slide-up`;
    toast.style.cssText = `
      position: fixed; bottom: 30px; right: 30px; z-index: 9999;
      padding: 20px 35px; border-radius: 24px; color: white; font-weight: 800;
      box-shadow: 0 15px 40px rgba(0,0,0,0.2);
      backdrop-filter: blur(10px);
      background: ${type === "success" ? "rgba(16, 185, 129, 0.9)" : type === "error" ? "rgba(239, 68, 68, 0.9)" : "rgba(15, 23, 42, 0.9)"};
      border: 1px solid rgba(255,255,255,0.1);
    `;
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(20px)";
      setTimeout(() => toast.remove(), 500);
    }, 3000);
  },
};

/**
 * Tự động phát hiện ngôn ngữ dựa trên ký tự đặc trưng
 */
window.detectLanguage = function (text) {
  if (!text) return "ko-KR";
  // Kiểm tra các ký tự có dấu đặc trưng của tiếng Việt hoặc chữ 'đ'
  const viRegex =
    /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;
  const koRegex = /[\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F]/;
  if (viRegex.test(text)) return "vi-VN";
  if (koRegex.test(text)) return "ko-KR";
  return "ko-KR"; // Mặc định cho ứng dụng học tiếng Hàn
};

window.DinZ.sounds.click.volume = 0.2;

window.updateStats = function () {
  const ss = window.DinZ.$("#statStudied");
  if (ss) ss.textContent = String(window.DinZ.state.studiedCount);
};

window.loadWrongBank = function () {
  const saved = localStorage.getItem("topik_wrong_bank");
  window.topikWrongBank = saved ? JSON.parse(saved) : [];
};

window.saveToWrongBank = function (question) {
  if (!window.topikWrongBank.find((q) => q.id === question.id)) {
    window.topikWrongBank.push({
      ...question,
      addedAt: new Date().toISOString(),
    });
    localStorage.setItem(
      "topik_wrong_bank",
      JSON.stringify(window.topikWrongBank),
    );
  }
};

window.speakKorean = function (text) {
  if (!window.speechSynthesis || !text) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = "ko-KR";
  utt.rate = 0.85;
  // Tìm giọng nam/nữ thực tế của hệ điều hành
  const voices = window.speechSynthesis.getVoices();
  const koVoice = voices.find((v) => v.lang.startsWith("ko"));
  if (koVoice) utt.voice = koVoice;
  window.speechSynthesis.speak(utt);
};

window.stopSpeaking = () => window.speechSynthesis?.cancel();

window.savePronunciationError = function (word, score, transcript) {
  const saved = localStorage.getItem("pronunciation_errors");
  let errors = saved ? JSON.parse(saved) : [];

  // Tránh lưu trùng lặp từ trong cùng một phiên luyện tập
  if (!errors.find((e) => e.word.toLowerCase() === word.toLowerCase())) {
    errors.unshift({
      word: word,
      score: score,
      transcript: transcript,
      addedAt: new Date().toISOString(),
    });
    // Giới hạn lưu 50 mục gần nhất để tối ưu bộ nhớ
    if (errors.length > 50) errors.pop();
    localStorage.setItem("pronunciation_errors", JSON.stringify(errors));
  }
};

window.speak = function (
  textInput,
  lang = "ko-KR",
  rate = 1.0,
  pitch = 1.0,
  gender = null,
  shouldCancel = true,
  onEnd = null,
) {
  if (!window.speechSynthesis || !textInput) return;
  const textToSpeak = textInput.normalize("NFC");

  if (shouldCancel) window.speechSynthesis.cancel();

  const utt = new SpeechSynthesisUtterance(textToSpeak);
  let currentVoices = window.speechSynthesis.getVoices();
  const langCode = lang.split("-")[0].toLowerCase();
  let filteredVoices = currentVoices.filter((v) =>
    v.lang.toLowerCase().includes(langCode),
  );
  let targetVoice = null;

  // Ưu tiên các giọng đọc chất lượng cao (Neural, Natural, Google)
  const premiumVoices = filteredVoices.filter(
    (v) =>
      v.name.includes("Neural") ||
      v.name.includes("Natural") ||
      v.name.includes("Google"),
  );

  if (langCode === "vi") {
    if (gender === "male") {
      targetVoice =
        premiumVoices.find(
          (v) => v.name.includes("NamMinh") || v.name.includes("An"),
        ) || filteredVoices.find((v) => v.name.includes("NamMinh"));
    } else {
      targetVoice =
        premiumVoices.find(
          (v) => v.name.includes("HoaiMy") || v.name.includes("Linh"),
        ) || filteredVoices.find((v) => v.name.includes("HoaiMy"));
    }
    if (!targetVoice) targetVoice = premiumVoices[0] || filteredVoices[0];
  } else if (langCode === "ko") {
    if (gender === "male") {
      targetVoice =
        premiumVoices.find(
          (v) => v.name.includes("InJoon") || v.name.includes("Minho"),
        ) || filteredVoices.find((v) => v.name.toLowerCase().includes("male"));
    } else if (gender === "female") {
      targetVoice =
        premiumVoices.find(
          (v) => v.name.includes("SunHi") || v.name.includes("Heami"),
        ) ||
        filteredVoices.find((v) => v.name.toLowerCase().includes("female"));
    }
    if (!targetVoice) targetVoice = premiumVoices[0] || filteredVoices[0];
  }

  if (!targetVoice) {
    targetVoice =
      filteredVoices.find(
        (v) => v.name.includes("Natural") || v.name.includes("Neural"),
      ) || filteredVoices[0];
  }

  if (targetVoice) utt.voice = targetVoice;
  utt.lang = lang;
  utt.rate = rate;
  utt.pitch = pitch;

  if (onEnd) utt.onend = onEnd;
  window.speechSynthesis.speak(utt);
};

// Sao lưu dữ liệu chung nguyên bản tại thời điểm nạp tệp
window.originalGeneralVocab = [...(window.vocabData || [])];
window.originalGeneralGrammar = [...(window.grammarData || [])];

// Hàm lấy dữ liệu từ vựng chung đã được xử lý
window.getGeneralVocabPool = function () {
  return window.vocabData || [];
};

// Hàm lấy dữ liệu ngữ pháp chung đã được xử lý
window.getGeneralGrammarPool = function () {
  return window.grammarData || [];
};

window.loadSharedData = function () {
  // Hàm lọc trùng lặp dựa trên khóa (korean/form) và chuẩn hóa NFC
  // Ưu tiên giữ lại bản ghi có ví dụ
  const getUniqueList = (list, key) => {
    const seen = new Map();
    // Danh sách đen các trợ từ/từ cực ngắn thường gặp không nên đưa vào kho chính
    const blacklist = new Set([
      "은",
      "는",
      "이",
      "가",
      "을",
      "를",
      "에",
      "의",
      "와",
      "과",
    ]);

    list.forEach((item) => {
      if (!item || !item[key]) return false;
      const val = item[key].normalize("NFC").trim().toLowerCase();
      if (blacklist.has(val) && list.length > 20) return; // Lọc bớt rác nếu kho đã đủ lớn

      const existing = seen.get(val);
      // Nếu chưa có, hoặc item mới có ví dụ mà item cũ không có -> ghi đè
      if (!existing || (!existing.example && item.example)) {
        seen.set(val, item);
      }
    });

    return Array.from(seen.values());
  };

  // Gộp tất cả các nguồn dữ liệu lại
  const allVocab = [
    ...(window.libraryVocabulary || []),
    ...(window.userVocabulary || []),
    ...(window.vocabData || []),
  ];

  const allGrammar = [
    ...(window.libraryGrammar || []),
    ...(window.userGrammar || []),
    ...(window.grammarData || []),
  ];

  // Thực hiện lọc trùng tự động
  window.vocabData = getUniqueList(allVocab, "korean");
  window.grammarData = getUniqueList(allGrammar, "form");

  console.log(
    `[Deduplication] Kho dữ liệu sạch: ${window.vocabData.length} từ vựng, ${window.grammarData.length} ngữ pháp.`,
  );
};

// Module: Basic AI Conversation
window.AIConversation = {
  scenarios: [
    {
      q: "안녕하세요? (Xin chào)",
      expected: ["안녕하세요", "안녕"],
      hint: "Hãy chào lại AI",
    },
    {
      q: "이름이 무엇입니까? (Tên bạn là gì?)",
      expected: ["이름", "이에요", "입니다"],
      hint: "Trả lời: 저는 [Tên]이에요",
    },
    {
      q: "어느 나라 사람이에요? (Bạn là người nước nào?)",
      expected: ["베트남", "사람"],
      hint: "Trả lời: 베트남 사람이에요",
    },
    {
      q: "밥을 먹었어요? (Bạn ăn cơm chưa?)",
      expected: ["네", "먹었어요", "아니요"],
      hint: "Trả lời: 네, 먹었어요",
    },
    {
      q: "한국어를 공부해요? (Bạn học tiếng Hàn phải không?)",
      expected: ["네", "공부해요"],
      hint: "Trả lời: 네, 공부해요",
    },
  ],
  currentStep: 0,

  render: function () {
    const body = document.querySelector("#tab-ai-practice");
    if (!body) return;

    window.loadSharedData?.();

    body.innerHTML = `
            <div style="padding: 20px; max-width: 600px; margin: 0 auto;">
                <div style="background: linear-gradient(135deg, #0f172a, #020617); border-radius: 32px; padding: 30px; border: 1px solid rgba(255,255,255,0.1); color: white;">
                    <h2 style="font-weight: 900; margin-bottom: 10px;">Luyện giao tiếp AI</h2>
                    <p style="color: #94a3b8; font-size: 0.9rem; margin-bottom: 30px;">Học cách phản xạ bằng giọng nói với các tình huống cơ bản.</p>
                    
                    <div id="convo-box" style="background: rgba(255,255,255,0.05); border-radius: 24px; padding: 25px; min-height: 200px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center;">
                        <div style="font-size: 1.5rem; font-weight: 800; color: #60a5fa; margin-bottom: 15px;" id="ai-question">Bấm nút bên dưới để bắt đầu</div>
                        <div id="user-transcript" style="font-style: italic; color: #94a3b8; margin-bottom: 20px;"></div>
                        <div id="convo-feedback"></div>
                    </div>

                    <div style="margin-top: 30px; display: flex; gap: 15px;">
                        <button id="btn-listen-ai" class="flashcard-btn-nav" style="flex: 1; background: #2563eb; border: none; color: white;">🔊 Nghe câu hỏi</button>
                        <button id="btn-reply-user" class="flashcard-btn-nav" style="flex: 1.5; background: #10b981; border: none; color: white;">🎤 Trả lời AI</button>
                    </div>
                    <button id="btn-next-convo" style="width: 100%; margin-top: 15px; background: none; border: 1px solid rgba(255,255,255,0.2); color: #94a3b8; padding: 10px; border-radius: 12px; cursor: pointer;">Chuyển tình huống khác ➔</button>
                </div>
            </div>
        `;

    this.bindEvents();
    this.loadNext();
  },

  loadNext: function () {
    const scenario =
      this.scenarios[Math.floor(Math.random() * this.scenarios.length)];
    this.currentScenario = scenario;
    document.getElementById("ai-question").textContent = scenario.q;
    document.getElementById("user-transcript").textContent =
      "Gợi ý: " + scenario.hint;
    document.getElementById("convo-feedback").innerHTML = "";
  },

  bindEvents: function () {
    document.getElementById("btn-listen-ai").onclick = () => {
      window.speak(this.currentScenario.q);
    };

    document.getElementById("btn-reply-user").onclick = () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SR();
      recognition.lang = "ko-KR";

      const transcriptEl = document.getElementById("user-transcript");
      transcriptEl.textContent = "Đang nghe...";

      recognition.start();
      recognition.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        transcriptEl.textContent = "Bạn nói: " + transcript;
        this.checkResponse(transcript);
      };
    };

    document.getElementById("btn-next-convo").onclick = () => this.loadNext();
  },

  checkResponse: function (transcript) {
    const feedbackEl = document.getElementById("convo-feedback");
    const isMatch = this.currentScenario.expected.some((word) =>
      transcript.toLowerCase().includes(word.toLowerCase()),
    );

    if (isMatch) {
      feedbackEl.innerHTML = `<span style="color: #10b981; font-weight: 800;">✓ Chính xác! AI đã hiểu bạn.</span>`;
      window.DinZ.sounds.correct.play().catch(() => {});
      if (typeof confetti === "function")
        confetti({ particleCount: 50, spread: 60 });
      setTimeout(() => this.loadNext(), 2500);
    } else {
      feedbackEl.innerHTML = `<span style="color: #ef4444; font-weight: 800;">😅 AI chưa hiểu lắm, hãy thử lại nhé!</span>`;
      window.DinZ.sounds.wrong.play().catch(() => {});
    }
  },
};

// Module: AI Pronunciation Practice
window.AIPronunciation = {
  isListening: false,
  recognition: null,

  init: function () {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      console.error("Trình duyệt không hỗ trợ Speech Recognition");
      return false;
    }
    this.recognition = new SR();
    this.recognition.lang = "ko-KR";
    this.recognition.interimResults = false;
    return true;
  },

  startPractice: function (targetText, onResult) {
    if (!this.recognition && !this.init()) {
      alert("Trình duyệt của bạn không hỗ trợ nhận diện giọng nói.");
      return;
    }

    if (this.isListening) return;
    this.isListening = true;

    // Hiển thị Modal UI (Dùng chung modal từ library.js nhưng logic mới)
    const modal = document.createElement("div");
    modal.className = "voice-compare-modal animate-slide-up";
    modal.innerHTML = `
            <div class="voice-modal-content">
                <div class="pulse-ring"></div>
                <h3 id="ai-status">Đang lắng nghe...</h3>
                <p>Hãy đọc: <strong style="color: #2563eb; font-size: 1.4rem;">${targetText}</strong></p>
                <div id="ai-result-area"></div>
                <button id="cancelAI" class="flashcard-btn-nav" style="margin-top: 20px; width:100%; justify-content:center;">Hủy bỏ</button>
            </div>
        `;
    document.body.appendChild(modal);

    this.recognition.start();

    this.recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      const score = Math.round(
        window.AIChecker.calculateSimilarity(targetText, transcript) * 100,
      );
      const { analysis, wrongWords } = window.AIChecker.analyzeErrors(
        targetText.trim(),
        transcript,
      );

      this.showFeedback(
        modal,
        targetText,
        transcript,
        score,
        analysis,
        wrongWords,
      );
      if (onResult) onResult(score);
    };

    this.recognition.onerror = (e) => {
      console.error(e);
      modal.remove();
      this.isListening = false;
    };

    document.getElementById("cancelAI").onclick = () => {
      this.recognition.stop();
      modal.remove();
      this.isListening = false;
    };
  },

  showFeedback: function (
    modal,
    target,
    transcript,
    score,
    analysis,
    wrongWords,
  ) {
    this.isListening = false;
    const { sounds } = window.DinZ;
    const isPass = score >= 75;

    // Phát âm thanh và hiệu ứng
    if (isPass) {
      sounds?.correct?.play().catch(() => {});
      if (typeof confetti === "function")
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.7 } });
    } else {
      sounds?.wrong?.play().catch(() => {});
      window.savePronunciationError?.(target, score, transcript);
    }

    const statusTitle = modal.querySelector("#ai-status");
    statusTitle.innerHTML = isPass
      ? "🎉 Tuyệt vời!"
      : "😅 Cố gắng thêm chút nữa";

    const feedbackHtml = analysis
      .map(
        (item) => `
            <span style="color: ${item.isCorrect ? "#10b981" : "#ef4444"}; background: ${item.isCorrect ? "rgba(16,185,129,0.1)" : "rgba(239,68,68,0.1)"}; padding: 2px 6px; border-radius: 8px; font-weight: 800; font-size: 1.3rem; margin-right: 5px; border-bottom: 3px solid ${item.isCorrect ? "#10b981" : "#ef4444"}66;">${item.word}</span>
        `,
      )
      .join("");

    const resultArea = modal.querySelector("#ai-result-area");
    resultArea.innerHTML = `
            <div style="margin-top: 20px; padding: 20px; background: #f8fafc; border-radius: 20px; text-align: left; border: 1px solid #e2e8f0;">
                <div style="font-size: 2.2rem; font-weight: 900; color: #1e293b; text-align:center; margin-bottom:15px;">${score}%</div>
                <div style="margin-bottom: 15px; line-height: 2;">${feedbackHtml}</div>
                <p style="font-size: 0.9rem; color: #64748b; margin-bottom: 10px; border-top: 1px solid #eee; padding-top: 10px;">🎤 Bạn đã nói: <span style="font-style: italic;">"${transcript || "..."}"</span></p>
                <div style="display: flex; gap: 10px;">
                    <button id="retryAI" class="btn-topik" style="flex: 1; margin: 0; padding: 12px; border-radius: 12px; font-weight: 800;">Thử lại</button>
                    <button id="closeAI" class="btn-topik" style="flex: 1; margin: 0; padding: 12px; border-radius: 12px; font-weight: 800; background: #64748b;">Đóng</button>
                </div>
            </div>
        `;

    modal.querySelector(".pulse-ring").style.display = "none";
    modal.querySelector("#cancelAI").style.display = "none";

    document.getElementById("retryAI").onclick = () => {
      modal.remove();
      this.startPractice(target);
    };
    document.getElementById("closeAI").onclick = () => modal.remove();
  },
};

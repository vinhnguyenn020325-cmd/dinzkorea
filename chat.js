// Module Chat AI Pro Max
window.bindChat = function () {
  const { $, $$, state, sounds } = window.DinZ;
  const form = $("#chatForm");
  const input = $("#chatInput");
  const voiceBtn = $("#voiceBtn");
  const stopBtn = $("#chatStopBtn");
  const clearBtn = $("#chatClearBtn");
  const exportBtn = $("#chatExportBtn");
  const messagesBox = $("#messages");
  const sessionMeta = $("#chatSessionMeta");
  let activeController = null;
  let stopTyping = false;

  window.ChatAI = window.ChatAI || {};
  window.ChatAI.stop = () => {
    stopTyping = true;
    if (activeController) activeController.abort();
    activeController = null;
    if (stopBtn) stopBtn.style.display = "none";
  };

  // Tạo khóa lưu trữ riêng biệt cho từng User
  const getStorageKey = () => {
    const userId = localStorage.getItem("dinz_user_id");
    return userId ? `dinz_chat_session_${userId}` : "dinz_chat_session_guest";
  };

  const updateMeta = () => {
    if (!sessionMeta || !messagesBox) return;
    const count = messagesBox.querySelectorAll(".message").length;
    sessionMeta.textContent = `${count} tin nhắn trong phiên này`;
  };

  const saveSession = () => {
    if (!messagesBox) return;
    const messages = [...messagesBox.querySelectorAll(".message")]
      .filter((item) => !item.classList.contains("thinking"))
      .map((item) => ({
        type: item.classList.contains("user") ? "user" : "ai",
        text: item.querySelector(".msg-text")?.innerHTML || "",
      }))
      .slice(-40);
    localStorage.setItem(getStorageKey(), JSON.stringify(messages));
    updateMeta();
  };

  const restoreSession = () => {
    if (!messagesBox) return;
    const raw = localStorage.getItem(getStorageKey());
    if (!raw) {
      updateMeta();
      return;
    }
    try {
      const messages = JSON.parse(raw);
      if (!Array.isArray(messages) || messages.length === 0) return;
      messagesBox.innerHTML = "";
      messages.slice(-40).forEach((msg) => {
        window.appendMessage(msg.type, msg.text, {
          trustedHtml: true,
          silent: true,
        });
      });
      updateMeta();
    } catch {
      localStorage.removeItem(getStorageKey());
    }
  };

  if (messagesBox) {
    const observer = new MutationObserver(() => {
      const isOldDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
      messagesBox.scrollTo({
        top: messagesBox.scrollHeight,
        behavior: isOldDevice ? "auto" : "smooth",
      });
      saveSession();
    });
    observer.observe(messagesBox, { childList: true, subtree: true });
  }

  restoreSession();

  $$(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.chatMode = btn.dataset.mode || "general";
      $$(".mode-btn").forEach((item) => {
        item.classList.toggle("active", item.dataset.mode === state.chatMode);
      });
    });
  });

  $$(".chat-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (!input) return;
      input.value = chip.dataset.prompt || "";
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      sounds.click.play().catch(() => {});
    });
  });

  clearBtn?.addEventListener("click", () => {
    if (!messagesBox) return;
    if (!confirm("Xóa hội thoại hiện tại?")) return;
    localStorage.removeItem(getStorageKey());
    messagesBox.innerHTML = "";
    window.appendMessage(
      "ai",
      "Đã mở phiên học mới. Bạn muốn luyện hội thoại, TOPIK hay hỏi sách trước?",
      { silent: true },
    );
    updateMeta();
  });

  exportBtn?.addEventListener("click", () => {
    if (!messagesBox) return;
    const text = [...messagesBox.querySelectorAll(".message")]
      .map((item) => {
        const who = item.classList.contains("user") ? "Bạn" : "AI";
        return `${who}: ${item.querySelector(".msg-text")?.textContent || ""}`;
      })
      .join("\n\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `dinz-chat-${new Date().toISOString().slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  });

  stopBtn?.addEventListener("click", () => window.ChatAI.stop());

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = input?.value.trim();
    if (!text || activeController) return;
    if (input) input.value = "";

    window.appendMessage("user", text);
    const thinkingEl = window.appendMessage(
      "ai thinking",
      "Đang tìm trong kho học và suy nghĩ...",
    );
    activeController = new AbortController();
    stopTyping = false;
    if (stopBtn) stopBtn.style.display = "flex";

    try {
      let context = "";

      if (window.OfflineAI && window.VectorStore) {
        const queryVector = await window.OfflineAI.getEmbedding(text);
        const matches = await window.VectorStore.search(queryVector, 4);
        if (matches && matches.length > 0) {
          context = matches
            .map((m) => `- Đoạn trích: "${m.text}" (Sách: ${m.fileName})`)
            .join("\n---\n");
        }
      }

      if (!context && window.RAGEngine) {
        context = (await window.RAGEngine.getResponse(text)) || "";
      }

      const selectedBook = localStorage.getItem("dinz_active_book");
      const bookHint = selectedBook ? `\n[ACTIVE_BOOK]: ${selectedBook}` : "";
      const prompt = context
        ? `[CONTEXT]: ${context}${bookHint}\n[USER]: ${text}`
        : `${text}${bookHint}`;

      const data = await window.fetchChat(
        prompt,
        state.chatMode,
        activeController.signal,
      );

      thinkingEl?.remove();
      await window.appendMessageWithTyping(
        "ai",
        data.reply || "Mình chưa tìm được câu trả lời phù hợp.",
        {
          shouldStop: () => stopTyping,
        },
      );

      if (data.collected && data.collected.length > 0) {
        data.collected.forEach((item) => {
          const isVocab = item.type === "vocab";
          const targetData = isVocab ? window.vocabData : window.grammarData;
          const key = isVocab ? "korean" : "form";
          const val = (item.korean || item.form || "").normalize("NFC").trim();

          if (!val) return;

          if (
            !targetData.find(
              (x) =>
                String(x[key] || "")
                  .normalize("NFC")
                  .trim()
                  .toLowerCase() === val.toLowerCase(),
            )
          ) {
            const newItem = isVocab
              ? {
                  korean: val,
                  vietnamese: item.vietnamese,
                  example: item.example,
                  exampleMeaning: item.exampleMeaning || "AI học từ hội thoại",
                  source: "AI Chat",
                }
              : {
                  form: val,
                  meaning: item.vietnamese,
                  example: item.example,
                  source: "AI Chat",
                };
            targetData.unshift(newItem);
          }
        });

        if (window.renderVocab) window.renderVocab(window.vocabData);
        if (window.renderGrammar) window.renderGrammar(window.grammarData);
      }

      state.studiedCount += 1;
      window.updateStats();
    } catch (err) {
      thinkingEl?.remove();
      if (err.name === "AbortError") {
        window.appendMessage("ai", "Đã dừng câu trả lời hiện tại.");
      } else {
        window.appendMessage(
          "ai",
          "Kết nối AI thất bại. Vui lòng thử lại hoặc hỏi ngắn hơn một chút.",
        );
      }
    } finally {
      activeController = null;
      stopTyping = false;
      if (stopBtn) stopBtn.style.display = "none";
    }
  });

  if (
    voiceBtn &&
    ("webkitSpeechRecognition" in window || "SpeechRecognition" in window)
  ) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recog = new SR();
    recog.lang = "ko-KR";
    voiceBtn.addEventListener("click", () => {
      if (voiceBtn.classList.contains("listening")) {
        try {
          recog.stop();
        } catch (e) {}
        voiceBtn.classList.remove("listening");
      } else {
        recog.start();
        voiceBtn.classList.add("listening");
        sounds.click.play().catch(() => {});
      }
    });
    recog.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      if (input) {
        input.value = transcript;
        form.dispatchEvent(new Event("submit"));
      }
      voiceBtn.classList.remove("listening");
    };
    recog.onerror = () => voiceBtn.classList.remove("listening");
    recog.onend = () => voiceBtn.classList.remove("listening");
  }
};

window.escapeChatHtml = function (value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

window.formatChatText = function (value) {
  const escaped = window.escapeChatHtml(value || "");
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\n{2,}/g, "</p><p>")
    .replace(/\n/g, "<br>");
};

window.appendMessage = function (type, text, options = {}) {
  const { $, sounds } = window.DinZ;
  const box = $("#messages");
  if (!box) return null;
  const message = document.createElement("div");
  message.className = `message ${type} animate-slide-up`;
  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = type.includes("user") ? "Bạn" : "AI";
  const body = document.createElement("div");
  body.className = "msg-body";

  const content = document.createElement("div");
  content.className = "msg-text";
  const html = options.trustedHtml
    ? String(text || "")
    : `<p>${window.formatChatText(text || "")}</p>`;
  content.innerHTML = html.replace(
    /<script\b[^>]*>([\s\S]*?)<\/script>/gim,
    "",
  );

  content.querySelectorAll(".chat-cmd").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const targetTab = link.dataset.target;
      if (targetTab) window.switchTab(targetTab);
      if (link.dataset.mode) {
        window.DinZ.state.chatMode = link.dataset.mode;
        const modeBtns = document.querySelectorAll(".mode-btn");
        modeBtns.forEach((b) =>
          b.classList.toggle("active", b.dataset.mode === link.dataset.mode),
        );
        window.switchTab("conversation");
      }
      sounds.click.play().catch(() => {});
    });
  });

  body.appendChild(content);
  if (type.includes("ai") && !type.includes("thinking")) {
    const speakBtn = document.createElement("button");
    speakBtn.className = "msg-speak";
    speakBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    speakBtn.addEventListener("click", () =>
      window.speak(content.textContent || ""),
    );
    body.appendChild(speakBtn);

    const micBtn = document.createElement("button");
    micBtn.className = "msg-speak";
    micBtn.style.marginLeft = "5px";
    micBtn.style.background = "rgba(16, 185, 129, 0.1)";
    micBtn.style.color = "#10b981";
    micBtn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line><line x1="8" y1="23" x2="16" y2="23"></line></svg>';
    micBtn.title = "Luyện phát âm câu này";
    micBtn.addEventListener("click", () =>
      window.startPronunciationCheck?.(content.textContent || ""),
    );
    body.appendChild(micBtn);
  }
  message.appendChild(avatar);
  message.appendChild(body);
  box.appendChild(message);
  return message;
};

window.appendMessageWithTyping = async function (type, fullText, options = {}) {
  const messageEl = window.appendMessage(type, "");
  const textContainer = messageEl.querySelector(".msg-text");
  let currentText = "";
  const words = String(fullText || "").split(" ");

  for (let word of words) {
    if (options.shouldStop?.()) break;
    currentText += word + " ";
    textContainer.innerHTML = `<p>${window.formatChatText(currentText.trim())}<span class="typing-cursor">|</span></p>`;
    await new Promise((r) => setTimeout(r, 18 + Math.random() * 24));
  }
  textContainer.innerHTML = `<p>${window.formatChatText(currentText.trim() || fullText)}</p>`;
  return messageEl;
};

window.fetchChat = async function (message, mode, signal) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, mode }),
    signal,
  });
  if (!res.ok) throw new Error("Network error");
  return await res.json();
};

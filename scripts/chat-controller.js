/**
 * chat-controller.js
 * Điều khiển logic Chat thông minh, tích hợp ngữ cảnh từ sách
 */

export const ChatController = {
  _activeContext: null,
  _isThinking: false,

  init() {
    const input = document.getElementById("chatInput");
    const btn = document.getElementById("btnSendMessage");

    input?.addEventListener("keypress", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    btn?.addEventListener("click", () => this.sendMessage());
  },

  setActiveContext(context) {
    this._activeContext = context;
    console.log("🎯 Chat Context updated:", context);
  },

  async sendMessage() {
    if (this._isThinking) return;
    const input = document.getElementById("chatInput");
    const text = input?.value.trim();
    if (!text) return;

    // Sử dụng hàm appendMessage toàn cục từ chat.js để có hiệu ứng đẹp
    if (window.appendMessage) window.appendMessage("user", text);
    else this.appendMessage("user", text);

    input.value = "";
    this._setLoading(true, "Đang truy xuất dữ liệu...");

    try {
      // Gửi kèm ngữ cảnh sách đang học nếu có
      const payload = {
        message: text,
        context: this._activeContext,
        learningData: {
          vocab: (window.vocabData || []).slice(0, 20),
          grammar: (window.grammarData || []).slice(0, 10),
        },
      };

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      // Sử dụng hiệu ứng gõ chữ nếu có
      if (window.appendMessageWithTyping) {
        await window.appendMessageWithTyping("assistant", data.reply || "...");
      } else {
        this.appendMessage(
          "assistant",
          data.reply || "Không tìm thấy kết quả phù hợp.",
        );
      }
    } catch (err) {
      const errorMsg = "❌ Lỗi hệ thống: " + err.message;
      if (window.appendMessage) window.appendMessage("assistant", errorMsg);
      else this.appendMessage("assistant", errorMsg);
    } finally {
      this._setLoading(false);
    }
  },

  appendMessage(role, text) {
    const container = document.getElementById("chatMessages");
    if (!container) return;

    const msg = document.createElement("div");
    msg.className = `chat-msg ${role === "user" ? "user-msg" : "assistant-msg"} animate-fade-in`;
    msg.innerHTML = `<div class="msg-content">${text.replace(/\n/g, "<br>")}</div>`;
    container.appendChild(msg);
    container.scrollTop = container.scrollHeight;
  },

  renderSuggestions(options) {
    const suggestArea = document.getElementById("chatSuggestions");
    if (!suggestArea) return;

    suggestArea.innerHTML = options
      .map(
        (opt) =>
          `<button class="chip-suggest" onclick="ChatController.quickSend('${opt}')">${opt}</button>`,
      )
      .join("");
  },

  quickSend(text) {
    const input = document.getElementById("chatInput");
    if (input) {
      input.value = text;
      this.sendMessage();
    }
  },

  _setLoading(loading, text = "Đang suy nghĩ...") {
    this._isThinking = loading;
    const loader = document.getElementById("chatLoadingIndicator");
    if (loader) {
      loader.style.display = loading ? "block" : "none";
      loader.textContent = text;
    }
  },
};

window.ChatController = ChatController;

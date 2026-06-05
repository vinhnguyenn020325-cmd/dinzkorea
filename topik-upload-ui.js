/**
 * topik-upload-ui.js
 * UI controller cho phần upload & parse đề TOPIK
 */

const TopikUploadUI = {
  _open: false,
  _parsedQuestions: [],

  toggle() {
    this._open = !this._open;
    const body = document.getElementById("topikUploadBody");
    const arrow = document.getElementById("topikPanelArrow");
    if (body) body.style.display = this._open ? "block" : "none";
    if (arrow) arrow.textContent = this._open ? "▲" : "▼";
  },

  init() {
    const input = document.getElementById("topikFileInput");
    if (input) {
      input.addEventListener("change", (e) => {
        const files = Array.from(e.target.files);
        if (files.length > 0) this.processFiles(files);
        input.value = "";
      });
    }
  },

  onDrop(event) {
    event.preventDefault();
    document.getElementById("topikDropZone")?.classList.remove("dragging");
    const files = Array.from(event.dataTransfer.files).filter((f) =>
      /\.(pdf|docx|txt|json|hwp|hwpx|png|jpg|jpeg|webp|mp3|wav|ogg|m4a)$/i.test(
        f.name,
      ),
    );
    if (files.length === 0) {
      TopikUI?.showToast?.(
        "⚠️ Chỉ hỗ trợ PDF, DOCX, TXT, JSON, HWP, định dạng ảnh và file nghe (MP3, WAV, ...)",
        "warning",
      );
      return;
    }
    this.processFiles(files);
  },

  async processFiles(files) {
    const level =
      document.getElementById("topikUploadLevel")?.value || "TOPIK I";
    this._parsedQuestions = [];
    this._showProgress(true, `Đang xử lý ${files.length} file...`);
    this._hidePreview();

    let total = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      this._setProgress(
        (i / files.length) * 70 + 10,
        `Đang nạp file: ${file.name}`,
      );
      try {
        let qs = [];
        let clientParsed = false;

        const ext = file.name.split(".").pop().toLowerCase();
        const isClientParseable = [
          "json",
          "txt",
          "pdf",
          "docx",
          "hwp",
          "hwpx",
        ].includes(ext);
        if (isClientParseable) {
          try {
            this._setProgress(
              (i / files.length) * 70 + 15,
              `Đang phân tích nhanh client-side: ${file.name}`,
            );
            const readResult = await SmartTopikParser.readFile(file);
            const text = readResult.text || "";
            if (text.trim().length > 150) {
              qs = SmartTopikParser.parse(text, file.name, level);
              if (qs && qs.length > 0) {
                clientParsed = true;
                console.log(
                  `⚡ [CLIENT-SIDE PARSER] Đã phân tích thành công ${qs.length} câu hỏi từ ${file.name}`,
                );
              }
            }
          } catch (clientErr) {
            console.warn(
              "Client-side parse failed, falling back to server:",
              clientErr,
            );
          }
        }

        if (!clientParsed) {
          this._setProgress(
            (i / files.length) * 70 + 20,
            `Đang gửi file ${file.name} lên máy chủ...`,
          );
          const formData = new FormData();
          formData.append("file", file);
          formData.append("type", "topik");
          formData.append("level", level);

          const response = await fetch("/api/parse-document", {
            method: "POST",
            body: formData,
          });

          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || "Không thể phân tích tài liệu.");
          }

          this._setProgress(
            (i / files.length) * 70 + 45,
            `Đang xử lý: ${file.name}`,
          );
          const resData = await response.json();
          qs = resData.data;
        }
        if (!Array.isArray(qs)) {
          if (qs && Array.isArray(qs.questions)) {
            qs = qs.questions;
          } else if (qs && Array.isArray(qs.data)) {
            qs = qs.data;
          } else {
            qs = [];
          }
        }

        // Bổ sung metadata cho các câu hỏi
        const roundMatch =
          file.name.match(/(\d+)(?:th|회|기|kỳ)/i) || file.name.match(/(\d+)/);
        const lvl = level
          .replace(/\s/g, "")
          .replace("I", "1")
          .replace("II", "2")
          .toUpperCase();
        let examKey;
        if (roundMatch) {
          const round = roundMatch[1].padStart(2, "0");
          examKey = `${lvl}_${round}`;
        } else {
          const safe = file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[^a-z0-9]/gi, "_")
            .substring(0, 15);
          examKey = `${lvl}_${safe}`;
        }

        qs = qs.map((q, idx) => ({
          id: `${examKey}_q${q.number || idx + 1}`,
          number: q.number || idx + 1,
          questionText: q.questionText || `Câu hỏi ${q.number || idx + 1}`,
          passage_text: q.passage_text || "",
          translation: q.translation || "",
          passage_translation: q.passage_translation || "",
          transcript: q.transcript || "",
          transcript_translation: q.transcript_translation || "",
          choices: q.choices || { A: "A", B: "B", C: "C", D: "D" },
          correct_answer: q.correct_answer || "A",
          section:
            q.section ||
            (q.questionText && q.questionText.includes("듣기")
              ? "listening"
              : "reading"),
          topik_level: level,
          exam_key: examKey,
          source_label: `📘 ${file.name}`,
          explanation: q.explanation || "",
          needs_review: !q.correct_answer,
          audio_path: q.audio_path || "",
          image: q.image || "",
        }));

        // Tự động dịch câu hỏi, bài đọc & văn bản nghe sang tiếng Việt
        const textsToTranslate = [];
        qs.forEach((q, idx) => {
          if (q.questionText && !q.questionText.startsWith("Câu hỏi")) {
            textsToTranslate.push({
              type: "q",
              index: idx,
              text: q.questionText,
            });
          }
          if (q.passage_text) {
            textsToTranslate.push({
              type: "p",
              index: idx,
              text: q.passage_text,
            });
          }
          if (q.transcript) {
            textsToTranslate.push({
              type: "t",
              index: idx,
              text: q.transcript,
            });
          }
        });

        if (textsToTranslate.length > 0) {
          this._setProgress(
            (i / files.length) * 70 + 55,
            `Đang dịch tự động câu hỏi & bài đọc...`,
          );
          try {
            const rawTexts = textsToTranslate.map((t) => t.text);
            const transRes = await fetch("/api/translate-words", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ words: rawTexts }),
            });
            if (transRes.ok) {
              const transData = await transRes.json();
              if (transData.success && Array.isArray(transData.translations)) {
                transData.translations.forEach((t, tIdx) => {
                  const info = textsToTranslate[tIdx];
                  if (info.type === "q") {
                    qs[info.index].translation = t.vietnamese;
                  } else if (info.type === "p") {
                    qs[info.index].passage_translation = t.vietnamese;
                  } else if (info.type === "t") {
                    qs[info.index].transcript_translation = t.vietnamese;
                  }
                });
              }
            }
          } catch (transErr) {
            console.warn("Tự động dịch câu hỏi thất bại:", transErr);
          }
        }

        this._parsedQuestions = this._parsedQuestions.concat(qs);
        total += qs.length;
      } catch (err) {
        TopikUI?.showToast?.(`❌ ${file.name}: ${err.message}`, "error");
      }
    }

    // Đối khớp đáp án tự động từ các file đáp án được upload trong cùng lô
    const realQuestions = this._parsedQuestions.filter(
      (q) => q.questionText && !q.questionText.includes("(cần nhập nội dung)"),
    );
    const answerKeys = this._parsedQuestions.filter(
      (q) =>
        q.questionText &&
        q.questionText.includes("(cần nhập nội dung)") &&
        q.correct_answer,
    );

    if (realQuestions.length > 0 && answerKeys.length > 0) {
      console.log(
        `Matching answers for ${realQuestions.length} questions using ${answerKeys.length} answer keys...`,
      );
      realQuestions.forEach((q) => {
        if (!q.correct_answer || q.needs_review) {
          const matchingKey = answerKeys.find((ak) => ak.number === q.number);
          if (matchingKey) {
            q.correct_answer = matchingKey.correct_answer;
            q.needs_review = false;
          }
        }
      });
      // Loại bỏ các câu hỏi giả từ file đáp án ra khỏi danh sách hiển thị
      this._parsedQuestions = realQuestions;
      total = this._parsedQuestions.length;
    }

    this._setProgress(100, `✅ Xong! Tìm thấy ${total} câu hỏi`);
    setTimeout(() => {
      this._showProgress(false);
      if (total > 0) {
        this._renderPreview(this._parsedQuestions);
      } else {
        TopikUI?.showToast?.(
          "⚠️ Không nhận dạng được câu hỏi. Thử định dạng khác.",
          "warning",
        );
      }
    }, 800);
  },

  _showProgress(show, label = "") {
    const el = document.getElementById("topikUploadProgress");
    const lbl = document.getElementById("topikProgressLabel");
    if (el) el.style.display = show ? "block" : "none";
    if (lbl && label) lbl.textContent = label;
    if (show) this._setProgress(5);
  },

  _setProgress(pct, label) {
    const fill = document.getElementById("topikProgressFill");
    const lbl = document.getElementById("topikProgressLabel");
    if (fill) fill.style.width = `${Math.min(pct, 100)}%`;
    if (lbl && label) lbl.textContent = label;
  },

  _renderPreview(questions) {
    const area = document.getElementById("topikPreviewArea");
    const list = document.getElementById("topikPreviewList");
    const count = document.getElementById("topikPreviewCount");
    if (!area || !list) return;

    count.textContent = questions.length;

    const withAns = questions.filter((q) => q.correct_answer).length;
    const needReview = questions.filter((q) => q.needs_review).length;

    list.innerHTML = `
      <div class="preview-stats-row">
        <span class="preview-badge green">✅ Có đáp án: ${withAns}</span>
        <span class="preview-badge orange">⚠️ Cần xem lại: ${needReview}</span>
      </div>
      ${questions
        .slice(0, 10)
        .map(
          (q, i) => `
        <div class="preview-q-item">
          <div class="preview-q-num">${q.number || i + 1}</div>
          <div class="preview-q-content">
            <div class="preview-q-text">${q.questionText?.substring(0, 120) || "(Không có nội dung)"}${q.questionText?.length > 120 ? "..." : ""}</div>
            <div class="preview-q-meta">
              ${Object.entries(q.choices || {})
                .map(
                  ([k, v]) =>
                    `<span class="preview-choice ${q.correct_answer === k ? "correct" : ""}">${k}. ${v?.substring(0, 30) || "?"}</span>`,
                )
                .join("")}
            </div>
            <div style="margin-top:4px; font-size:11px; color:var(--text-dim);">
              ${q.topik_level} · ${q.section === "listening" ? "🎧 Nghe" : "📖 Đọc"}
              ${q.correct_answer ? `· ✅ Đáp án: <strong>${q.correct_answer}</strong>` : "· ⚠️ Chưa có đáp án"}
            </div>
          </div>
        </div>
      `,
        )
        .join("")}
      ${questions.length > 10 ? `<p style="text-align:center; color:var(--text-muted); font-size:13px; margin-top:8px;">... và ${questions.length - 10} câu nữa</p>` : ""}
    `;

    area.style.display = "block";

    // Mở panel nếu đang đóng
    if (!this._open) this.toggle();
  },

  _hidePreview() {
    const area = document.getElementById("topikPreviewArea");
    if (area) area.style.display = "none";
  },

  clearPreview() {
    this._parsedQuestions = [];
    this._hidePreview();
    TopikUI?.showToast?.("Đã xóa dữ liệu tạm", "info");
  },

  async saveToServer() {
    if (!this._parsedQuestions.length) {
      TopikUI?.showToast?.("Không có câu hỏi để lưu", "warning");
      return;
    }
    try {
      const firstQ = this._parsedQuestions[0];
      const examKey = firstQ ? firstQ.exam_key : null;
      let examTitle = firstQ
        ? firstQ.source_label
          ? firstQ.source_label.replace(/^[📘📂]\s*/, "")
          : `Đề thi ${examKey}`
        : "Đề thi mới";

      // Tạo tiêu đề đẹp
      if (examKey) {
        const keyMatch = examKey.match(/TOPIK([12])_(\d+)/i);
        if (keyMatch) {
          const levelName = keyMatch[1] === "2" ? "II" : "I";
          const roundNum = parseInt(keyMatch[2]);
          examTitle = `Kỳ thi TOPIK ${levelName} - Kỳ ${roundNum}`;
        }
      }

      // Nếu có token user-layer thì lưu theo user, còn nếu chưa login thì lưu theo temp (chỉ mất các gì user tải)
      const token = localStorage.getItem("dinz_user_token");
      const userId = localStorage.getItem("dinz_user_id");

      // tempId theo sessionStorage
      let tempId = sessionStorage.getItem("dinz_temp_topik_id");
      if (!tempId) {
        tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem("dinz_temp_topik_id", tempId);
      }

      const url = token
        ? "/api/topik/save-questions/user"
        : "/api/topik/save-questions/temp";
      const headers = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({
          questions: this._parsedQuestions,
          tempId,
          userId: userId || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        TopikUI?.showToast?.(
          `✅ Đã lưu ${data.saved} câu! Tổng kho: ${data.total}`,
          "success",
        );
        this._hidePreview();
        this._parsedQuestions = [];

        // Reload danh sách đề thi đã tải lên
        if (
          window.TopikUI &&
          typeof window.TopikUI.loadUploadedExams === "function"
        ) {
          window.TopikUI.loadUploadedExams();
        }

        // Tự động làm đề thi vừa upload
        if (
          examKey &&
          window.TopikUI &&
          typeof window.TopikUI.startUploadedExamByKey === "function"
        ) {
          setTimeout(() => {
            window.TopikUI.startUploadedExamByKey(examKey, examTitle);
          }, 400);
        }
      } else {
        TopikUI?.showToast?.("❌ Lỗi lưu dữ liệu", "error");
      }
    } catch (e) {
      TopikUI?.showToast?.("❌ Không kết nối được server", "error");
    }
  },
};

if (typeof window !== "undefined") {
  window.TopikUploadUI = TopikUploadUI;
}

document.addEventListener("DOMContentLoaded", () => TopikUploadUI.init());

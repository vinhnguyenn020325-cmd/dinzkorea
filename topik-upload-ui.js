/**
 * topik-upload-ui.js
 * UI controller cho phần upload & parse đề TOPIK
 */

const TopikUploadUI = {
  _open: false,
  _parsedQuestions: [],
  _targetExamKey: null,
  _targetLevel: null,
  _targetTitle: null,
  _autoSave: false,

  // Phân tích sóng âm để bóc tách các câu hỏi nghe bằng Web Audio API (100% offline, client-side)
  async detectAudioSegments(file, progressCallback) {
    console.log("🎵 Bắt đầu giải mã file nghe và bóc tách khoảng lặng...");
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    if (progressCallback) progressCallback(5, "Đang đọc file âm thanh vào bộ nhớ...");
    const arrayBuffer = await file.arrayBuffer();
    
    if (progressCallback) progressCallback(20, "Đang giải mã dữ liệu âm thanh (có thể mất vài giây)...");
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    
    if (progressCallback) progressCallback(50, "Đang phân tích cường độ âm thanh và phát hiện ranh giới...");
    const sampleRate = audioBuffer.sampleRate;
    const data = audioBuffer.getChannelData(0); // Chỉ cần lấy 1 kênh để phân tích nhanh
    const segments = [];
    
    const windowSize = Math.floor(sampleRate * 0.1); // Cửa sổ phân tích 100ms
    const rmsValues = [];
    
    // Tính cường độ âm thanh RMS trên từng cửa sổ 100ms, nhảy cóc 10 mẫu để tối ưu hiệu năng 10 lần
    for (let i = 0; i < data.length; i += windowSize) {
      let sum = 0;
      const end = Math.min(i + windowSize, data.length);
      let count = 0;
      for (let j = i; j < end; j += 10) {
        sum += data[j] * data[j];
        count++;
      }
      const rms = Math.sqrt(sum / count);
      rmsValues.push({ time: i / sampleRate, rms });
    }
    
    const threshold = 0.012; // Cường độ RMS dưới ngưỡng này coi là khoảng lặng
    const minSilenceDuration = 1.6; // Khoảng lặng tối thiểu giữa các câu là 1.6s
    
    let isSounding = false;
    let startSec = 0;
    
    for (let idx = 0; idx < rmsValues.length; idx++) {
      const item = rmsValues[idx];
      const isSilence = item.rms < threshold;
      
      if (isSounding) {
        if (isSilence) {
          // Kiểm tra xem khoảng lặng kéo dài bao lâu tiếp theo
          let silenceDuration = 0;
          let sIdx = idx;
          while (sIdx < rmsValues.length && rmsValues[sIdx].rms < threshold) {
            silenceDuration = rmsValues[sIdx].time - item.time;
            sIdx++;
          }
          
          if (silenceDuration >= minSilenceDuration || idx === rmsValues.length - 1) {
            const endSec = item.time;
            if (endSec - startSec > 3) { // Phân đoạn nghe tối thiểu 3 giây
              segments.push({ start: startSec, end: endSec });
            }
            isSounding = false;
            // Nhảy nhanh qua khoảng lặng đã quét
            idx = sIdx - 1;
          }
        }
      } else {
        if (!isSilence) {
          startSec = item.time;
          isSounding = true;
        }
      }
    }
    
    console.log(`🎵 Đã tìm thấy ${segments.length} phân đoạn bài nghe!`);
    return segments;
  },

  // Khớp phân đoạn bài nghe vào từng câu hỏi nghe chuẩn TOPIK I và TOPIK II
  mapSegmentsToQuestions(segments, questions, level) {
    const isTopik2 = level === "TOPIK II" || (level && level.includes("2"));
    const listeningQs = questions.filter((q) => q.section === "listening").sort((a, b) => a.number - b.number);
    
    if (listeningQs.length === 0 || segments.length === 0) return;
    
    console.log(`🔗 Đối khớp ${segments.length} đoạn nghe vào ${listeningQs.length} câu hỏi (${level})`);
    
    // Nếu số phân đoạn bằng đúng số câu hỏi, map 1-1 trực tiếp
    if (segments.length === listeningQs.length) {
      listeningQs.forEach((q, idx) => {
        q.audio_start = segments[idx].start;
        q.audio_end = segments[idx].end;
      });
      return;
    }
    
    let segmentIdx = 0;
    
    if (isTopik2) {
      // TOPIK II: Câu 1-20 là đơn lẻ (1 câu 1 đoạn), câu 21-50 là nhóm đôi (2 câu chung 1 đoạn)
      for (let qNum = 1; qNum <= 50; qNum++) {
        if (segmentIdx >= segments.length) break;
        const seg = segments[segmentIdx];
        
        const q = listeningQs.find((x) => x.number === qNum);
        if (q) {
          q.audio_start = seg.start;
          q.audio_end = seg.end;
        }
        
        if (qNum >= 21) {
          if (qNum % 2 === 0) {
            segmentIdx++;
          }
        } else {
          segmentIdx++;
        }
      }
    } else {
      // TOPIK I: Câu 1-24 là đơn lẻ, câu 25-30 là nhóm đôi (Q25-26, Q27-28, Q29-30)
      for (let qNum = 1; qNum <= 30; qNum++) {
        if (segmentIdx >= segments.length) break;
        const seg = segments[segmentIdx];
        
        const q = listeningQs.find((x) => x.number === qNum);
        if (q) {
          q.audio_start = seg.start;
          q.audio_end = seg.end;
        }
        
        if (qNum >= 25) {
          if (qNum % 2 === 0) {
            segmentIdx++;
          }
        } else {
          segmentIdx++;
        }
      }
    }
    
    // Điền fallback cho các câu chưa map được
    listeningQs.forEach((q) => {
      if (q.audio_start === undefined || q.audio_start === null) {
        const seg = segments[Math.min(q.number - 1, segments.length - 1)];
        if (seg) {
          q.audio_start = seg.start;
          q.audio_end = seg.end;
        }
      }
    });
  },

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
    const level = this._targetLevel ||
      document.getElementById("topikUploadLevel")?.value || "TOPIK I";
    this._parsedQuestions = [];
    this._extractedVocab = [];
    this._extractedGrammar = [];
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
        
        // Chạy bóc tách khoảng lặng bài nghe tổng song song trên trình duyệt nếu là file audio
        let segments = [];
        const isAudio = ["mp3", "wav", "ogg", "m4a"].includes(ext);
        if (isAudio) {
          try {
            segments = await this.detectAudioSegments(file, (pct, msg) => {
              this._setProgress((i / files.length) * 70 + 20 + pct * 0.3, msg);
            });
          } catch (audioErr) {
            console.warn("Lỗi phân tích khoảng lặng file nghe:", audioErr);
          }
        }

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
                // Trích xuất từ vựng và ngữ pháp từ đề thi (Client-side)
                try {
                  if (window.SmartBookParser) {
                    const extracted = window.SmartBookParser.extract(text, file.name);
                    if (extracted.vocabulary && extracted.vocabulary.length > 0) {
                      this._extractedVocab = this._extractedVocab.concat(extracted.vocabulary);
                    }
                    if (extracted.grammar && extracted.grammar.length > 0) {
                      this._extractedGrammar = this._extractedGrammar.concat(extracted.grammar);
                    }
                  }
                } catch (e) {
                  console.warn("Client-side book parsing failed on TOPIK:", e);
                }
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
            // Save vocabulary and grammar from TOPIK server parsing response
            if (Array.isArray(qs.vocabulary)) {
              this._extractedVocab = this._extractedVocab.concat(qs.vocabulary);
            }
            if (Array.isArray(qs.grammar)) {
              this._extractedGrammar = this._extractedGrammar.concat(qs.grammar);
            }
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
        let examKey = this._targetExamKey;
        if (!examKey) {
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
          source_label: q.source_label || `📘 ${file.name}`,
          explanation: q.explanation || "",
          needs_review: !q.correct_answer,
          audio_path: q.audio_path || "",
          image: q.image || "",
        }));

        // Tải đề hiện có trên máy chủ và ghép nối/bóc tách nếu đang ở chế độ bổ sung (Nạp thêm)
        if (this._targetExamKey) {
          this._setProgress((i / files.length) * 70 + 60, "Đang hợp nhất dữ liệu vào đề thi hiện tại...");
          try {
            const token = localStorage.getItem("dinz_user_token");
            const tempId = sessionStorage.getItem("dinz_temp_topik_id");
            let fetchUrl = `/api/topik/full/${this._targetExamKey}`;
            const queryParams = [];
            if (tempId) queryParams.push(`tempId=${tempId}`);
            if (queryParams.length > 0) fetchUrl += `?${queryParams.join("&")}`;
            
            const headers = {};
            if (token) headers.Authorization = `Bearer ${token}`;
            
            const qRes = await fetch(fetchUrl, { headers });
            if (qRes.ok) {
              const qData = await qRes.json();
              const existingQs = qData.questions || [];
              
              if (existingQs.length > 0) {
                // Nếu là file nghe tổng và bóc tách được phân đoạn
                if (isAudio && segments.length > 0) {
                  const audioPath = qs[0]?.audio_path;
                  existingQs.forEach((eq) => {
                    if (eq.section === "listening") {
                      eq.audio_path = audioPath;
                    }
                  });
                  this.mapSegmentsToQuestions(segments, existingQs, level);
                }
                
                // Nếu là file đáp án hoặc file câu hỏi dummy
                if (qs.length > 0 && !isAudio) {
                  existingQs.forEach((eq) => {
                    const incomingQ = qs.find((ak) => ak.number === eq.number);
                    if (incomingQ) {
                      if (incomingQ.correct_answer) {
                        eq.correct_answer = incomingQ.correct_answer;
                        eq.needs_review = false;
                      }
                      if (incomingQ.choices) eq.choices = incomingQ.choices;
                      if (incomingQ.questionText && !incomingQ.questionText.includes("(cần nhập nội dung)")) {
                        eq.questionText = incomingQ.questionText;
                      }
                      if (incomingQ.passage_text) eq.passage_text = incomingQ.passage_text;
                      if (incomingQ.explanation) eq.explanation = incomingQ.explanation;
                    }
                  });
                }
                
                qs = existingQs;
              }
            }
          } catch (mergeErr) {
            console.error("Lỗi merge câu hỏi:", mergeErr);
          }
        }

        // Tự động dịch câu hỏi, bài đọc & văn bản nghe sang tiếng Việt
        const textsToTranslate = [];
        qs.forEach((q, idx) => {
          if (q.questionText && !q.questionText.startsWith("Câu hỏi") && !q.translation) {
            textsToTranslate.push({
              type: "q",
              index: idx,
              text: q.questionText,
            });
          }
          if (q.passage_text && !q.passage_translation) {
            textsToTranslate.push({
              type: "p",
              index: idx,
              text: q.passage_text,
            });
          }
          if (q.transcript && !q.transcript_translation) {
            textsToTranslate.push({
              type: "t",
              index: idx,
              text: q.transcript,
            });
          }
        });

        if (textsToTranslate.length > 0) {
          this._setProgress(
            (i / files.length) * 70 + 65,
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
    }

    // Tự động dịch các từ vựng trích xuất chưa có nghĩa tiếng Việt
    const pendingTranslate = (this._extractedVocab || []).filter(
      (v) => !v.vietnamese || v.vietnamese === "Chưa dịch",
    );
    if (pendingTranslate.length > 0) {
      this._setProgress(
        95,
        `Đang dịch tự động ${pendingTranslate.length} từ vựng...`,
      );
      try {
        const transRes = await fetch("/api/translate-words", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            words: pendingTranslate.map((v) => v.korean || v.word),
          }),
        });
        if (transRes.ok) {
          const transData = await transRes.json();
          if (transData.success && Array.isArray(transData.translations)) {
            transData.translations.forEach((t) => {
              const item = this._extractedVocab.find((v) => (v.korean || v.word) === t.korean);
              if (item) {
                item.vietnamese = t.vietnamese;
              }
            });
          }
        }
      } catch (transErr) {
        console.warn("Tự động dịch từ vựng trích xuất thất bại:", transErr);
      }
    }

    this._setProgress(100, `✅ Xong! Tìm thấy ${total} câu hỏi`);
    setTimeout(() => {
      this._showProgress(false);
      if (total > 0) {
        if (this._autoSave) {
          this.saveToServer();
        } else {
          this._renderPreview(this._parsedQuestions);
        }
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

    const vocabCount = this._extractedVocab ? this._extractedVocab.length : 0;
    const grammarCount = this._extractedGrammar ? this._extractedGrammar.length : 0;

    list.innerHTML = `
      <div class="preview-stats-row" style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px;">
        <span class="preview-badge green">✅ Có đáp án: ${withAns}</span>
        <span class="preview-badge orange">⚠️ Cần xem lại: ${needReview}</span>
        ${vocabCount > 0 ? `<span class="preview-badge blue" style="background: rgba(79, 142, 247, 0.15); color: var(--accent2);">📖 Từ vựng: ${vocabCount}</span>` : ""}
        ${grammarCount > 0 ? `<span class="preview-badge purple" style="background: rgba(168, 85, 247, 0.15); color: var(--accent3);">📝 Ngữ pháp: ${grammarCount}</span>` : ""}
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

        // Lưu từ vựng & ngữ pháp trích xuất từ đề thi
        if ((this._extractedVocab && this._extractedVocab.length > 0) || (this._extractedGrammar && this._extractedGrammar.length > 0)) {
          try {
            const vocabToMerge = this._extractedVocab || [];
            const grammarToMerge = this._extractedGrammar || [];
            
            // Gộp vào client-side state học tập
            if (window.BooksUI && typeof window.BooksUI._mergeIntoLearningData === "function") {
              window.BooksUI._mergeIntoLearningData(vocabToMerge, grammarToMerge, examTitle);
            }
            
            // Gửi lên server để lưu vào kho chung/riêng
            await fetch("/api/books/save-to-data", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                vocabulary: vocabToMerge,
                grammar: grammarToMerge,
                bookName: examTitle
              }),
            });
          } catch (saveErr) {
            console.warn("Lỗi lưu từ vựng/ngữ pháp trích xuất từ đề thi:", saveErr);
          }
        }

        // Reset lists
        this._extractedVocab = [];
        this._extractedGrammar = [];

        // Reset target fields
        this._targetExamKey = null;
        this._targetLevel = null;
        this._targetTitle = null;
        this._autoSave = false;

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

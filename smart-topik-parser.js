/**
 * smart-topik-parser.js
 * Parser thông minh cho đề TOPIK - hỗ trợ PDF, DOCX, TXT, JSON
 * Tự động nhận dạng câu hỏi, lựa chọn và đáp án
 */

const SmartTopikParser = {
  // ─── Đọc file theo định dạng ──────────────────────────────────────
  async readFile(file) {
    const ext = file.name.split(".").pop().toLowerCase();
    try {
      if (ext === "json") return { text: await file.text(), type: "json" };
      if (ext === "txt") return { text: await file.text(), type: "txt" };
      if (ext === "pdf") return { text: await this.readPDF(file), type: "pdf" };
      if (ext === "docx")
        return { text: await this.readDOCX(file), type: "docx" };
      if (["hwp", "hwpx"].includes(ext))
        return { text: await file.text(), type: "hwp" };
      throw new Error(`Định dạng .${ext} chưa được hỗ trợ`);
    } catch (e) {
      throw new Error(`Lỗi đọc file: ${e.message}`);
    }
  },

  async readPDF(file) {
    const pdfjsLib =
      typeof window !== "undefined" ? window["pdfjs-dist/build/pdf"] : null;
    if (!pdfjsLib && (typeof window === "undefined" || !window.pdfjsLib))
      throw new Error("PDF.js chưa được tải");
    const lib = (typeof window !== "undefined" && window.pdfjsLib) || pdfjsLib;
    lib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const ab = await file.arrayBuffer();
    const pdf = await lib.getDocument({ data: ab }).promise;
    let text = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const pageText = content.items.map((s) => s.str).join(" ");
      text += pageText + "\n";
    }
    return text;
  },

  async readDOCX(file) {
    if (!window.mammoth) throw new Error("Mammoth.js chưa được tải");
    const ab = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: ab });
    return result.value;
  },

  // ─── Parse thông minh ─────────────────────────────────────────────
  parse(rawText, fileName, level = "TOPIK I") {
    // Thử JSON trước
    try {
      const json = JSON.parse(rawText);
      if (Array.isArray(json) && json[0]?.questionText) return json;
    } catch {}

    // Chuẩn hóa văn bản
    const text = this._normalize(rawText); // Ensure normalization is applied at the start
    const lines = text.split("\n").filter((l) => l.trim());

    // Nhận dạng từng pattern
    let questions = [];
    const isAnswerSheet =
      /정답표|답안|answer[_\s-]*sheet|answer[_\s-]*key|dap[_\s-]*an|dapan|key|dap-an/i.test(fileName) ||
      /정답표|시험회차/i.test(text);
    if (isAnswerSheet) {
      questions = this._parseAnswerKeyFormat(text, fileName, level);
    }

    if (questions.length < 2)
      questions = this._parseKoreanFormat(lines, fileName, level);
    if (questions.length < 2)
      questions = this._parseNumberedFormat(lines, fileName, level);
    if (questions.length < 2)
      questions = this._parseTabFormat(text, fileName, level);
    if (questions.length < 2)
      questions = this._parseAnswerKeyFormat(text, fileName, level);

    // Tự động đối khớp Bảng đáp án từ văn bản
    const answersMap = this._extractAnswersFromText(text);
    if (Object.keys(answersMap).length > 0) {
      console.log(
        `🔑 Đã trích xuất được ${Object.keys(answersMap).length} đáp án tự động từ văn bản!`,
      );
      questions.forEach((q) => {
        if (answersMap[q.number]) {
          q.correct_answer = answersMap[q.number];
          q.needs_review = false;
        }
      });
    }

    return questions;
  },

  _normalize(text) {
    let normalized = text
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .replace(/\t/g, " ")
      .replace(/　/g, " ") // full-width space
      .replace(/\u200b/g, "") // zero-width space
      .trim();

    // Thay thế các lỗi chính tả OCR tiếng Hàn phổ biến
    normalized = normalized
      .replace(/윐/g, "점")
      .replace(/윀/g, "저")
      .replace(/씁화/g, "영화")
      .replace(/쓰기/g, "듣기") // Sửa lỗi OCR hay nhầm giữa 'đọc' và 'nghe' dựa trên ngữ cảnh câu hỏi
      .replace(/［/g, "[")
      .replace(/］/g, "]")
      .replace(/（/g, "(")
      .replace(/）/g, ")")
      .replace(/｛/g, "{")
      .replace(/｝/g, "}")
      .replace(/【/g, "[")
      .replace(/】/g, "]")
      .replace(/수씁/g, "수영")
      .replace(/지괈/g, "지금")
      .replace(/조괈/g, "조금")
      .replace(/소괈/g, "소금")
      .replace(/동위/g, "동전")
      .replace(/씈뻐/g, "예뻐")
      .replace(/씈쁩/g, "예쁩")
      .replace(/씈쁜/g, "예쁜")
      .replace(/씈쁘/g, "예쁘")
      .replace(/씈/g, "예")
      .replace(/묏/g, "및")
      .replace(/일쬍/g, "일찍")
      .replace(/특괉/g, "특급")
      .replace(/딐/g, "또")
      .replace(/위통/g, "전통")
      .replace(/직윑/g, "직접")
      .replace(/뜇/g, "렇")
      .replace(/계윈/g, "계절")
      .replace(/윁/g, "적")
      .replace(/넄/g, "누")
      .replace(/씆에/g, "옆에")
      .replace(/커피섍/g, "커피숍")
      .replace(/서윐/g, "서점")
      // Thay thế theo ngữ cảnh cụm từ
      .replace(/이\s*관의/g, "이 글의")
      .replace(/관의\s*내용/g, "글의 내용")
      .replace(/이\s*관을/g, "이 글을")
      .replace(/오위에/g, "오후에")
      .replace(/할\s*수\s*있슴/g, "할 수 있음")
      .replace(/합니디/g, "합니다")
      .replace(/있습니디/g, "있습니다")
      .replace(/겠습니디/g, "겠습니다")
      .replace(/입니디/g, "입니다")
      .replace(/것입니디/g, "것입니다")
      .replace(/그릏/g, "그렇")
      .replace(/달\s*위에/g, "달 후에")
      .replace(/기\s*위에/g, "기 위해")
      .replace(/하지만\s*위에는/g, "하지만 옛날에는");

    return normalized;
  },

  // Format 1: Câu hỏi kiểu TOPIK chuẩn (Korean MCQ)
  _parseKoreanFormat(lines, fileName, level) {
    const questions = [];
    const examKey = this._makeExamKey(fileName, level);
    let i = 0;
    let currentPassage = "";
    let examStarted = false;

    while (i < lines.length) {
      const line = lines[i].trim();

      // Kiểm tra xem đã bắt đầu đề thi chưa (bỏ qua trang bìa/chỉ dẫn chung)
      if (
        line.includes("※") ||
        line.includes("<보기>") ||
        line.includes("[보기]") ||
        /듣기\s*\(?\d+번/.test(line) ||
        /읽기\s*\(?\d+번/.test(line)
      ) {
        examStarted = true;
      }

      // 1. Nhận diện đoạn văn chung (※ [1~2] hoặc <보기> đứng trước câu hỏi)
      if (
        line.startsWith("※") ||
        line.includes("<보기>") ||
        line.includes("[보기]")
      ) {
        currentPassage = line.replace(/<보기>|\[보기\]/g, "").trim();
        // Thu thập các dòng tiếp theo làm đoạn văn cho đến khi gặp câu hỏi hoặc lựa chọn
        let nextJ = i + 1;
        while (nextJ < lines.length) {
          const nextL = lines[nextJ].trim();
          if (
            /^(?:※\s*)?[\[（(]?\d{1,2}\b[\]）).]/.test(nextL) ||
            /^(?:[①②③④]|[1-4][)\.]|[（(][1-4][）)])/.test(nextL)
          ) {
            break;
          }
          currentPassage += "\n" + nextL;
          nextJ++;
        }
        i = nextJ - 1;
        i++;
        continue;
      }

      if (!examStarted) {
        i++;
        continue;
      }

      // Nhận dạng đầu câu hỏi: [1] hoặc 1. hoặc ※ [1~2] (dùng \b để tránh lỗi backtracking, hỗ trợ câu ngắn/rỗng)
      const qMatch = line.match(
        /^(?:※\s*)?[\[（(]?(\d{1,2})\b[\]）).]?\s*(.*)/,
      );
      if (!qMatch || parseInt(qMatch[1]) > 70) {
        i++;
        continue;
      }

      const num = parseInt(qMatch[1]);
      let questionText = qMatch[2];
      const choices = {};
      let qPassage = "";
      let correctAnswer = null;
      let foundChoices = 0;

      // Trích xuất lựa chọn ngay trên dòng câu hỏi nếu có (ví dụ: "17.① 여자는 돈을 찾았습니다.")
      const qChoiceMatches = Array.from(
        questionText.matchAll(
          /(?:[①②③④❶❷❸❹]|[1-4]\)|[（(][1-4][）)])\s*([^\n①②③④❶❷❸❹]*?)(?=\s*(?:[①②③④❶❷❸❹]|[1-4]\)|[（(][1-4][）)]|$))/g,
        ),
      );
      if (qChoiceMatches.length > 0) {
        qChoiceMatches.forEach((cm) => {
          const rawMarker = cm[0];
          const symMatch = rawMarker.match(/([①②③④❶❷❸❹]|[1-4])/);
          if (symMatch) {
            const sym = symMatch[1];
            const key = {
              "①": "A",
              "❶": "A",
              "②": "B",
              "❷": "B",
              "③": "C",
              "❸": "C",
              "④": "D",
              "❹": "D",
              1: "A",
              2: "B",
              3: "C",
              4: "D",
            }[sym];
            if (key) {
              choices[key] = cm[1].trim();
              foundChoices = Object.keys(choices).length;
            }
          }
          // Xóa lựa chọn khỏi questionText
          questionText = questionText.replace(rawMarker, "");
        });
        questionText = questionText.trim();
      }

      // 2. Thu thập câu hỏi & các dòng lựa chọn/đoạn văn tiếp theo
      let j = i + 1;

      while (j < lines.length && foundChoices < 4) {
        // Giới hạn khoảng cách dòng quét (tối đa 6 dòng từ tiêu đề câu hỏi)
        if (j > i + 6 && foundChoices < 2) {
          break;
        }

        const cl = lines[j].trim();

        // Nếu gặp câu hỏi tiếp theo, ta dừng lại ngay lập tức để tránh trôi dòng
        const nextQMatch = cl.match(/^(?:※\s*)?[\[（(]?(\d{1,2})\b[\]）).]/);
        if (nextQMatch) {
          const nextNum = parseInt(nextQMatch[1]);
          if (nextNum > num) {
            break;
          }
        }

        // Nếu gặp một đoạn văn/보기 mới trước khi tìm thấy lựa chọn, dừng lại để tránh trôi dòng
        if (
          foundChoices === 0 &&
          (cl.startsWith("※") || cl.includes("<보기>") || cl.includes("[보기]"))
        ) {
          break;
        }

        // Nhận diện <보기> nằm bên trong câu hỏi
        if (cl.includes("<보기>") || cl.includes("[보기]")) {
          qPassage = cl.replace(/<보기>|\[보기\]/g, "").trim();
          let nextK = j + 1;
          while (nextK < lines.length) {
            const nextKL = lines[nextK].trim();
            if (
              /^(?:[①②③④❶❷❸❹]|[1-4]\)|[（(][1-4][）)])/.test(nextKL) ||
              /^(?:※\s*)?[\[（(]?(\d{1,2})\b[\]）).]/.test(nextKL)
            ) {
              break;
            }
            qPassage += "\n" + nextKL;
            nextK++;
          }
          j = nextK - 1;
        } else {
          // Trích xuất lựa chọn bằng regex matchAll (cho phép lựa chọn rỗng)
          const choiceMatches = Array.from(
            cl.matchAll(
              /(?:[①②③④❶❷❸❹]|[1-4]\)|[（(][1-4][）)])\s*([^\n①②③④❶❷❸❹]*?)(?=\s*(?:[①②③④❶❷❸❹]|[1-4]\)|[（(][1-4][）)]|$))/g,
            ),
          );
          if (choiceMatches.length > 0) {
            choiceMatches.forEach((cm) => {
              const rawMarker = cm[0];
              const symMatch = rawMarker.match(/([①②③④❶❷❸❹]|[1-4])/);
              if (symMatch) {
                const sym = symMatch[1];
                const key = {
                  "①": "A",
                  "❶": "A",
                  "②": "B",
                  "❷": "B",
                  "③": "C",
                  "❸": "C",
                  "④": "D",
                  "❹": "D",
                  1: "A",
                  2: "B",
                  3: "C",
                  4: "D",
                }[sym];
                if (key) {
                  choices[key] = cm[1].trim();
                  foundChoices = Object.keys(choices).length;
                }
              }
            });
          } else if (foundChoices === 0) {
            // Dòng phụ nối tiếp của câu hỏi
            if (!questionText) {
              questionText = cl;
            } else {
              const isNewLineDialogue =
                cl.includes(":") ||
                cl.startsWith("남자") ||
                cl.startsWith("여자") ||
                cl.startsWith("남 ") ||
                cl.startsWith("여 ");
              if (isNewLineDialogue) {
                questionText += "\n" + cl;
              } else {
                questionText += " " + cl;
              }
            }
          }
        }
        j++;
      }

      // Tìm đáp án trong dòng kề (dạng: 정답: 3 hoặc Answer: C)
      const answerLine = lines[j]?.trim() || "";
      const ansMatch = answerLine.match(
        /정답[:\s]+([1-4])|[Aa]nswer[:\s]+([ABCD])/,
      );
      if (ansMatch) {
        const raw = ansMatch[1] || ansMatch[2];
        correctAnswer = isNaN(raw)
          ? raw
          : ["A", "B", "C", "D"][parseInt(raw) - 1];
        j++;
      }

      const isDialogue =
        questionText &&
        (questionText.includes(":") ||
          questionText.includes("남자") ||
          questionText.includes("여자") ||
          questionText.includes("대화"));
      if (foundChoices >= 2 || isDialogue) {
        // Làm sạch point values như (4점), (3점)
        let cleanedQText = (questionText || "")
          .replace(/^\(\d{1,2}\s*점\)\s*/gi, "")
          .replace(/\s*\(\d{1,2}\s*점\)$/gi, "")
          .trim();
        if (cleanedQText.match(/^\(\d{1,2}\s*점\)$/i) || !cleanedQText) {
          cleanedQText = "Nghe và chọn đáp án đúng";
        }

        let cleanedPassage = (qPassage || currentPassage || "")
          .replace(/\s*\(각\s*\d{1,2}\s*점\)$/gi, "")
          .trim();

        // Điền lựa chọn trống thành nhãn mặc định nếu cần
        ["A", "B", "C", "D"].forEach((lbl) => {
          if (!choices[lbl]) {
            choices[lbl] = `Lựa chọn ${lbl}`;
          }
        });

        questions.push({
          id: `${examKey}_q${num}_${Date.now()}`,
          number: num,
          questionText: cleanedQText,
          passage_text: cleanedPassage,
          choices,
          correct_answer: correctAnswer,
          section: this._guessSection(
            cleanedQText + cleanedPassage,
            num,
            level,
          ),
          topik_level: level,
          exam_key: examKey,
          source_label: `📘 ${fileName}`,
          needs_review: !correctAnswer,
          explanation: "",
        });
        i = j - 1;
      }
      i++;
    }
    return questions;
  },

  // Format 2: Số thứ tự đơn giản + lựa chọn chữ cái
  _parseNumberedFormat(lines, fileName, level) {
    const questions = [];
    const examKey = this._makeExamKey(fileName, level);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const qMatch = line.match(/^(\d{1,2})\.\s+(.+)/);
      if (!qMatch || parseInt(qMatch[1]) > 70) continue;

      const num = parseInt(qMatch[1]);
      const questionText = qMatch[2];
      const choices = {};
      let correctAnswer = null;
      let j = i + 1;

      const letters = ["A", "B", "C", "D"];
      letters.forEach((lt) => {
        if (j < lines.length) {
          const cl = lines[j].trim();
          if (/^[A-Da-d][).]\s/.test(cl)) {
            choices[lt] = cl.replace(/^[A-Da-d][).\s]+/, "").trim();
            j++;
          }
        }
      });

      // Dòng đáp án
      if (j < lines.length) {
        const aLine = lines[j].trim();
        const am = aLine.match(/^(?:Đáp án|Answer|정답)[:\s]*([A-D1-4])/i);
        if (am) {
          correctAnswer = isNaN(am[1])
            ? am[1].toUpperCase()
            : ["A", "B", "C", "D"][parseInt(am[1]) - 1];
        }
      }

      if (Object.keys(choices).length >= 2) {
        questions.push({
          id: `${examKey}_q${num}_${Date.now()}`,
          number: num,
          questionText,
          passage_text: "",
          choices,
          correct_answer: correctAnswer,
          section: this._guessSection(questionText, num, level),
          topik_level: level,
          exam_key: examKey,
          source_label: `📘 ${fileName}`,
          needs_review: !correctAnswer,
        });
        i = j - 1;
      }
    }
    return questions;
  },

  // Format 3: Pipe-separated (Q | A | B | C | D | Answer)
  _parseTabFormat(text, fileName, level) {
    const questions = [];
    const examKey = this._makeExamKey(fileName, level);
    const lines = text.split("\n").filter((l) => l.includes("|") && l.trim());

    lines.forEach((line, idx) => {
      const parts = line.split("|").map((p) => p.trim());
      if (parts.length < 3) return;
      const [q, a, b, c, d, ans] = parts;
      if (!q || q.length < 3) return;
      const ansMap = { 1: "A", 2: "B", 3: "C", 4: "D" };
      const correct = ans ? ansMap[ans] || ans.toUpperCase() : null;
      questions.push({
        id: `${examKey}_q${idx + 1}_${Date.now()}`,
        number: idx + 1,
        questionText: q,
        passage_text: "",
        choices: { A: a, B: b, C: c || "", D: d || "" },
        correct_answer: correct,
        section: this._guessSection("", idx + 1, level),
        topik_level: level,
        exam_key: examKey,
        source_label: `📘 ${fileName}`,
        needs_review: !correct,
      });
    });
    return questions;
  },

  // Format 4: Bảng đáp án riêng (1-3 2-1 3-4 ...)
  _parseAnswerKeyFormat(text, fileName, level) {
    const answers = this._extractAnswersFromText(text);
    if (Object.keys(answers).length === 0) return [];

    return Object.entries(answers).map(([num, ans]) => ({
      id: `${this._makeExamKey(fileName, level)}_q${num}_${Date.now()}`,
      number: parseInt(num),
      questionText: `Câu ${num} (cần nhập nội dung)`,
      passage_text: "",
      choices: {
        A: "Lựa chọn A",
        B: "Lựa chọn B",
        C: "Lựa chọn C",
        D: "Lựa chọn D",
      },
      correct_answer: ans,
      section: this._guessSection("", parseInt(num), level),
      topik_level: level,
      exam_key: this._makeExamKey(fileName, level),
      source_label: `📘 ${fileName}`,
      needs_review: false,
    }));
  },

  _guessSection(text, num, level) {
    if (num !== undefined && num !== null) {
      const isTopik2 = level === "TOPIK II" || (level && level.includes("2"));
      if (isTopik2) {
        if (num <= 50) return "listening";
        if (num >= 51 && num <= 100) return "reading";
      } else {
        // TOPIK I
        if (num <= 30) return "listening";
        if (num > 30) return "reading";
      }
    }
    const t = (text || "").toLowerCase();
    if (t.includes("듣기") || t.includes("nghe") || t.includes("listen"))
      return "listening";
    if (t.includes("쓰기") || t.includes("viết") || t.includes("write"))
      return "writing";
    return "reading";
  },

  _makeExamKey(fileName, level) {
    const safe = fileName
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-z0-9]/gi, "_")
      .substring(0, 20);
    const lvl = level.replace(/\s/g, "").toUpperCase();
    return `${lvl}_${safe}`;
  },

  _extractAnswersFromText(text) {
    const answers = {};
    const aMap = {
      1: "A",
      "①": "A",
      "❶": "A",
      2: "B",
      "②": "B",
      "❷": "B",
      3: "C",
      "③": "C",
      "❸": "C",
      4: "D",
      "④": "D",
      "❹": "D",
    };

    const lines = text
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l);

    // 1. Phân tích phần Nghe (Câu 1 - 30)
    const tokens = text
      .replace(/[-.]/g, " ")
      .split(/\s+/)
      .filter((t) => t.trim());
    for (let idx = 0; idx < tokens.length - 1; idx++) {
      const token = tokens[idx];
      const nextToken = tokens[idx + 1];

      const num = parseInt(token);
      if (!isNaN(num) && num >= 1 && num <= 100) {
        const ansMatch = nextToken.match(/^([①②③④❶❷❸❹1-4])/);
        if (ansMatch) {
          answers[num] = aMap[ansMatch[1]] || ansMatch[1];
        }
      }
    }

    // 2. Phân tích phần Đọc (Câu 31 - 70)
    const readingLines = lines.filter((line) => /^\d{7,8}$/.test(line));
    if (readingLines.length === 20) {
      readingLines.forEach((line, rIdx) => {
        const r = rIdx + 1; // 1 to 20
        const leftNum = 30 + r; // 31 to 50
        const rightNum = 50 + r; // 51 to 70

        const leftAns = line[r < 10 ? 1 : 2];
        const rightAns = line[line.length - 2];

        answers[leftNum] =
          ["A", "B", "C", "D"][parseInt(leftAns) - 1] || leftAns;
        answers[rightNum] =
          ["A", "B", "C", "D"][parseInt(rightAns) - 1] || rightAns;
      });
    }

    // 3. Các Pattern dòng đơn dự phòng khác như 1-①, 1. ③, 1번 ③
    const p1 = text.matchAll(
      /(\d{1,3})\s*번\s*(?:정답)?[:\s]*([1-4①②③④❶❷❸❹])/gi,
    );
    for (const m of p1) {
      answers[parseInt(m[1])] = aMap[m[2]] || m[2];
    }

    const p2 = text.matchAll(
      /(?:\s|^)(\d{1,3})\s*[-.]\s*([1-4①②③④❶❷❸❹])(?:\s|$)/g,
    );
    for (const m of p2) {
      answers[parseInt(m[1])] = aMap[m[2]] || m[2];
    }

    const p3 = text.matchAll(/(?:\s|^)(\d{1,3})\s*[:\.]?\s*\(([1-4])\)/g);
    for (const m of p3) {
      answers[parseInt(m[1])] = aMap[m[2]] || m[2];
    }

    return answers;
  },
};

if (typeof window !== "undefined") {
  window.SmartTopikParser = SmartTopikParser;
} else if (typeof global !== "undefined") {
  global.SmartTopikParser = SmartTopikParser;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = SmartTopikParser;
}

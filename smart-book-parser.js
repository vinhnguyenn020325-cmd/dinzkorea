/**
 * smart-book-parser.js
 * Trích xuất từ vựng & ngữ pháp tiếng Hàn thông minh từ sách/tài liệu
 * Hỗ trợ: PDF, DOCX, TXT, EPUB
 */

const SmartBookParser = {
  // ─── Đọc file ─────────────────────────────────────────────────────
  async readFile(file) {
    const ext = file.name.split(".").pop().toLowerCase();
    if (ext === "txt") return await file.text();
    if (ext === "pdf") return await this._readPDF(file);
    if (ext === "docx") return await this._readDOCX(file);
    if (ext === "epub") return await this._readEPUB(file);
    if (ext === "hwp") return await file.text(); // fallback
    throw new Error(`Định dạng .${ext} chưa được hỗ trợ`);
  },

  async _readPDF(file) {
    const lib = typeof window !== "undefined" ? window.pdfjsLib : null;
    if (!lib) throw new Error("PDF.js chưa được tải");
    lib.GlobalWorkerOptions.workerSrc =
      "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const ab = await file.arrayBuffer();
    const pdf = await lib.getDocument({ data: ab }).promise;
    let text = "";
    for (let i = 1; i <= Math.min(pdf.numPages, 200); i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((s) => s.str).join(" ") + "\n";
    }
    return text;
  },

  async _readDOCX(file) {
    if (!window.mammoth) throw new Error("Mammoth.js chưa được tải");
    const ab = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: ab });
    return result.value;
  },

  async _readEPUB(file) {
    if (!window.ePub) throw new Error("ePub.js chưa được tải");
    const ab = await file.arrayBuffer();
    const book = ePub(ab);
    await book.ready;
    let text = "";
    const spine = book.spine;
    for (const item of spine.items.slice(0, 50)) {
      try {
        const doc = await book.load(item.href);
        text += (doc.body?.textContent || "") + "\n";
      } catch {}
    }
    return text;
  },

  // ─── Trích xuất chính ─────────────────────────────────────────────
  extract(rawText, fileName) {
    const vocabulary = [];
    const grammar = [];
    const seen = new Set();

    const lines = this._normalize(rawText)
      .split("\n")
      .filter((l) => l.trim().length > 0);

    for (const line of lines) {
      // Trích từ vựng theo định dạng có sẵn (korean : vietnamese)
      const vocabItems = this._extractVocab(line);
      for (const item of vocabItems) {
        const key = item.korean;
        if (!seen.has(key) && key.length >= 2) {
          seen.add(key);
          vocabulary.push({ ...item, source: fileName });
        }
      }

      // Trích ngữ pháp theo định dạng có sẵn
      const grammarItems = this._extractGrammar(line);
      for (const item of grammarItems) {
        const key = item.pattern;
        if (!seen.has(key)) {
          seen.add(key);
          grammar.push({ ...item, source: fileName });
        }
      }
    }

    // NÂNG CẤP: Nếu sách/tài liệu là văn bản thuần Hàn Quốc (ít cặp từ vựng định dạng sẵn)
    if (vocabulary.length < 5) {
      console.log(
        "📝 Khởi động chế độ trích xuất tự động từ văn bản thuần Hàn...",
      );
      const wordCounts = {};
      const words = rawText.match(/[가-힣]{2,6}/g) || [];

      // Lọc bỏ các trợ từ và từ chức năng cực kỳ phổ biến
      const stopWords = new Set([
        "하다",
        "있다",
        "없다",
        "것이",
        "것을",
        "것은",
        "그것",
        "이것",
        "저것",
        "대해", // Corrected typo
        "대한",
        "통해", // Corrected typo
        "위해",
        "때문",
        "의해",
        "따라",
        "함께",
        "다른",
        "모든",
        "가장",
        "매우", // Corrected typo
        "아주",
        "의해",
        "그리고",
        "하지만",
        "그래서",
        "그러나",
        "또한",
        "때문에",
        "하는",
        "있는",
        "없는",
        "이러한",
        "그렇게",
        "이다",
        "된다",
        "아니다",
        "대해서",
        "의해서",
        "때문에",
        "통해서",
      ]);

      words.forEach((w) => {
        if (stopWords.has(w)) return;
        wordCounts[w] = (wordCounts[w] || 0) + 1;
      });

      // Lấy danh sách 40 từ xuất hiện nhiều nhất
      const sortedWords = Object.entries(wordCounts)
        .filter(
          ([word, count]) =>
            count >= 2 &&
            word.length >= 2 &&
            !/^(을|를|이|가|은|는|에|의|로)$/.test(word),
        )
        .sort((a, b) => b[1] - a[1])
        .slice(0, 40)
        .map(([word]) => word);

      sortedWords.forEach((w) => {
        if (!seen.has(w)) {
          seen.add(w);

          // Tìm câu ví dụ thực tế chứa từ này trong văn bản
          const sentenceMatch = rawText.match(
            new RegExp(`[^.?!]*${w}[^.?!]*[.?!]`, "u"),
          );
          const example = sentenceMatch
            ? sentenceMatch[0].trim().substring(0, 150)
            : "";

          vocabulary.push({
            korean: w,
            vietnamese: "Chưa dịch",
            example_ko: example,
            example_vi: "",
            source: fileName,
          });
        }
      });
    }

    // NÂNG CẤP: Quét ngữ pháp tự động bằng cách so khớp với danh sách mẫu ngữ pháp hệ thống
    const knownGrammars =
      (typeof window !== "undefined" && window.grammarData) || [];
    if (knownGrammars.length > 0 && grammar.length < 5) {
      knownGrammars.forEach((g) => {
        const cleanPat = g.form
          .replace(/^[~-]/, "")
          .replace(/\(으\)/g, "[으]?");
        try {
          // Sử dụng boundary \b để tránh khớp một phần từ
          const regex = new RegExp(
            `\\b${cleanPat.replace(/[-\/]/g, "[-/]?")}\\b`,
          );
          if (regex.test(rawText)) {
            const key = g.form;
            if (!seen.has(key)) {
              seen.add(key);
              grammar.push({
                pattern: g.form,
                korean: g.form,
                vietnamese: g.meaning,
                example_ko: g.example || "",
                example_vi: g.vietnamese || "",
                level: g.level || "Trung cấp",
                source: fileName,
              });
            }
          }
        } catch (e) {}
      });
    }

    return { vocabulary, grammar };
  },

  // ─── Trích từ vựng từ 1 dòng ─────────────────────────────────────
  _extractVocab(line) {
    const results = [];

    // Pattern 1: 한국어 : nghĩa hoặc 한국어 - nghĩa hoặc 한국어 = nghĩa hoặc 한국어 / nghĩa
    const p1 = line.match(
      /([가-힣\s]{2,30})\s*[:=\-\/]\s*([^\n:=\-\/]{2,100})/g, // Tăng độ dài tối đa
    );
    if (p1) {
      for (const m of p1) {
        const parts = m.split(/[:=\-\/]/);
        const korean = parts[0].trim();
        const meaning = parts.slice(1).join("").trim();
        if (this._isKorean(korean) && this._isVietnamese(meaning)) {
          results.push({
            korean,
            vietnamese: meaning,
            example_ko: "",
            example_vi: "",
          });
        }
      }
    }

    // Pattern 2: từ và nghĩa cách nhau bởi tab hoặc nhiều space
    const p2 = line.match(/([가-힣\s]{2,20})\s{2,}(.{2,50})/); // Tăng độ dài tối đa
    if (p2 && this._isKorean(p2[1]) && !this._isKorean(p2[2])) {
      results.push({
        korean: p2[1].trim(),
        vietnamese: p2[2].trim(),
        example_ko: "",
        example_vi: "",
      });
    }

    // Pattern 3: Dạng sách giáo khoa: ▪ 단어 nghĩa
    const p3 = line.match(/[▪▸■◆•]\s*([가-힣\s]{2,20})\s+([^\n▪▸■◆•]{2,60})/); // Tăng độ dài tối đa
    if (p3 && this._isKorean(p3[1])) {
      results.push({
        korean: p3[1].trim(),
        vietnamese: p3[2].trim(),
        example_ko: "",
        example_vi: "",
      });
    }

    // Removed p4: This pattern is for sentence pairs, not single vocab items.
    // Sentence extraction should be handled separately or by auto-enrich-examples.js.

    return results;
  },

  // ─── Trích ngữ pháp từ 1 dòng ────────────────────────────────────
  _extractGrammar(line) {
    const results = [];

    // Pattern cấu trúc ngữ pháp TOPIK phổ biến (chủ yếu là các dòng định nghĩa rõ ràng)
    const grammarPatterns = [
      /문법[:\s]+([가-힣~\-/()]{2,40})\s+([^\n]{5,100})/i, // 문법: [pattern] [meaning]
      /Grammar[:\s]+([가-힣~\-/()]{2,40})\s+([^\n]{5,100})/i, // Grammar: [pattern] [meaning]
      // Thêm pattern cho dạng: [pattern] - [meaning] (thường thấy trong sách)
      /([가-힣~\-/()]{2,40})\s*-\s*([^\n]{5,100})/, // [pattern] - [meaning]
    ];

    for (const pat of grammarPatterns) {
      const m = line.match(pat);
      if (m) {
        const pattern = m[1].trim();
        const meaning = m[2].trim();
        if (
          pattern.length >= 2 &&
          meaning.length >= 3 &&
          !this._isKorean(meaning) // Đảm bảo nghĩa không phải tiếng Hàn
        ) {
          results.push({
            pattern,
            korean: pattern,
            vietnamese: meaning,
            example_ko: "",
            example_vi: "",
            level: this._guessGrammarLevel(pattern),
          });
        }
      }
    }

    return results;
  },

  // ─── Chuẩn hóa văn bản (từ SmartTopikParser) ─────────────────────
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

  _isKorean(text) {
    return (
      /[가-힣]/.test(text) &&
      text.replace(/[가-힣\s]/g, "").length < text.length * 0.5
    );
  },

  _isVietnamese(text) {
    // Phải chứa ít nhất 1 chữ cái có dấu hoặc từ phổ biến tiếng Việt và không có tiếng Hàn
    return (
      /[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(
        text,
      ) && !/[가-힣]/.test(text)
    );
  },

  _guessGrammarLevel(pattern) {
    const hard = [
      "도록",
      "더라도",
      "는 바람에",
      "에도 불구하고",
      "기 마련이다",
      "는 한",
      "ㄹ 뿐만 아니라",
      "는 데다가",
      "아/어 가지고",
      "다가는",
      "는 셈이다",
      "을/를 비롯하여",
    ];
    const med = ["아서", "어서", "기 때문에", "는데", "니까", "거나"];
    // Thêm các mẫu trung cấp phổ biến hơn
    med.push(
      "ㄹ 수 있다",
      "고 싶다",
      "아/어야 하다",
      "으려고 하다",
      "면서",
      "기 전에",
      "ㄴ 후에",
      "고 있다",
      "아/어지다",
      "ㄴ/는 것 같다",
      "으면 좋겠다",
      "기로 하다",
      "아/어 보이다",
      "ㄴ/는 편이다",
    );
    const easy = ["이다", "있다", "없다", "아요", "어요", "습니다"];
    if (hard.some((p) => pattern.includes(p))) return "Cao cấp";
    if (med.some((p) => pattern.includes(p))) return "Trung cấp";
    if (easy.some((p) => pattern.includes(p))) return "Sơ cấp";
    return "Trung cấp";
  },
};

if (typeof window !== "undefined") {
  window.SmartBookParser = SmartBookParser;
} else if (typeof global !== "undefined") {
  global.SmartBookParser = SmartBookParser;
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = SmartBookParser;
}

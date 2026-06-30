const fs = require("fs");
const path = require("path");

/**
 * Thuật toán tính khoảng cách Levenshtein để hỗ trợ tìm kiếm mờ (Fuzzy Search)
 */
function levenshteinDistance(s1, s2) {
  s1 = s1.toLowerCase().normalize("NFC");
  s2 = s2.toLowerCase().normalize("NFC");
  const costs = [];
  for (let i = 0; i <= s1.length; i++) {
    let lastValue = i;
    for (let j = 0; j <= s2.length; j++) {
      if (i === 0) costs[j] = j;
      else if (j > 0) {
        let newValue = costs[j - 1];
        if (s1.charAt(i - 1) !== s2.charAt(j - 1))
          newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
        costs[j - 1] = lastValue;
        lastValue = newValue;
      }
    }
    if (i > 0) costs[s2.length] = lastValue;
  }
  return costs[s2.length];
}

function calculateSimilarity(s1, s2) {
  const longer = s1.length > s2.length ? s1 : s2;
  if (longer.length === 0) return 1.0;
  return (
    (longer.length - levenshteinDistance(s1, s2)) / parseFloat(longer.length)
  );
}

/**
 * Search Engine: Tìm kiếm nội bộ dùng thuật toán Keyword Matching & Scoring
 */
module.exports = {
  // Tự động xác định đường dẫn gốc để tránh lỗi "file not found"
  dbPath: path.join(process.cwd(), "knowledge-db"),
  cache: {}, // Lưu trữ dữ liệu đã nạp vào RAM

  // Danh sách trợ từ/từ dừng tiếng Hàn để lọc khi tìm kiếm từ khóa
  koreanStopWords: new Set([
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
    "도",
    "만",
    "에서",
    "으로",
    "로",
    "하고",
    "랑",
    "이랑",
  ]),
  vietnameseStopWords: new Set([
    "là",
    "cái",
    "của",
    "những",
    "các",
    "một",
    "với",
    "trong",
  ]),

  /**
   * Nạp dữ liệu và tối ưu hóa (Pre-normalization)
   */
  loadData(fileName) {
    const filePath = path.join(this.dbPath, fileName);
    if (!fs.existsSync(filePath)) {
      console.warn(`[RAG Engine] Cảnh báo: Thiếu file dữ liệu ${fileName}`);
      return [];
    }

    // Kiểm tra nếu file đã được cache và chưa bị thay đổi (dựa trên mtime)
    let stats;
    try {
      stats = fs.statSync(filePath);
    } catch (e) {
      return [];
    }
    const cacheKey = fileName;
    if (this.cache[cacheKey] && this.cache[cacheKey].mtime === stats.mtimeMs) {
      return this.cache[cacheKey].data;
    }

    let optimizedData = [];
    try {
      // Đọc và chuẩn hóa dữ liệu một lần duy nhất
      const rawData = JSON.parse(fs.readFileSync(filePath, "utf8"));
      optimizedData = rawData.map((item) => ({
        ...item,
        _normMeaning: (item.meaning || item.vietnamese || "")
          .toLowerCase()
          .normalize("NFC"),
        _normWord: (item.word || item.korean || "")
          .toLowerCase()
          .normalize("NFC"),
        _normPattern: (item.pattern || item.form || "")
          .toLowerCase()
          .normalize("NFC"),
        _normText: (item.text || item.example || "")
          .toLowerCase()
          .normalize("NFC"),
      }));

      this.cache[cacheKey] = {
        data: optimizedData,
        mtime: stats.mtimeMs,
      };
    } catch (error) {
      console.error(
        `Lỗi khi đọc hoặc phân tích cú pháp file ${fileName}:`,
        error,
      );
      // Trả về mảng rỗng để tránh crash server
      return [];
    }
    return optimizedData;
  },

  search(fileName, query, topN = 3) {
    if (!query || query.trim().length === 0) return [];

    const data = this.loadData(fileName);
    const normQuery = query.toLowerCase().normalize("NFC").trim();

    // Tách từ khóa và loại bỏ từ dừng (Stop words)
    const keywords = normQuery
      .split(/\s+/)
      .filter((k) => k.length >= 1)
      .filter(
        (k) => !this.koreanStopWords.has(k) && !this.vietnameseStopWords.has(k),
      );

    const hasKorean = /[\uAC00-\uD7AF]/.test(normQuery);
    const foundFiles = new Set();

    const results = data
      .map((item) => {
        let score = 0;
        const meaning = item._normMeaning;
        const word = item._normWord;
        const pattern = item._normPattern;
        const text = item._normText;

        // Xác định từ khóa chính xác (Dành cho chế độ Strict)
        // Nếu query trùng khít với từ hoặc mẫu ngữ pháp
        const isExact =
          word === normQuery || pattern === normQuery || meaning === normQuery;

        if (isExact)
          score += 200; // Điểm vượt trội cho Exact Match
        // 1. KHỚP CHÍNH XÁC (Ưu tiên tuyệt đối)
        else if (
          word === normQuery ||
          meaning === normQuery ||
          pattern === normQuery
        ) {
          score += 100;
        }
        // 2. KHỚP TIỀN TỐ / KHỚP VÍ DỤ CHÍNH XÁC
        else if (text === normQuery) {
          score += 150;
        } else if (
          word.startsWith(normQuery) ||
          meaning.startsWith(normQuery)
        ) {
          score += 70;
          // Thưởng thêm dựa trên độ dài để ưu tiên từ ngắn hơn (khớp chính xác hơn)
          const targetLen = word.startsWith(normQuery)
            ? word.length
            : meaning.length;
          score += (normQuery.length / targetLen) * 20;
        }
        // 3. KHỚP CHỨA TRONG (Inclusion Match)
        else if (
          word.includes(normQuery) ||
          meaning.includes(normQuery) ||
          pattern.includes(normQuery)
        ) {
          score += 40;
          const targetLen = word.includes(normQuery)
            ? word.length
            : meaning.includes(normQuery)
              ? meaning.length
              : pattern.length;
          score += (normQuery.length / targetLen) * 10;
        }
        // 4. KHỚP TRONG ĐOẠN VĂN (RAG context)
        else if (text.includes(normQuery)) {
          score += 25;
        }

        // 5. TÌM KIẾM MỜ (Fuzzy Search) - Tăng trọng số nếu có tiếng Hàn
        if (score < 60 && normQuery.length > 2) {
          if (normQuery.length > 3) {
            const simWord = calculateSimilarity(word, normQuery);
            const simMean = calculateSimilarity(meaning, normQuery);
            const maxSim = Math.max(simWord, simMean);
            if (maxSim > 0.8) score += maxSim * 35;
          }
        }

        // 6. KHỚP THEO TỪ KHÓA (Cho các câu hỏi dài hoặc có trợ từ)
        if (keywords.length > 0 && score < 110) {
          let kwMatches = 0;
          keywords.forEach((kw) => {
            let found = false;
            // Nếu từ khóa nằm trong Word/Pattern (Gốc) thì điểm cao hơn nằm trong Meaning (Nghĩa)
            if (word === kw || pattern === kw) {
              score += 20;
              found = true;
            } else if (word.includes(kw) || pattern.includes(kw)) {
              score += 12;
              found = true;
            } else if (meaning.includes(kw)) {
              score += 10;
              found = true;
            }

            if (text && text.includes(kw)) {
              score += 5;
              found = true;
            }

            if (found) kwMatches++;

            // Tìm kiếm mờ cho từng từ khóa nếu là câu hỏi về nghĩa
            if (!found && score < 40 && kw.length > 2 && !hasKorean) {
              const meaningWords = meaning.split(/\s+/);
              for (const mkw of meaningWords) {
                const sim = calculateSimilarity(mkw, kw);
                if (sim > 0.85) {
                  score += sim * 8;
                  break;
                }
              }
            }
          });
          // Thưởng nếu khớp nhiều từ khóa trong cùng một câu
          if (kwMatches > 1) score += kwMatches * 5;
        }

        if (score > 0 && item.source) foundFiles.add(item.source);
        return { ...item, score };
      })
      .filter((i) => i.score > 0);

    const sortedResults = results
      .sort((a, b) => b.score - a.score)
      .slice(0, topN);

    // 8. LOG DEBUG THEO YÊU CẦU
    if (sortedResults.length > 0) {
      console.log(`\n🔍 [SEARCH TERM]: "${query}"`);
      console.log(`📁 [FILES FOUND]: ${Array.from(foundFiles).join(", ")}`);
      console.log(`📊 [MATCH COUNT]: ${results.length}`);
      console.log(`📈 [SIMILARITY SCORE]: ${sortedResults[0].score}`);
    }

    return sortedResults;
  },

  searchVocabulary(query) {
    return this.search("vocabulary.json", query, 3);
  },

  searchGrammar(query) {
    return this.search("grammar.json", query, 3);
  },

  searchChunks(query) {
    return this.search("chunks.json", query, 5);
  },
};

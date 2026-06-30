const fs = require("fs");
const path = require("path");
const mammoth = require("mammoth");
const { extractPdfText, extractImageText } = require("./pdf-reader");

const SmartTopikParser = require("./smart-topik-parser");
const SmartBookParser = require("./smart-book-parser");

// Trích xuất văn bản hoàn toàn offline cục bộ
async function extractTextLocally(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") {
    return await extractPdfText(filePath);
  } else if (ext === ".docx") {
    const dataBuffer = fs.readFileSync(filePath);
    const result = await mammoth.extractRawText({ buffer: dataBuffer });
    return result.value;
  } else if (ext === ".txt" || ext === ".json" || ext === ".hwp" || ext === ".hwpx") {
    return fs.readFileSync(filePath, "utf8");
  } else if ([".jpg", ".jpeg", ".png", ".webp"].includes(ext)) {
    return await extractImageText(filePath);
  }
  return "";
}

module.exports = {
  async parse(filePath, type, level = "TOPIK I", fileName = "") {
    const displayFilename = fileName || path.basename(filePath);
    console.log(`🔌 [OFFLINE PARSER] Đang bóc tách tài liệu: ${displayFilename}`);
    
    // 1. Trích xuất văn bản 100% offline
    const rawText = await extractTextLocally(filePath);
    if (!rawText || rawText.trim().length === 0) {
      throw new Error("Tài liệu trống hoặc không thể trích xuất văn bản ngoại tuyến (file scan cần OCR cục bộ thất bại).");
    }

    // 2. Chạy bộ phân tích quy tắc (Regex/Heuristics) chính xác tuyệt đối không dùng AI
    if (type === "topik") {
      if (!SmartTopikParser) {
        throw new Error("Bộ phân tích TOPIK chưa được khởi tạo trên máy chủ.");
      }
      
      let questions = SmartTopikParser.parse(rawText, displayFilename, level);
      if (!questions || questions.length === 0) {
        console.log(`⚠️ Không tự động bóc tách được câu hỏi từ ${displayFilename}. Tạo 70/100 câu hỏi placeholder.`);
        const totalQs = level === "TOPIK II" ? 100 : 70;
        questions = [];
        const examKey = SmartTopikParser._makeExamKey(displayFilename, level);
        for (let num = 1; num <= totalQs; num++) {
          questions.push({
            id: `${examKey}_q${num}`,
            number: num,
            questionText: `Câu ${num} (cần nhập nội dung)`,
            passage_text: "",
            choices: { A: "Lựa chọn A", B: "Lựa chọn B", C: "Lựa chọn C", D: "Lựa chọn D" },
            correct_answer: null,
            section: num <= (level === "TOPIK II" ? 50 : 30) ? "listening" : "reading",
            topik_level: level,
            exam_key: examKey,
            source_label: `📘 ${displayFilename}`,
            needs_review: true,
          });
        }
      }
      
      // Bóc tách thêm từ vựng và ngữ pháp từ đề thi TOPIK
      let vocabulary = [];
      let grammar = [];
      if (SmartBookParser) {
        try {
          const extracted = SmartBookParser.extract(rawText, displayFilename);
          vocabulary = extracted.vocabulary || [];
          grammar = extracted.grammar || [];
        } catch (e) {
          console.warn("Lỗi bóc tách từ vựng/ngữ pháp từ đề TOPIK:", e.message);
        }
      }
      
      return {
        questions,
        vocabulary,
        grammar
      };
    } else {
      if (!SmartBookParser) {
        throw new Error("Bộ phân tích Sách chưa được khởi tạo trên máy chủ.");
      }
      
      const extracted = SmartBookParser.extract(rawText, displayFilename);
      return {
        ...extracted,
        rawText
      };
    }
  },
};

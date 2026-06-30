/**
 * TOPIK Question Parser: Tự động tách văn bản thành Object câu hỏi
 */
const path = require("path");

module.exports = {
  // Làm sạch văn bản chuyên sâu
  clean(text) {
    return text
      .normalize("NFC")
      .replace(/\r/g, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n\s*\n/g, "\n");
  },

  // 1. Parser cho phần Đọc (Reading)
  parseReading(text, fileConfig, sourceFile) {
    const questions = [];
    const cleanText = this.clean(text);

    // Regex tìm khối: Số câu + Nội dung (có thể chứa Passage) + 4 lựa chọn
    const qRegex =
      /(?:^|[\n])\s*(\d+)\s*[\.\)\]]?\s*([\s\S]+?)(?=\n\s*\d+\s*[\.\)\]]|$)/g;

    let match;
    const matches = [];
    while ((match = qRegex.exec(cleanText)) !== null) {
      matches.push(match);
    }

    for (const match of matches) {
      let qNum = parseInt(match[1]);
      let fullBlock = match[2].trim();
      const choiceRegex =
        /[①1][\.\)]?\s*([\s\S]+?)\s*[②2][\.\)]?\s*([\s\S]+?)\s*[③3][\.\)]?\s*([\s\S]+?)\s*[④4][\.\)]?\s*([\s\S]+)/;
      const cMatch = fullBlock.match(choiceRegex);

      let questionText = fullBlock;
      let choices = { A: "N/A", B: "N/A", C: "N/A", D: "N/A" };
      let passage = "";

      if (cMatch) {
        const parts = fullBlock.split(/[①1][\.\)]/);
        const preChoices = parts[0].trim();

        // Logic tách Passage: Nếu phần trước đáp án quá dài (>150 ký tự), coi là Passage
        if (preChoices.length > 150) {
          passage = preChoices;
          questionText = "Chọn đáp án đúng dựa trên nội dung đoạn văn.";
        } else {
          questionText = preChoices;
        }

        choices = {
          A: cMatch[1].trim().split(/[\n\r]/)[0],
          B: cMatch[2].trim().split(/[\n\r]/)[0],
          C: cMatch[3].trim().split(/[\n\r]/)[0],
          D: cMatch[4].trim().split(/[\n\r]/)[0],
        };
      }

      const sourceLabel = `Nguồn: ${fileConfig.level} - Kỳ ${fileConfig.round} - Reading - Câu ${qNum}`;
      const sourceFolder = path.dirname(sourceFile).split(path.sep).pop();

      questions.push({
        exam_id: null, // Sẽ map sau khi build
        topik_level: fileConfig.level,
        exam_key: fileConfig.exam_key,
        section: "reading",
        number: qNum,
        questionText: questionText,
        passage_text: passage,
        passage_hidden: false,
        choices: choices,
        source_file: path.basename(sourceFile),
        source_label: sourceLabel,
        source_folder: sourceFolder,
        needs_review: !cMatch,
        created_at: new Date().toISOString(),
      });
    }
    return questions;
  },

  // 2. Parser cho phần Nghe (Listening)
  parseListening(text, fileConfig, sourceFile) {
    const questions = [];
    const cleanText = this.clean(text);
    const qRegex =
      /(?:^|[\n])\s*(\d+)\s*[\.\)\]]?\s*([\s\S]+?)(?=\n\s*\d+\s*[\.\)\]]|$)/g;
    let match;

    while ((match = qRegex.exec(cleanText)) !== null) {
      let qNum = parseInt(match[1]);
      let fullBlock = match[2].trim();
      const choiceRegex =
        /[①1][\.\)]?\s*([\s\S]+?)\s*[②2][\.\)]?\s*([\s\S]+?)\s*[③3][\.\)]?\s*([\s\S]+?)\s*[④4][\.\)]?\s*([\s\S]+)/;
      const cMatch = fullBlock.match(choiceRegex);

      let transcript = "";
      let choices = { A: "N/A", B: "N/A", C: "N/A", D: "N/A" };

      if (cMatch) {
        transcript = fullBlock.split(/[①1][\.\)]/)[0].trim();
        choices = {
          A: cMatch[1].trim().split(/[\n\r]/)[0],
          B: cMatch[2].trim().split(/[\n\r]/)[0],
          C: cMatch[3].trim().split(/[\n\r]/)[0],
          D: cMatch[4].trim().split(/[\n\r]/)[0],
        };
      }

      const sourceLabel = `Nguồn: ${fileConfig.level} - Kỳ ${fileConfig.round} - Listening - Câu ${qNum}`;
      const sourceFolder = path.dirname(sourceFile).split(path.sep).pop();

      questions.push({
        exam_id: null,
        topik_level: fileConfig.level,
        exam_key: fileConfig.exam_key,
        section: "listening",
        number: qNum,
        questionText: "Lắng nghe và chọn đáp án đúng.",
        transcript: transcript,
        transcript_hidden: true,
        choices: choices,
        source_file: sourceFile,
        source_folder: sourceFolder,
        source_label: sourceLabel,
        needs_review: !cMatch,
        created_at: new Date().toISOString(),
      });
    }
    return questions;
  },

  // 3. Parser cho Đáp án (Answer Keys)
  parseAnswers(text) {
    const answers = {};
    // Regex tìm cặp Số - Đáp án (1. A hoặc 1 A hoặc 1(1) hoặc bảng)
    const ansRegex = /(\d+)\s*[\.\-\)]?\s*([A-D①-④1-4])/g;
    let match;
    while ((match = ansRegex.exec(text)) !== null) {
      let val = match[2];
      // Chuẩn hóa về A, B, C, D
      if (["①", "1"].includes(val)) val = "A";
      if (["②", "2"].includes(val)) val = "B";
      if (["③", "3"].includes(val)) val = "C";
      if (["④", "4"].includes(val)) val = "D";
      answers[parseInt(match[1])] = val;
    }
    return answers;
  },

  // Giữ nguyên để tương thích ngược
  parse(text, fileConfig, sourceFile) {
    return this.parseReading(text, fileConfig, sourceFile);
  },

  parseJson(jsonContent) {
    try {
      const data = JSON.parse(jsonContent);
      return Array.isArray(data) ? data : [data];
    } catch (e) {
      return [];
    }
  },
};

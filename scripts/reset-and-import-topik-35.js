/*
  reset-and-import-topik-35.js

  Mục tiêu:
  - Xóa TOPIK cũ
  - Import lại TOPIK 35 theo schema JSON mới

  Lưu ý:
  - Script này sẽ được hoàn thiện dần theo các bước bạn đưa.
  - Phiên bản hiện tại: chuẩn bị structure, kiểm tra đường dẫn nguồn và tạo cây thư mục output.
*/

const fs = require("fs");
const path = require("path");

function exists(p) {
  try {
    fs.accessSync(p);
    return true;
  } catch {
    return false;
  }
}

function rmrf(p) {
  if (!exists(p)) return;
  fs.rmSync(p, { recursive: true, force: true });
}

function mkdirp(p) {
  fs.mkdirSync(p, { recursive: true });
}

function copyFileSafe(src, dst) {
  if (!exists(src)) throw new Error(`Missing source file: ${src}`);
  mkdirp(path.dirname(dst));
  fs.copyFileSync(src, dst);
}

function dateStamp(d = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}-${pad(d.getMinutes())}`;
}

(async () => {
  const root = path.join(__dirname, "..");

  const backupRoot = path.join(root, "backup", "topik");
  const outRoot = path.join(root, "data", "topik", "35");
  const outImages = path.join(outRoot, "images");
  const outAudio = path.join(outRoot, "audio");

  const outDataRoot = path.join(root, "data", "topik");

  // Nguồn PDF hiện có trong repo
  const srcRoot = path.join(
    root,
    "private-knowledge",
    "topiks",
    "topik1",
    "exam",
  );

  const srcExamPapers = path.join(srcRoot, "35th-TOPIK-I-Papers.pdf");
  const srcTranscript = path.join(srcRoot, "TOPIK1_35_exam.pdf");
  const srcAnswerSheet = path.join(srcRoot, "35th-TOPIK-I-Answer-Sheet.pdf");

  // Audio thực tế nằm cùng nhánh exam
  const srcAudio = path.join(srcRoot, "35-TOPIK-I-Listening-Audio-File.mp3");

  const backupDest = path.join(backupRoot, dateStamp());

  // 1) Backup dữ liệu cũ nếu cần
  mkdirp(backupRoot);
  if (exists(outDataRoot)) {
    mkdirp(backupDest);
    // copy toàn bộ data/topik
    const entries = fs.readdirSync(outDataRoot);
    for (const ent of entries) {
      const s = path.join(outDataRoot, ent);
      const d = path.join(backupDest, ent);
      fs.cpSync(s, d, { recursive: true });
    }
  }

  // 2) Xóa dữ liệu TOPIK hiện tại
  rmrf(outDataRoot);

  // 3) Tạo thư mục output
  mkdirp(outImages);
  mkdirp(outAudio);

  // 4) Copy audio sang data/topik/35/audio/listening.mp3
  const audioDst = path.join(outAudio, "listening.mp3");
  copyFileSafe(srcAudio, audioDst);

  // 5) Chuẩn hóa file nguồn sai vị trí (backup nhưng KHÔNG dùng làm nguồn)
  // - Trong repo, file có thể nằm sai: trong topik1/exam/ có thể chứa audio/answer
  // Task yêu cầu: backup và không dùng để import.
  const srcMisplacedAudio = path.join(
    srcRoot,
    "35-TOPIK-I-Listening-Audio-File.mp3",
  );
  const srcMisplacedAnswer = path.join(
    srcRoot,
    "35th-TOPIK-I-Answer-Sheet.pdf",
  );
  const srcMisplacedPapers = path.join(srcRoot, "TOPIK1_35_exam.pdf");

  // Backup các file sai vị trí nếu tồn tại
  // (Bản đúng master/exam/audio/answer được lấy từ listening/reading/answer/audio/exam như rules.)
  if (exists(srcMisplacedAudio)) {
    const dst = path.join(
      backupDest,
      "__MISPLACED__",
      "audio",
      path.basename(srcMisplacedAudio),
    );
    mkdirp(path.dirname(dst));
    fs.copyFileSync(srcMisplacedAudio, dst);
  }
  if (exists(srcMisplacedAnswer)) {
    const dst = path.join(
      backupDest,
      "__MISPLACED__",
      "answer",
      path.basename(srcMisplacedAnswer),
    );
    mkdirp(path.dirname(dst));
    fs.copyFileSync(srcMisplacedAnswer, dst);
  }
  if (exists(srcMisplacedPapers)) {
    const dst = path.join(
      backupDest,
      "__MISPLACED__",
      "exam",
      path.basename(srcMisplacedPapers),
    );
    mkdirp(path.dirname(dst));
    fs.copyFileSync(srcMisplacedPapers, dst);
  }

  // 6) Import JSON mới từ PDF gốc chính thức
  const SmartTopikParser = require("../smart-topik-parser");
  const parser = require("../topik-question-parser");
  const { extractPdfText } = require("../pdf-reader");

  const srcListeningPdf = path.join(
    root,
    "private-knowledge",
    "topiks",
    "topik1",
    "listening",
    "TOPIK1_35_listening.pdf",
  );
  const srcReadingPdf = path.join(
    root,
    "private-knowledge",
    "topiks",
    "topik1",
    "reading",
    "TOPIK1_35_reading.pdf",
  );
  const srcAnswerPdf = path.join(
    root,
    "private-knowledge",
    "topiks",
    "topik1",
    "answer",
    "35th-TOPIK-I-Answer-Sheet.pdf",
  );
  const srcAudioMp3 = path.join(
    root,
    "private-knowledge",
    "topiks",
    "topik1",
    "audio",
    "35-TOPIK-I-Listening-Audio-File.mp3",
  );
  const srcExamPapersPdf = path.join(
    root,
    "private-knowledge",
    "topiks",
    "topik1",
    "exam",
    "35th-TOPIK-I-Papers.pdf",
  );

  // Ensure required sources exist
  const requiredSources = [
    { label: "listening", file: srcListeningPdf },
    { label: "reading", file: srcReadingPdf },
    { label: "answer", file: srcAnswerPdf },
    { label: "audio", file: srcAudioMp3 },
    { label: "exam master", file: srcExamPapersPdf },
  ];
  for (const r of requiredSources) {
    if (!exists(r.file))
      throw new Error(`Missing required source (${r.label}): ${r.file}`);
  }

  // Copy audio đúng rule
  copyFileSafe(srcAudioMp3, audioDst);

  // Parse Answer Sheet => answers map number -> A/B/C/D
  const answerText = await extractPdfText(srcAnswerPdf);
  const parsedAnswers = parser.parseAnswers(answerText);

  // Parse Listening + Reading using SmartTopikParser as chính để giữ schema ổn định
  const listeningText = await extractPdfText(srcListeningPdf);
  const readingText = await extractPdfText(srcReadingPdf);

  const examLevel = "TOPIK I";
  const exam_key = "35";

  // SmartTopikParser.parse signature: (text, fileName, level)
  let listeningQs = SmartTopikParser.parse(
    listeningText,
    path.basename(srcListeningPdf),
    examLevel,
  );
  let readingQs = SmartTopikParser.parse(
    readingText,
    path.basename(srcReadingPdf),
    examLevel,
  );

  // SmartTopikParser có thể tạo thêm câu trùng/extra theo format OCR.
  // Task yêu cầu strict count: Listening=30, Reading=40 => lọc theo số câu.
  listeningQs = listeningQs
    .filter((q) => q.number != null)
    .filter((q) => Number(q.number) >= 1 && Number(q.number) <= 30);
  readingQs = readingQs
    .filter((q) => q.number != null)
    .filter((q) => Number(q.number) >= 1 && Number(q.number) <= 40);

  // Normalize fields + set exam_key/section based on source
  listeningQs = listeningQs.map((q) => ({
    ...q,
    exam_key: exam_key,
    topik_level: examLevel,
    section: "listening",
    number: q.number ?? q.q_number ?? q.question_no,
  }));
  readingQs = readingQs.map((q) => ({
    ...q,
    exam_key: exam_key,
    topik_level: examLevel,
    section: "reading",
    number: q.number ?? q.q_number ?? q.question_no,
  }));

  // Attach correct_answer from answer sheet (strict: if missing => import_errors + null)
  const importErrors = [];
  function applyAnswers(qs) {
    return qs.map((q) => {
      const n = q.number;
      const ans = parsedAnswers && n != null ? parsedAnswers[n] : null;
      if (!ans) {
        importErrors.push({
          section: q.section,
          number: n,
          issue: "Missing answer in answer sheet",
        });
        return { ...q, correct_answer: null, needs_review: true };
      }
      return { ...q, correct_answer: ans, needs_review: false };
    });
  }

  listeningQs = applyAnswers(listeningQs);
  readingQs = applyAnswers(readingQs);

  // Validate counts: Listening=30 Reading=40
  const listeningCount = listeningQs.length;
  const readingCount = readingQs.length;
  const total = listeningCount + readingCount;

  const report = {
    exam: "35",
    listening: listeningCount,
    reading: readingCount,
    total,
    status: "PENDING",
  };

  let canPublish = true;
  if (listeningCount !== 30 || readingCount !== 40 || total !== 70) {
    canPublish = false;
    report.status = "ERROR_COUNT_MISMATCH";
  } else {
    report.status = "OK";
  }

  // Write JSON (chỉ đọc JSON, không publish nếu sai count)
  const dataOutDir = outRoot;
  const write = (name, obj) => {
    fs.writeFileSync(
      path.join(dataOutDir, name),
      JSON.stringify(obj, null, 2),
      "utf8",
    );
  };

  // answers.json: chỉ map A/B/C/D theo số câu
  write("answers.json", parsedAnswers);
  write("listening.json", listeningQs);
  write("reading.json", readingQs);
  write("report.json", report);

  // import_errors.json nếu có lỗi hoặc nếu thiếu đáp án
  const importErrorsUnique = importErrors.slice(0, 500);
  write("import_errors.json", {
    exam: "35",
    errors: importErrorsUnique,
    missing_answer_count: importErrorsUnique.length,
  });

  // images/ (nếu parser không tạo ảnh câu hỏi) đảm bảo folder tồn tại
  mkdirp(outImages);

  // Exam master: chưa có schema cụ thể trong task, nhưng đảm bảo không đọc PDF trực tiếp ở runtime.
  // Lưu placeholder exam.json để UI/API có thể tìm nếu cần.
  const examJson = {
    exam: "35",
    exam_master: path.basename(srcExamPapersPdf),
  };
  write("exam.json", examJson);

  if (!canPublish) {
    console.error(
      "❌ Validate failed: Listening/Reading/Total mismatch. Không publish.",
    );
    process.exitCode = 1;
  }

  // Compare đáp án với answer sheet: (strict no AI) => đã map theo parsedAnswers.
  // Nếu bất kỳ câu nào không có đáp án: import_errors đã ghi.

  console.log("TOPIK 35 import completed.");
  console.log("report:", report);
})();

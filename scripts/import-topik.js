const fs = require("fs");
const path = require("path");
const AdmZip = require("adm-zip");
const SmartTopikParser = require("../smart-topik-parser");
const { extractPdfText, extractImageText } = require("../pdf-reader");
const mammoth = require("mammoth"); // Cần cho DOCX

const TOPIK_ROOT = path.join(__dirname, "../private-knowledge/topiks");
const DB_DIR = path.join(__dirname, "../knowledge-db");
const STORES = {
  sources: path.join(DB_DIR, "topik_sources.json"),
  exams: path.join(DB_DIR, "topik_exams.json"),
  questions: path.join(DB_DIR, "topik_questions.json"),
  audio: path.join(DB_DIR, "topik_audio.json"),
  segments: path.join(DB_DIR, "topik_audio_segments.json"),
};

async function run() {
  console.log("🚀 Bắt đầu quy trình Import TOPIK Pro...");

  // 1. Đảm bảo thư mục DB tồn tại
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR);
  const backupDir = path.join(__dirname, "../backups");
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir);
  // Backup các file hiện có
  Object.values(STORES).forEach((p) => {
    if (fs.existsSync(p))
      fs.copyFileSync(
        p,
        path.join(backupDir, `pre_import_${path.basename(p)}`),
      );
  });

  // 2. Quét toàn bộ file
  const fileList = [];
  scanRecursive(TOPIK_ROOT, fileList);

  const classifiedFiles = fileList.map((f) => {
    const info = classifyTopikFile(f);
    const examKey = detectExamKey(f);
    return { ...info, examKey };
  });

  // 3. Nhóm theo kỳ thi (Exam Key)
  const examGroups = {};
  classifiedFiles.forEach((f) => {
    if (!examGroups[f.examKey])
      examGroups[f.examKey] = { files: [], questions: [], answers: {} };
    examGroups[f.examKey].files.push(f);
  });

  let totalQs = [];

  for (const key of Object.keys(examGroups)) {
    console.log(`\n📂 Đang xử lý kỳ thi: ${key}`);
    const group = examGroups[key];

    // Đọc và phân tích tất cả các file
    for (const f of group.files) {
      if (["audio_full", "unknown"].includes(f.type)) continue;

      const text = await getFileText(f.path);
      const level = key.includes("TOPIK1") ? "TOPIK I" : "TOPIK II";
      
      const qs = SmartTopikParser.parse(text, f.name, level);
      
      // Đồng nhất examKey và level
      qs.forEach(q => {
        q.exam_key = key;
        q.topik_level = level;
      });
      group.questions.push(...qs);
    }

    // Thực hiện đối khớp đáp án và lọc câu hỏi dummy từ file đáp án
    const realQuestions = group.questions.filter(q => q.questionText && !q.questionText.includes("(cần nhập nội dung)"));
    const answerKeys = group.questions.filter(q => q.questionText && q.questionText.includes("(cần nhập nội dung)") && q.correct_answer);

    if (realQuestions.length > 0 && answerKeys.length > 0) {
      console.log(`[IMPORT] Matching answers for ${realQuestions.length} questions using ${answerKeys.length} answer keys...`);
      
      const ansMap = {};
      answerKeys.forEach(ak => {
        ansMap[ak.number] = ak.correct_answer;
      });

      realQuestions.forEach(q => {
        if (!q.correct_answer || q.needs_review) {
          if (ansMap[q.number]) {
            q.correct_answer = ansMap[q.number];
            q.needs_review = false;
          }
        }
      });
    }

    // Hợp nhất Transcript giữa các realQuestions trùng số (câu hỏi từ đề và từ văn bản nghe)
    const mergedRealQuestions = [];
    const numGroups = {};
    
    realQuestions.forEach(q => {
      const key = `${q.section}_${q.number}`;
      if (!numGroups[key]) numGroups[key] = [];
      numGroups[key].push(q);
    });

    Object.keys(numGroups).forEach(key => {
      const groupList = numGroups[key];
      if (groupList.length === 1) {
        const singleQ = groupList[0];
        if (singleQ.questionText && singleQ.questionText.includes(":") && singleQ.questionText.length > 10 && !singleQ.transcript) {
          singleQ.transcript = singleQ.questionText;
          singleQ.transcript_translation = singleQ.translation || "";
          singleQ.questionText = "Lắng nghe và chọn đáp án đúng.";
          singleQ.translation = "Lắng nghe và chọn đáp án đúng.";
        }
        mergedRealQuestions.push(singleQ);
      } else {
        const qWithTranscript = groupList.find(q => (q.transcript && q.transcript.length > 0) || (q.questionText && q.questionText.includes(":") && q.questionText.length > 10));
        let qWithChoices = groupList.find(q => q.source_label && (q.source_label.toLowerCase().includes("paper") || q.source_label.toLowerCase().includes("exam")));
        if (!qWithChoices) {
          qWithChoices = groupList.find(q => q.choices && Object.values(q.choices).some(v => v !== "N/A" && !v.includes("Lựa chọn") && v !== "A"));
        }
        if (!qWithChoices) qWithChoices = groupList[0];

        if (qWithTranscript && qWithTranscript !== qWithChoices) {
          qWithChoices.transcript = qWithTranscript.transcript || qWithTranscript.questionText;
          qWithChoices.transcript_translation = qWithTranscript.transcript_translation || qWithTranscript.translation || "";
        }
        mergedRealQuestions.push(qWithChoices);
      }
    });

    let finalGroupQs = [];
    if (mergedRealQuestions.length > 0) {
      finalGroupQs = mergedRealQuestions;
    } else {
      finalGroupQs = group.questions;
    }

    // Gán ID đồng nhất và khử trùng
    finalGroupQs.forEach(q => {
      q.id = `${q.topik_level}-${q.exam_key}-${q.section}-${q.number}`.replace(/\s+/g, "");
    });

    const seen = new Set();
    const uniqueGroupQs = [];
    finalGroupQs.forEach(q => {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        uniqueGroupQs.push(q);
      }
    });

    totalQs.push(...uniqueGroupQs);
    console.log(`✅ Hoàn thành ${key}: ${uniqueGroupQs.length} câu hỏi.`);
  }

  // 4. Lưu dữ liệu
  fs.writeFileSync(STORES.questions, JSON.stringify(totalQs, null, 2));
  console.log(
    `\n🏁 THÀNH CÔNG! Tổng cộng ${totalQs.length} câu hỏi đã được nạp.`,
  );

  // Lưu danh sách audio
  const audioList = [];
  classifiedFiles.forEach(f => {
    if (f.type === "audio_full") {
      const level = f.examKey.includes("TOPIK1") ? "TOPIK I" : "TOPIK II";
      const relativePath = path.relative(path.join(__dirname, ".."), f.path).replace(/\\/g, "/");
      audioList.push({
        id: `${f.examKey}_audio`.replace(/\s+/g, ""),
        exam_id: null,
        topik_level: level,
        exam_key: f.examKey,
        file_path: relativePath,
        file_name: f.name,
        duration: 0,
        is_full_exam_audio: true,
        created_at: new Date().toISOString()
      });
    }
  });
  fs.writeFileSync(STORES.audio, JSON.stringify(audioList, null, 2));
  console.log(`🎵 Đã lưu danh sách ${audioList.length} file audio.`);
}

function scanRecursive(dir, results) {
  if (!fs.existsSync(dir)) return;
  fs.readdirSync(dir).forEach((file) => {
    const fullPath = path.join(dir, file);
    const stat = fs.lstatSync(fullPath);
    if (stat.isDirectory()) {
      scanRecursive(fullPath, results);
    } else if (file.endsWith(".zip")) {
      const zip = new AdmZip(fullPath);
      const tempDir = path.join(__dirname, "../temp_zip");
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);
      zip.extractAllTo(tempDir, true);
      scanRecursive(tempDir, results);
    } else {
      results.push(fullPath);
    }
  });
}

function classifyTopikFile(filePath) {
  const name = path.basename(filePath).toLowerCase();
  const folder = path.dirname(filePath).toLowerCase();
  const ext = path.extname(name);

  let type = "unknown";
  if ([".mp3", ".wav", ".m4a"].includes(ext)) {
    type = "audio_full";
  } else if (
    name.includes("ans") ||
    name.includes("dap-an") ||
    folder.includes("answer")
  )
    type = "answer_key";
  else if (name.includes("read") || folder.includes("reading"))
    type = "reading_paper";
  else if (name.includes("listen") || folder.includes("listening"))
    type = "listening_paper";
  else if (name.includes("paper") || name.includes("exam"))
    type = "question_paper";

  return { path: filePath, name: path.basename(filePath), type };
}

function detectExamKey(filePath) {
  const name = path.basename(filePath);
  const roundMatch = name.match(/(\d+)(?:th|회|기|kỳ)/i) || name.match(/(\d+)/);
  const round = roundMatch ? roundMatch[1].padStart(2, "0") : "UK";

  let level = "TOPIK1";
  if (name.includes("II") || name.includes("-2") || name.includes("2"))
    level = "TOPIK2";

  return `${level}_${round}`;
}

async function getFileText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  try {
    if (ext === ".pdf") return await extractPdfText(filePath);
    if (ext === ".txt" || ext === ".json")
      return fs.readFileSync(filePath, "utf8");
  } catch (e) {
    console.error(`❌ Lỗi đọc file ${filePath}:`, e.message);
  }
  return "";
}

run().catch((err) => {
  console.error("❌ Lỗi hệ thống:", err);
});

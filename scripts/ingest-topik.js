const fs = require("fs");
const path = require("path");
const mammoth = require("mammoth");
const Tesseract = require("tesseract.js"); // Import Tesseract cho OCR
const parser = require("../topik-question-parser");
const { extractPdfText, extractImageText } = require("../pdf-reader");

const TOPIK_ROOT = path.join(__dirname, "../private-knowledge/topiks");
const DB_PATH = path.join(__dirname, "../knowledge-db/topik_questions.json");
const ANS_PATH = path.join(__dirname, "../knowledge-db/topik_answers_map.json");
const AUDIO_PATH = path.join(__dirname, "../knowledge-db/topik_audio.json");

// Cấu hình mặc định hoặc tùy chỉnh cho từng file
const config = {};

async function run() {
  console.log("🏆 Bắt đầu quá trình nạp đề thi TOPIK toàn diện...");

  const levels = ["topik1", "topik2"];
  const subFolders = ["reading", "listening", "exam", "answer", "audio"];

  // 0. Đảm bảo cấu trúc thư mục và tự động phân loại file
  for (const level of levels) {
    const lvPath = path.join(TOPIK_ROOT, level);
    if (!fs.existsSync(lvPath)) fs.mkdirSync(lvPath, { recursive: true });

    subFolders.forEach((f) => {
      const p = path.join(lvPath, f);
      if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
    });

    // Tự động di chuyển file từ thư mục gốc vào thư mục con nếu chưa được phân loại
    const rootFiles = fs.readdirSync(lvPath).filter((f) => {
      const fullP = path.join(lvPath, f);
      return fs.lstatSync(fullP).isFile();
    });

    rootFiles.forEach((file) => {
      const lower = file.toLowerCase();
      let target = "";
      if (
        lower.includes("read") ||
        lower.includes("đọc") ||
        lower.includes("읽기")
      )
        target = "reading";
      else if (
        lower.includes("listen") ||
        lower.includes("nghe") ||
        lower.includes("듣기")
      )
        target = "listening";
      else if (
        lower.includes("ans") ||
        lower.includes("đáp án") ||
        lower.includes("정답")
      )
        target = "answer";
      else if (lower.includes("audio") || lower.includes("mp3"))
        target = "audio";
      else if (
        lower.includes("exam") ||
        lower.includes("đề") ||
        lower.includes("시험")
      )
        target = "exam";

      if (target) {
        fs.renameSync(path.join(lvPath, file), path.join(lvPath, target, file));
        console.log(`📂 Tự động phân loại: ${file} -> ${target}/`);
      }
    });
  }

  let allQuestions = [];
  let answerMap = fs.existsSync(ANS_PATH)
    ? JSON.parse(fs.readFileSync(ANS_PATH, "utf8"))
    : {};
  let allAudio = fs.existsSync(AUDIO_PATH)
    ? JSON.parse(fs.readFileSync(AUDIO_PATH, "utf8"))
    : [];

  // 1. Bước 1: Quét và nạp ĐÁP ÁN trước để làm cơ sở đối soát
  for (const level of levels) {
    const ansDir = path.join(TOPIK_ROOT, level, "answer");
    if (fs.existsSync(ansDir)) {
      const ansFiles = fs.readdirSync(ansDir);
      for (const f of ansFiles) {
        if (!f.match(/\.(pdf|docx|txt|json)$/i)) continue; // Chỉ xử lý file đáp án
        const exam_key = detectExamKey(level, f);
        const text = await extractText(path.join(ansDir, f));
        if (text && text.trim().length > 0) {
          const parsedAns = parser.parseAnswers(text);
          answerMap[exam_key] = { ...answerMap[exam_key], ...parsedAns };
        }
        console.log(`✅ Đã nạp đáp án cho kỳ: ${exam_key}`);
      }
    }
  }
  fs.writeFileSync(ANS_PATH, JSON.stringify(answerMap, null, 2));

  // 2. Bước 2: Quét file đề thi (Reading, Listening, Exam)
  for (const level of levels) {
    const examFolders = ["reading", "listening", "exam"];
    for (const folder of examFolders) {
      const dir = path.join(TOPIK_ROOT, level, folder);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const files = fs.readdirSync(dir);
      if (files.length === 0) {
        console.warn(`⚠️ Thư mục [${level}/${folder}] đang trống.`);
        continue;
      }
      for (const fileName of files) {
        const fileToRead = path.join(dir, fileName);
        const ext = path.extname(fileName).toLowerCase();
        const baseName = path.parse(fileName).name;

        if (![".pdf", ".docx", ".txt", ".jpg", ".png"].includes(ext)) continue;

        const exam_key = detectExamKey(level, fileName); // Đảm bảo exam_key được tạo đúng

        // --- TỰ ĐỘNG CHUẨN HÓA TÊN FILE ---
        const standardName = `${exam_key}_${folder}${ext}`;
        const standardPath = path.join(dir, standardName);
        if (fileName !== standardName && !fs.existsSync(standardPath)) {
          fs.renameSync(fileToRead, standardPath);
          console.log(
            `♻️ Đã chuẩn hóa tên file: ${fileName} -> ${standardName}`,
          );
        }

        const fileConfig = config[fileName] ||
          config[`${baseName}.pdf`] || {
            level: level === "topik1" ? "TOPIK I" : "TOPIK II",
            exam_key: exam_key,
            audioFile: "", // Sẽ được điền sau
          };

        // --- LOGIC MỚI: Tự động tìm file audio tương ứng ---
        const audioDir = path.join(TOPIK_ROOT, level, "audio");
        const possibleAudioExtensions = [".mp3", ".wav", ".ogg"]; // Các định dạng audio phổ biến
        let foundAudioFile = "";
        for (const audioExt of possibleAudioExtensions) {
          const potentialAudioFile = `${baseName}${audioExt}`;
          const fullAudioPath = path.join(audioDir, potentialAudioFile);
          if (fs.existsSync(fullAudioPath)) {
            foundAudioFile = potentialAudioFile;
            break;
          }
        }
        if (foundAudioFile) {
          fileConfig.audioFile = foundAudioFile;
          console.log(`  🎵 Tìm thấy file audio: ${foundAudioFile}`);

          // Lưu vào danh sách quản lý Audio
          allAudio.push({
            id: `${exam_key}_audio`.replace(/\s+/g, ""),
            exam_id: null,
            topik_level: fileConfig.level,
            exam_key: exam_key,
            file_path: path.join(
              "private-knowledge/topiks",
              level,
              "audio",
              foundAudioFile,
            ),
            file_name: foundAudioFile,
            duration: 0,
            is_full_exam_audio: true,
            created_at: new Date().toISOString(),
          });
        }
        // --- KẾT THÚC LOGIC MỚI ---

        console.log(`🔍 Đang bóc tách [${folder.toUpperCase()}]: ${fileName}`);

        try {
          let text = await extractText(fileToRead);

          // Nếu PDF/DOCX/OCR thất bại (scan), bắt buộc OCR offline để không bỏ đề
          if (!text || text.trim().length <= 10) {
            const ext0 = path.extname(fileName || fileToRead).toLowerCase();
            try {
              if ([".pdf", ".docx"].includes(ext0)) {
                // Với PDF scan: pdf-reader đã có OCR fallback cho ảnh, nhưng extractPdfText có thể trả "" nếu không detect.
                // Ở đây fallback bằng extractPdfText lần nữa (cache/OCR nội bộ) theo cách hiện có.
                text = await extractText(fileToRead);
              } else {
                // Với ảnh: extractText(fileToRead) đã gọi extractImageText => OCR
                text = await extractText(fileToRead);
              }
            } catch (e) {
              text = text || "";
            }
          }

          if (text && text.trim().length > 10) {
            // Dùng SmartTopikParser làm nguồn parse chính để tăng độ chính xác & thống nhất định dạng
            let newQs;
            try {
              newQs = SmartTopikParser.parse(
                text,
                fileName,
                fileConfig.level === "TOPIK I" ? "TOPIK I" : "TOPIK II",
              );
            } catch {
              // fallback sang parser cũ
              newQs =
                folder === "listening"
                  ? parser.parseListening(text, fileConfig, fileName)
                  : parser.parseReading(text, fileConfig, fileName);
            }

            // Map đáp án từ bộ nhớ
            newQs = newQs.map((q) => ({
              ...q,
              id: `${q.topik_level}-${q.exam_key}-${q.section}-${q.number}`.replace(
                /\s+/g,
                "",
              ),
              correct_answer: answerMap[q.exam_key]
                ? answerMap[q.exam_key][q.number]
                : null,
              needs_review:
                !(answerMap[q.exam_key] && answerMap[q.exam_key][q.number]) ||
                q.needs_review,
            }));

            const matchedCount = newQs.filter((q) => q.correct_answer).length;
            allQuestions = mergeData(allQuestions, newQs);
            console.log(
              `  ✅ Thành công: ${newQs.length} câu (Đã khớp ${matchedCount} đáp án).`,
            );
          }
        } catch (err) {
          console.error(`❌ Lỗi khi đọc file ${fileName}:`, err.message);
        }
      }
    }
  }

  // 3. Lưu database
  fs.writeFileSync(DB_PATH, JSON.stringify(allQuestions, null, 2));
  fs.writeFileSync(AUDIO_PATH, JSON.stringify(allAudio, null, 2));
  console.log(
    `✅ Thành công! Tổng cộng: ${allQuestions.length} câu hỏi trong kho.`,
  );
}

async function extractText(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") return await extractPdfText(filePath);
  if (ext === ".docx") {
    const res = await mammoth.extractRawText({ path: filePath });
    return res.value;
  }
  if (ext === ".txt") return fs.readFileSync(filePath, "utf8");
  if ([".jpg", ".png"].includes(ext)) return await extractImageText(filePath);
  return "";
}

function detectExamKey(lv, fileName) {
  // Ưu tiên tìm số kỳ thi (Round) có 2 chữ số hoặc đi kèm 'th', '회', 'kỳ'
  // Tránh lấy nhầm số '1' hoặc '2' từ chữ TOPIK I/II
  const cleanName = fileName.replace(/topik\s*[iI12]+/gi, "");
  const match = cleanName.match(/(\d+)/);

  let round = "UK";
  if (match) {
    round = match[1].padStart(2, "0"); // Chuẩn hóa về 2 chữ số: 35, 60...
  }

  const lvKey = lv.toUpperCase().replace("TOPIK", ""); // Trả về 1 hoặc 2
  return `TOPIK${lvKey}_${round}`;
}

function mergeData(existing, news) {
  const map = new Map(existing.map((q) => [q.id, q]));
  news.forEach((q) => map.set(q.id, q));
  return Array.from(map.values());
}

run().catch(console.error);

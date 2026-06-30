const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");
const ocrEngine = require("./ocr-engine");

const CACHE_DIR = path.join(__dirname, "knowledge-db/ocr-cache");

// Tạo thư mục cache nếu chưa có
if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

/**
 * PDF Reader: Tự động chuyển đổi giữa Text Mode và OCR Mode
 */
async function extractPdfText(filePath) {
  const fileName = path.basename(filePath);
  const cachePath = path.join(CACHE_DIR, fileName.replace(".pdf", ".txt"));

  // 1. Kiểm tra Cache
  if (fs.existsSync(cachePath)) {
    console.log(`📦 Đọc từ Cache: ${path.basename(cachePath)}`);
    return fs.readFileSync(cachePath, "utf8");
  }

  const dataBuffer = fs.readFileSync(filePath);
  let text = "";
  const savedWindow = global.window;
  delete global.window;

  try {
    // 2. Nạp thư viện theo cách tương thích ngược (Backward compatible)
    try {
      delete require.cache[require.resolve("pdf-parse")];
    } catch (e) {}
    
    const pdfExtractor = require("pdf-parse");
    const parseFunc =
      typeof pdfExtractor === "function"
        ? pdfExtractor
        : pdfExtractor.default && typeof pdfExtractor.default === "function"
          ? pdfExtractor.default
          : null;
    if (!parseFunc) throw new Error("Không thể khởi tạo bộ đọc PDF.");
    const data = await parseFunc(dataBuffer);
    text = data.text.trim();

    // 3. Thông báo chi tiết văn bản đọc được
    if (text.length > 0) {
      const pageCount = data.numpages || "??";
      console.log(
        `📄 PDF TEXT: "${fileName}" [${pageCount} trang, ${text.length} ký tự]`,
      );
    } else {
      console.warn(
        `⚠️ Cảnh báo: PDF "${fileName}" không chứa văn bản lớp (Text layer). Có thể là file scan.`,
      );
    }

    // 4. Lưu Cache nếu thành công
    if (text && text.length > 10) {
      fs.writeFileSync(cachePath, text, "utf8");
    }

    return text;
  } catch (err) {
    console.error(`❌ Không đọc được PDF: "${fileName}" -`, err.message);
    return "";
  } finally {
    if (savedWindow) global.window = savedWindow;
  }
}

/**
 * Image Reader: OCR trực tiếp cho các định dạng ảnh (JPG, PNG, WEBP)
 */
async function extractImageText(filePath) {
  const fileName = path.basename(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const cachePath = path.join(CACHE_DIR, fileName.replace(ext, ".txt"));

  if (fs.existsSync(cachePath)) {
    console.log(`📦 Đọc từ Cache: ${path.basename(cachePath)}`);
    return fs.readFileSync(cachePath, "utf8");
  }

  console.log(`🖼  IMAGE OCR MODE: "${fileName}"`);
  try {
    const text = await ocrEngine.recognize([filePath]);
    if (text && text.length > 10) {
      fs.writeFileSync(cachePath, text, "utf8");
    }
    return text;
  } catch (err) {
    console.error(`❌ Không đọc được ảnh: "${fileName}" -`, err.message);
    return "";
  }
}

module.exports = { extractPdfText, extractImageText };

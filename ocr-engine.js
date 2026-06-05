const Tesseract = require("tesseract.js");

let workerInstance = null;

// Khởi tạo và tái sử dụng Worker duy nhất để tránh overhead tạo/tắt tiến trình (tăng tốc độ gấp 10 lần)
async function getWorker() {
  if (!workerInstance) {
    console.log("⚙️  Đang khởi tạo Tesseract OCR Worker ngoại tuyến...");
    workerInstance = await Tesseract.createWorker("kor+eng");
  }
  return workerInstance;
}

/**
 * OCR Engine: Nhận diện chữ tiếng Hàn và tiếng Anh từ ảnh ngoại tuyến
 */
module.exports = {
  async recognize(imageSources) {
    let worker;
    try {
      worker = await getWorker();
    } catch (e) {
      console.error("❌ Không thể khởi tạo Tesseract worker, tạo mới fallback...", e.message);
      worker = await Tesseract.createWorker("kor+eng");
    }

    let fullText = "";
    try {
      for (let i = 0; i < imageSources.length; i++) {
        if (imageSources.length > 1) {
          console.log(`📸 Đang OCR nguồn ${i + 1}/${imageSources.length}...`);
        }
        const {
          data: { text },
        } = await worker.recognize(imageSources[i]);
        fullText += text + "\n";
      }
    } catch (error) {
      console.error("❌ Lỗi trong quá trình OCR:", error.message);
    }

    return this.cleanText(fullText);
  },

  cleanText(text) {
    return text
      .replace(/\r/g, "")
      .replace(/([^\n])\n([^\n])/g, "$1 $2") // Nối các dòng bị ngắt quãng
      .replace(/\s+/g, " ")
      .trim();
  },
};

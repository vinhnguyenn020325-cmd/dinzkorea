/**
 * Intent Detector: Xác định người dùng muốn hỏi gì
 */
module.exports = {
  detect(query) {
    const text = query.toLowerCase().normalize("NFC").trim();

    // 1. NGỮ PHÁP (Grammar)
    if (
      text.includes("ngữ pháp") ||
      text.includes("cấu trúc") ||
      text.includes("mẫu câu") ||
      text.includes("cách dùng") ||
      text.includes("khi nào dùng") ||
      text.includes("phân biệt")
    ) {
      return "grammar";
    }

    // 2. TỪ VỰNG (Vocabulary)
    if (
      text.includes("nghĩa là gì") ||
      text.includes("là gì") ||
      text.includes("nghĩa của từ") ||
      text.includes("dịch") ||
      text.includes("tiếng hàn là") ||
      text.includes("sang tiếng hàn") ||
      text.includes("nghĩa tiếng việt") ||
      text.includes("dịch sang") ||
      text.includes("từ này")
    ) {
      return "vocabulary";
    }

    // 3. SỬA LỖI (Correction)
    if (
      text.includes("sửa câu") ||
      text.includes("sai ở đâu") ||
      text.includes("viết lại") ||
      text.includes("kiểm tra câu") ||
      text.includes("đúng chưa") ||
      text.includes("tự nhiên không")
    ) {
      return "correction";
    }

    // 4. PHÁT ÂM (Pronunciation)
    if (
      text.includes("phát âm") ||
      text.includes("đọc là") ||
      text.includes("đọc như thế nào") ||
      text.includes("nói như thế nào")
    ) {
      return "pronunciation";
    }

    // 5. HỘI THOẠI (Conversation) - Nhận diện các câu chào hỏi hoặc yêu cầu roleplay
    const talkKeywords = [
      "hội thoại",
      "giao tiếp",
      "nói chuyện",
      "tâm sự",
      "luyện nói",
      "chào",
      "hi ",
      "hello",
      "khỏe không",
      "ơn bạn",
      "tạm biệt",
      "안녕",
      "대화",
      "말하기",
      "연습",
      "반가워",
      "잘 자",
      "잘 있어",
      "고마워",
    ];

    if (talkKeywords.some((kw) => text.includes(kw))) {
      return "conversation";
    }

    // Mặc định là tìm kiếm kiến thức chung trong sách
    return "general_knowledge";
  },
};

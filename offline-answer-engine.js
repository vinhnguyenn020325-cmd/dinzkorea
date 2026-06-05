/**
 * Offline Answer Engine: Định dạng câu trả lời chuẩn, không lan man.
 */
module.exports = {
  formatResponse(result) {
    if (!result || result.score < 100) return null;

    if (result.type === "vocabulary" || result.type === "vocabulary") {
      return `Từ: ${result.korean}
Nghĩa: ${result.vietnamese}
Ví dụ: ${result.example_ko || "Chưa có"}
Dịch ví dụ: ${result.example_vi || "Chưa có"}
Nguồn: ${result.source}`;
    }

    if (result.type === "grammar") {
      return `Ngữ pháp: ${result.korean}
Nghĩa: ${result.vietnamese}
Cách dùng: ${result.usage || "Xem trong nguồn"}
Ví dụ: ${result.example_ko || "Chưa có"}
Dịch ví dụ: ${result.example_vi || "Chưa có"}
Nguồn: ${result.source}`;
    }

    return null;
  },
};

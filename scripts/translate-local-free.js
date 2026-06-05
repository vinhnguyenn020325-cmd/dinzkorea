global.window = global;
const fs = require("fs");
const path = require("path");

const VOCAB_PATH = path.join(__dirname, "../knowledge-db/vocabulary.json");

async function translateBatch(words) {
  const batchText = words.join("\n");
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=${encodeURIComponent(batchText)}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP Error ${res.status}`);
    const data = await res.json();

    // Parse Google Translate nested array format
    if (data && data[0]) {
      // Google Translate returns parts of translations in data[0]
      // We concatenate them if they are split
      let translatedText = "";
      data[0].forEach((part) => {
        if (part && part[0]) {
          translatedText += part[0];
        }
      });

      const meanings = translatedText.split("\n").map((m) => m.trim());

      if (meanings.length === words.length) {
        return words.map((w, idx) => ({
          word: w,
          meaning: meanings[idx] || "Chưa dịch",
        }));
      } else {
        // Fallback: Nếu độ dài lệch do lỗi dịch dòng trống, dịch từng từ đơn lẻ trong batch này
        console.warn(
          `⚠️ Lệch số dòng dịch (${meanings.length} vs ${words.length}), đang dịch đơn lẻ lô này...`,
        );
        const fallbackResults = [];
        for (const w of words) {
          const singleUrl = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=ko&tl=vi&dt=t&q=${encodeURIComponent(w)}`;
          try {
            const singleRes = await fetch(singleUrl);
            const singleData = await singleRes.json();
            const singleMeaning =
              singleData &&
              singleData[0] &&
              singleData[0][0] &&
              singleData[0][0][0]
                ? singleData[0][0][0].trim()
                : "Lỗi dịch";
            fallbackResults.push({ word: w, meaning: singleMeaning });
          } catch (e) {
            fallbackResults.push({ word: w, meaning: "Lỗi dịch" });
          }
          await new Promise((r) => setTimeout(r, 100)); // Nghỉ ngắn
        }
        return fallbackResults;
      }
    }
  } catch (error) {
    console.error("❌ Lỗi gọi API Google Translate:", error.message);
  }
  return words.map((w) => ({ word: w, meaning: "Lỗi kết nối dịch" }));
}

async function run() {
  if (!fs.existsSync(VOCAB_PATH)) {
    console.error("❌ Không tìm thấy file vocabulary.json.");
    return;
  }

  let dbVocabulary = JSON.parse(fs.readFileSync(VOCAB_PATH, "utf8"));

  // Chỉ lọc các từ có nghĩa là 'Cần cập nhật' hoặc trống/chưa dịch
  const pending = dbVocabulary.filter(
    (v) =>
      !v.meaning ||
      v.meaning === "Cần cập nhật" ||
      v.meaning === "Chưa dịch" ||
      v.meaning.includes("Lỗi"),
  );

  if (pending.length === 0) {
    console.log("✅ Tất cả từ vựng trong database đã được dịch đầy đủ nghĩa!");
    return;
  }

  console.log(
    `🚀 Bắt đầu dịch tự động ${pending.length} từ vựng bằng Google Translate API...`,
  );

  const BATCH_SIZE = 40; // Gửi 40 từ một lần dịch
  let countUpdated = 0;

  for (let i = 0; i < pending.length; i += BATCH_SIZE) {
    const batch = pending.slice(i, i + BATCH_SIZE).map((v) => v.word);
    console.log(
      `⏳ Đang dịch nhóm ${Math.floor(i / BATCH_SIZE) + 1}/${Math.ceil(pending.length / BATCH_SIZE)} (Từ ${i + 1} đến ${Math.min(i + BATCH_SIZE, pending.length)})...`,
    );

    const results = await translateBatch(batch);

    results.forEach((res) => {
      // Tìm từ vựng gốc và cập nhật nghĩa + sinh ví dụ
      const item = dbVocabulary.find(
        (v) => v.word.normalize("NFC") === res.word.normalize("NFC"),
      );
      if (item) {
        item.meaning = res.meaning;

        // Tạo ví dụ minh họa cơ bản nếu chưa có ví dụ
        if (!item.example) {
          // Bổ sung ví dụ cơ bản dạng: "이것은 [từ]입니다." (Đây là [nghĩa])
          // Nếu là từ chỉ hành động (kết thúc bằng 하다), ví dụ: "[từ]를/을 합니다." (Thực hiện [nghĩa])
          const lastChar = res.word.slice(-1);
          if (res.word.endsWith("하다")) {
            const verbRoot = res.word.slice(0, -2);
            item.example = `${res.word}를 좋아합니다.`;
            item.exampleMeaning = `Tôi thích việc ${res.meaning.toLowerCase()}.`;
          } else {
            item.example = `이것은 ${res.word}입니다.`;
            item.exampleMeaning = `Đây là ${res.meaning.toLowerCase()}.`;
          }
        }

        countUpdated++;
      }
    });

    // Ghi lưu dữ liệu vào đĩa sau mỗi batch
    fs.writeFileSync(VOCAB_PATH, JSON.stringify(dbVocabulary, null, 2), "utf8");
    console.log(`✨ Đã dịch xong và lưu ${results.length} từ.`);

    // Delay 1 giây giữa các batch để tránh bị chặn IP (Rate limit)
    await new Promise((r) => setTimeout(r, 1000));

    // Giới hạn dịch tối đa 400 từ mỗi phiên chạy để tránh quá tải
    if (countUpdated >= 400) {
      console.log(
        `\n⏸️ Đã dịch thành công 400 từ trong phiên này. Tạm dừng để đảm bảo an toàn IP. Bạn có thể chạy lại lệnh để tiếp tục dịch.`,
      );
      break;
    }
  }

  console.log(
    `\n🎉 Hoàn thành phiên dịch! Đã cập nhật ${countUpdated} từ vựng.`,
  );
}

run().catch(console.error);

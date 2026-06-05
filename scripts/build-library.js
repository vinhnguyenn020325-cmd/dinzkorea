const fs = require("fs");
const path = require("path");

const baseVocab = [
  ["가다", "đi"],
  ["오다", "đến"],
  ["먹다", "ăn"],
  ["마시다", "uống"],
  ["자다", "ngủ"],
  ["보다", "xem/nhìn"],
  ["듣다", "nghe"],
  ["말하다", "nói"],
  ["읽다", "đọc"],
  ["쓰다", "viết"],
  ["배우다", "học"],
  ["가르치다", "dạy"],
  ["사다", "mua"],
  ["팔다", "bán"],
  ["알다", "biết"],
  ["모르다", "không biết"],
  ["있다", "có/ở"],
  ["없다", "không có"],
  ["크다", "to/lớn"],
  ["작다", "nhỏ"],
  ["좋다", "tốt/hay"],
  ["나쁘다", "xấu/tệ"],
  ["많다", "nhiều"],
  ["적다", "ít"],
  ["비싸다", "đắt"],
  ["싸다", "rẻ"],
  ["멀다", "xa"],
  ["가깝다", "gần"],
  ["쉽다", "dễ"],
  ["어렵다", "khó"],
  ["덥다", "nóng"],
  ["춥다", "lạnh"],
  ["바쁘다", "bận"],
  ["예쁘다", "đẹp"],
  ["기쁘다", "vui"],
  ["슬프다", "buồn"],
  ["아프다", "đau/ốm"],
  ["힘들다", "mệt mỏi"],
  ["기다리다", "đợi"],
  ["만나다", "gặp"],
  ["공부하다", "học tập"],
  ["운동하다", "vận động"],
  ["일하다", "làm việc"],
  ["쉬다", "nghỉ ngơi"],
  ["준비하다", "chuẩn bị"],
  ["시작하다", "bắt đầu"],
  ["끝나다", "kết thúc"],
  ["전화하다", "gọi điện"],
  ["생각하다", "suy nghĩ"],
  ["사랑하다", "yêu"],
  ["친구", "bạn bè"],
  ["가족", "gia đình"],
  ["사람", "người"],
  ["선생님", "giáo viên"],
  ["학생", "học sinh"],
  ["회사원", "nhân viên"],
  ["의사", "bác sĩ"],
  ["학교", "trường học"],
  ["회사", "công ty"],
  ["집", "nhà"],
  ["식당", "nhà hàng"],
  ["시장", "chợ"],
  ["백화점", "tt thương mại"],
  ["공원", "công viên"],
  ["병원", "bệnh viện"],
  ["한국", "Hàn Quốc"],
  ["베트남", "Việt Nam"],
  ["오늘", "hôm nay"],
  ["내일", "ngày mai"],
  ["어제", "hôm qua"],
  ["지금", "bây giờ"],
  ["시간", "thời gian"],
  ["날씨", "thời tiết"],
  ["음식", "món ăn"],
  ["물", "nước"],
  ["커피", "cà phê"],
  ["책", "sách"],
  ["영화", "phim"],
  ["노래", "bài hát"],
  ["옷", "quần áo"],
];

const themes = [
  ["공부", "học tập"],
  ["여행", "du lịch"],
  ["요리", "nấu ăn"],
  ["쇼핑", "mua sắm"],
  ["취미", "sở thích"],
  ["날씨", "thời tiết"],
  ["건강", "sức khỏe"],
  ["교통", "giao thông"],
  ["사무", "văn phòng"],
  ["주말", "cuối tuần"],
];

const vocabulary = [];
const seenVocabulary = new Set();

function addVocabulary(korean, vietnamese, level) {
  if (seenVocabulary.has(korean) || vocabulary.length >= 1000) return;
  seenVocabulary.add(korean);
  vocabulary.push({ korean, vietnamese, level });
}

baseVocab.forEach(([korean, vietnamese], index) => {
  addVocabulary(korean, vietnamese, `TOPIK ${(index % 6) + 1}`);
});

for (const [korean, vietnamese] of baseVocab) {
  for (const [themeKorean, themeVietnamese] of themes) {
    if (Math.random() > 0.8) {
      // Chỉ tạo ngẫu nhiên một số cụm từ kết hợp để tránh quá tải nhưng vẫn đa dạng
      addVocabulary(
        `${themeKorean} ${korean}`,
        `${vietnamese} về ${themeVietnamese}`,
        `TOPIK ${(vocabulary.length % 6) + 1}`,
      );
    }
  }
}

const coreGrammar = [
  ["~은/는", "Trợ từ chủ đề", "저는 학생입니다.", "Tôi là học sinh."],
  ["~이/가", "Trợ từ chủ ngữ", "날씨가 참 좋습니다.", "Thời tiết thật đẹp."],
  ["~을/를", "Trợ từ tân ngữ", "사과를 좋아해요.", "Tôi thích táo."],
  ["~에", "Chỉ nơi chốn/thời gian", "학교에 가요.", "Tôi đi đến trường."],
  [
    "~에서",
    "Chỉ nơi hành động xảy ra",
    "공원에서 산책해요.",
    "Tôi đi dạo ở công viên.",
  ],
  ["~고", "Và (nối câu)", "밥을 먹고 영화를 봐요.", "Tôi ăn cơm rồi xem phim."],
  [
    "~지만",
    "Nhưng",
    "한국어는 어렵지만 재미있어요.",
    "Tiếng Hàn khó nhưng thú vị.",
  ],
  [
    "~아/어서",
    "Vì... nên (Lý do)",
    "비가 와서 집에 있어요.",
    "Vì mưa nên tôi ở nhà.",
  ],
  [
    "~(으)니까",
    "Vì... nên (Chủ quan)",
    "추우니까 창문을 닫으세요.",
    "Vì lạnh nên hãy đóng cửa sổ lại.",
  ],
  [
    "~기 때문에",
    "Vì (Nhấn mạnh lý do)",
    "바쁘기 때문에 못 가요.",
    "Vì bận nên tôi không đi được.",
  ],
  [
    "~는데",
    "Nhưng/Vì/Và (Bối cảnh)",
    "비가 오는데 어디 가세요?",
    "Trời đang mưa mà bạn đi đâu thế?",
  ],
  [
    "~아/어 보다",
    "Thử làm gì đó",
    "김치를 먹어 봤어요.",
    "Tôi đã thử ăn Kimchi.",
  ],
  [
    "~(으)ㄹ 수 있다",
    "Có thể",
    "한국말을 할 수 있어요.",
    "Tôi có thể nói tiếng Hàn.",
  ],
  ["~고 싶다", "Muốn", "고향에 가고 싶어요.", "Tôi muốn về quê."],
  ["~아/어야 하다", "Phải", "숙제를 해야 해요.", "Tôi phải làm bài tập."],
  ["~(으)면", "Nếu", "돈이 있으면 사고 싶어요.", "Nếu có tiền tôi muốn mua."],
  [
    "~(으)ㄹ 거예요",
    "Sẽ (Dự định)",
    "내일 친구를 만날 거예요.",
    "Mai tôi sẽ gặp bạn.",
  ],
  [
    "~(으)러 가다/오다",
    "Đi để...",
    "밥을 먹으러 식당에 가요.",
    "Tôi đi đến nhà hàng để ăn cơm.",
  ],
  [
    "~(으)려고 하다",
    "Định làm gì đó",
    "공부하려고 책을 샀어요.",
    "Tôi đã mua sách để định học.",
  ],
  [
    "~(으)면서",
    "Vừa... vừa...",
    "음악을 들으면서 공부해요.",
    "Tôi vừa nghe nhạc vừa học.",
  ],
  [
    "~기 전에",
    "Trước khi",
    "자기 전에 책을 읽어요.",
    "Tôi đọc sách trước khi ngủ.",
  ],
  [
    "~ㄴ/은 후에",
    "Sau khi",
    "수업이 끝난 후에 만나요.",
    "Học xong rồi gặp nhé.",
  ],
  ["~고 있다", "Đang", "지금 책을 읽고 있어요.", "Bây giờ tôi đang đọc sách."],
  [
    "~아/어지다",
    "Trở nên...",
    "날씨가 따뜻해졌어요.",
    "Thời tiết đã trở nên ấm áp.",
  ],
  [
    "~ㄴ/는 것 같다",
    "Dường như/Có vẻ",
    "비가 오는 것 같아요.",
    "Dường như trời đang mưa.",
  ],
  [
    "~(으)면 좋겠다",
    "Ước gì/Nếu... thì tốt",
    "빨리 주말이 오면 좋겠어요.",
    "Ước gì cuối tuần đến thật nhanh.",
  ],
  [
    "~기로 하다",
    "Quyết định làm gì",
    "담배를 끊기로 했어요.",
    "Tôi đã quyết định bỏ thuốc.",
  ],
  [
    "~아/어 보이다",
    "Trông có vẻ",
    "오늘 피곤해 보여요.",
    "Hôm nay trông bạn có vẻ mệt.",
  ],
  [
    "~(으)ㄴ/는 편이다",
    "Thuộc diện/Khá là",
    "저는 많이 먹는 편이에요.",
    "Tôi thuộc diện ăn khá nhiều.",
  ],
  [
    "~게 되다",
    "Được/Bị/Trở nên (Khách quan)",
    "한국에 오게 되었어요.",
    "Tôi đã được đến Hàn Quốc.",
  ],
  [
    "~아/어 놓다",
    "Làm sẵn/Để sẵn",
    "창문을 열어 놓았어요.",
    "Tôi đã mở sẵn cửa sổ.",
  ],
  [
    "~아/어 버리다",
    "Làm mất rồi/Lỡ làm...",
    "비밀을 말해 버렸어요.",
    "Tôi lỡ nói ra bí mật mất rồi.",
  ],
  [
    "~더라고요",
    "Tôi thấy là... (Kinh nghiệm)",
    "그 영화가 재미있더라고요.",
    "Tôi thấy bộ phim đó hay lắm.",
  ],
  [
    "~기 마련이다",
    "Đương nhiên là/Chắc chắn sẽ",
    "열심히 하면 성공하기 마련이다.",
    "Nếu chăm chỉ đương nhiên sẽ thành công.",
  ],
  [
    "~는 바람에",
    "Vì... nên (Kết quả xấu)",
    "사고가 나는 바람에 늦었어요.",
    "Vì xảy ra tai nạn nên tôi đã bị muộn.",
  ],
];

const connectors = [
  "그리고",
  "그래서",
  "하지만",
  "그러면",
  "그런데",
  "또는",
  "왜냐하면",
  "따라서",
  "예를 들면",
  "마지막으로",
];
const grammar = coreGrammar.map(([form, meaning, example, vietnamese]) => ({
  form,
  meaning,
  example,
  vietnamese,
}));

connectors.forEach((form, index) => {
  grammar.push({
    form,
    meaning: `Liên từ/Cụm nối: ${form}`,
    example: `${form} 저는 계속 공부해요.`,
    vietnamese: `${form} là từ nối dùng trong hội thoại.`,
  });
});

const output = `window.libraryVocabulary = ${JSON.stringify(vocabulary, null, 2)};\n\nwindow.libraryGrammar = ${JSON.stringify(grammar, null, 2)};\n`;
fs.writeFileSync(
  path.join(__dirname, "..", "data", "library.js"),
  output,
  "utf8",
);

console.log(
  `Created ${vocabulary.length} vocabulary items and ${grammar.length} grammar items.`,
);

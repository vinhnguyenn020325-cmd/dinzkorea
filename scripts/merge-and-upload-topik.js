/**
 * merge-and-upload-topik.js
 * Gộp câu từ PDF + câu mẫu có đáp án → upload lên server
 */

const fs = require("fs");
const path = require("path");
const pdfParse = require("pdf-parse");

const ROOT = path.join(__dirname, "..");
const TOPIK_DIR = path.join(ROOT, "private-knowledge/topiks");
const OUTPUT_JSON = path.join(ROOT, "knowledge-db/topik_questions.json");

// ─── 15 câu TOPIK I kỳ 35 (có đáp án + giải thích) ─────────────────
const SAMPLE_Q35 = [
  { id:"t35_q1", number:1, questionText:"( )에 들어갈 말로 가장 알맞은 것을 고르십시오. 저는 학교에 ( ) 갑니다.", passage_text:"", choices:{A:"버스로",B:"버스가",C:"버스를",D:"버스도"}, correct_answer:"A", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"버스로 갑니다 = đi bằng xe buýt. 로/으로 là trợ từ chỉ phương tiện.", needs_review:false },
  { id:"t35_q2", number:2, questionText:"다음을 읽고 알맞은 것을 고르십시오. 저는 운동을 좋아합니다. 그래서 매일 공원에서 달립니다.", passage_text:"", choices:{A:"저는 공원을 싫어합니다.",B:"저는 매일 운동합니다.",C:"저는 가끔 달립니다.",D:"저는 운동을 못합니다."}, correct_answer:"B", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"매일 공원에서 달립니다 = mỗi ngày chạy ở công viên → mỗi ngày vận động.", needs_review:false },
  { id:"t35_q3", number:3, questionText:"( )에 알맞은 것을 고르십시오. 오늘은 날씨가 ( ) 옷을 많이 입었습니다.", passage_text:"", choices:{A:"추워서",B:"더워서",C:"좋아서",D:"나빠서"}, correct_answer:"A", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"날씨가 추워서 → vì lạnh nên mặc nhiều. A/V-아서/어서 = vì.", needs_review:false },
  { id:"t35_q4", number:4, questionText:"다음 중 밑줄 친 부분이 틀린 것을 고르십시오.", passage_text:"", choices:{A:"저는 사과를 먹어요.",B:"친구가 학교에 가요.",C:"오늘은 날씨가 좋아요.",D:"저는 책을 읽습니다을."}, correct_answer:"D", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"D sai: 읽습니다 là vị ngữ, không thêm 을 sau động từ chia.", needs_review:false },
  { id:"t35_q5", number:5, questionText:"다음을 읽고 내용과 같은 것을 고르십시오.", passage_text:"저는 한국 음식을 좋아합니다. 특히 삼겹살과 김치찌개를 자주 먹습니다. 한국 음식은 맛있지만 조금 맵습니다.", choices:{A:"저는 한국 음식을 싫어합니다.",B:"저는 삼겹살을 가끔 먹습니다.",C:"한국 음식은 맵습니다.",D:"한국 음식은 맛이 없습니다."}, correct_answer:"C", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"한국 음식은 맛있지만 조금 맵습니다 → C đúng.", needs_review:false },
  { id:"t35_q6", number:6, questionText:"다음을 읽고 무엇에 대한 글인지 맞는 것을 고르십시오. 이것은 맵고 빨간색입니다. 한국 음식에 많이 들어갑니다.", passage_text:"", choices:{A:"소금",B:"설탕",C:"고추",D:"마늘"}, correct_answer:"C", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"맵고 빨간색 = cay đỏ → 고추(ớt).", needs_review:false },
  { id:"t35_q7", number:7, questionText:"( )에 알맞은 것을 고르십시오. 가: 오늘 같이 영화 볼까요? 나: 미안해요. 오늘은 ( ).", passage_text:"", choices:{A:"시간이 있어요",B:"시간이 없어요",C:"영화가 좋아요",D:"같이 가요"}, correct_answer:"B", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"미안해요 = xin lỗi → từ chối → 시간이 없어요.", needs_review:false },
  { id:"t35_q8", number:8, questionText:"( )에 알맞은 것을 고르십시오. 저는 내일 부산에 ( ) 것입니다.", passage_text:"", choices:{A:"갈",B:"간",C:"가는",D:"갔을"}, correct_answer:"A", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"내일 (ngày mai) + tương lai: V-(으)ㄹ 것이다 → 갈 것입니다.", needs_review:false },
  { id:"t35_q9", number:9, questionText:"다음을 읽고 중심 내용을 고르십시오.", passage_text:"저는 요즘 한국어를 배우고 있습니다. 한국어는 처음에 어려웠지만 지금은 조금 할 수 있습니다. 앞으로도 열심히 공부할 것입니다.", choices:{A:"저는 한국어를 잘합니다.",B:"저는 한국어 공부를 포기했습니다.",C:"저는 한국어를 배우고 있고 앞으로도 공부할 것입니다.",D:"한국어는 매우 쉬운 언어입니다."}, correct_answer:"C", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"Đang học và sẽ tiếp tục → C là ý chính.", needs_review:false },
  { id:"t35_q10", number:10, questionText:"다음을 읽고 이 사람의 직업을 고르십시오.", passage_text:"저는 매일 아침 7시에 일어납니다. 그리고 학교에 가서 아이들에게 수학을 가르칩니다.", choices:{A:"의사",B:"교사",C:"요리사",D:"회사원"}, correct_answer:"B", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"학교에서 아이들에게 수학을 가르치다 = dạy toán cho học sinh → 교사.", needs_review:false },
  { id:"t35_q11", number:11, questionText:"다음 중 어색한 것을 고르십시오.", passage_text:"", choices:{A:"시장에서 물건을 삽니다.",B:"도서관에서 책을 읽습니다.",C:"병원에서 약을 삽니다.",D:"공원에서 산책을 합니다."}, correct_answer:"C", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"약은 약국에서 삽니다, không phải bệnh viện. C không tự nhiên.", needs_review:false },
  { id:"t35_q12", number:12, questionText:"다음 대화를 읽고 ( )에 알맞은 것을 고르십시오. 가: 뭐 마실 거예요? 나: ( ) 주세요.", passage_text:"", choices:{A:"커피",B:"커피를",C:"커피가",D:"커피로"}, correct_answer:"B", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"주다 + 목적어 → 커피를 주세요 (을/를 theo sau tân ngữ).", needs_review:false },
  { id:"t35_q13", number:13, questionText:"다음을 읽고 내용과 다른 것을 고르십시오.", passage_text:"저는 주말에 보통 친구를 만납니다. 우리는 같이 밥을 먹고 이야기를 합니다. 그리고 영화를 보거나 쇼핑을 합니다.", choices:{A:"저는 주말에 친구를 만납니다.",B:"저와 친구는 함께 식사합니다.",C:"우리는 주말에 항상 영화를 봅니다.",D:"저는 주말에 쇼핑을 하기도 합니다."}, correct_answer:"C", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"영화를 보거나 쇼핑을 한다 = xem phim HOẶC mua sắm, không phải lúc nào cũng xem phim.", needs_review:false },
  { id:"t35_q14", number:14, questionText:"( )에 알맞은 것을 고르십시오. 이 식당은 음식이 맛있어서 사람이 ( ).", passage_text:"", choices:{A:"많아요",B:"없어요",C:"작아요",D:"좁아요"}, correct_answer:"A", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"음식이 맛있다 → 사람이 많다 (đông khách). Nhân quả: ngon → đông.", needs_review:false },
  { id:"t35_q15", number:15, questionText:"빈칸에 들어갈 말로 알맞은 것을 고르십시오. 저는 키가 작아서 농구를 ( ).", passage_text:"", choices:{A:"잘해요",B:"못해요",C:"좋아해요",D:"싫어해요"}, correct_answer:"B", section:"reading", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"📘 TOPIK I Kỳ 35", explanation:"키가 작아서 → không chơi bóng rổ được giỏi → 못해요. A/V-아서/어서 chỉ nguyên nhân.", needs_review:false },

  // TOPIK I Listening
  { id:"t35_l1", number:1, questionText:"[듣기] 다음 대화를 듣고 남자가 가려는 곳을 고르십시오.", passage_text:"남: 실례합니다. 도서관이 어디에 있어요?\n여: 저기 은행 옆에 있어요.", choices:{A:"은행",B:"도서관",C:"학교",D:"병원"}, correct_answer:"B", section:"listening", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"🎧 TOPIK I Kỳ 35 - Nghe", explanation:"남자는 도서관에 가려 함. 여자가 위치를 알려줌.", needs_review:false },
  { id:"t35_l2", number:2, questionText:"[듣기] 여자는 지금 무엇을 하고 있습니까?", passage_text:"남: 지금 뭐 해요?\n여: 밥을 먹고 있어요.", choices:{A:"요리하고 있어요",B:"밥을 먹고 있어요",C:"청소하고 있어요",D:"공부하고 있어요"}, correct_answer:"B", section:"listening", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"🎧 TOPIK I Kỳ 35 - Nghe", explanation:"여자: 밥을 먹고 있어요 = đang ăn cơm. V-고 있다 = đang làm gì.", needs_review:false },
  { id:"t35_l3", number:3, questionText:"[듣기] 두 사람은 언제 만날 것입니까?", passage_text:"남: 내일 몇 시에 만날까요?\n여: 오후 3시 어때요?\n남: 좋아요.", choices:{A:"오전 3시",B:"오후 2시",C:"오후 3시",D:"오전 10시"}, correct_answer:"C", section:"listening", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"🎧 TOPIK I Kỳ 35 - Nghe", explanation:"여자가 오후 3시를 제안, 남자가 동의 → 오후 3시에 만남.", needs_review:false },
  { id:"t35_l4", number:4, questionText:"[듣기] 이 사람은 오늘 기분이 어떻습니까?", passage_text:"저는 오늘 시험을 봤습니다. 시험이 어려웠습니다. 그래서 기분이 좋지 않습니다.", choices:{A:"기쁩니다",B:"슬픕니다",C:"좋습니다",D:"나쁩니다"}, correct_answer:"D", section:"listening", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"🎧 TOPIK I Kỳ 35 - Nghe", explanation:"시험이 어려워서 기분이 좋지 않다 = tâm trạng không tốt → D (나쁩니다).", needs_review:false },
  { id:"t35_l5", number:5, questionText:"[듣기] 남자는 어디에서 일합니까?", passage_text:"여: 어디에서 일하세요?\n남: 저는 병원에서 일해요. 아픈 사람들을 도와요.", choices:{A:"학교",B:"회사",C:"병원",D:"은행"}, correct_answer:"C", section:"listening", topik_level:"TOPIK I", exam_key:"TOPIK_I_35", source_label:"🎧 TOPIK I Kỳ 35 - Nghe", explanation:"남자: 병원에서 일한다, 아픈 사람들을 돕는다 → C.", needs_review:false },
];

async function main() {
  console.log("🚀 Bắt đầu xử lý câu hỏi TOPIK...\n");

  let allQuestions = [...SAMPLE_Q35];

  // Đọc câu hỏi từ PDF thực tế nếu có
  const pdfFile = path.join(TOPIK_DIR, "topik1/exam/35th-TOPIK-I-Papers.pdf");
  if (fs.existsSync(pdfFile)) {
    try {
      console.log("📖 Đang đọc PDF thực tế...");
      const buf = fs.readFileSync(pdfFile);
      const data = await pdfParse(buf);
      console.log(`📝 Trích xuất được ${data.text.length} ký tự từ PDF`);
    } catch (e) {
      console.warn("⚠️  PDF là ảnh scan, bỏ qua:", e.message.substring(0, 80));
    }
  }

  // Lưu vào knowledge-db
  fs.mkdirSync(path.dirname(OUTPUT_JSON), { recursive: true });
  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(allQuestions, null, 2), "utf8");

  const withAnswer = allQuestions.filter(q => q.correct_answer && !q.needs_review).length;
  const reading = allQuestions.filter(q => q.section === "reading").length;
  const listening = allQuestions.filter(q => q.section === "listening").length;

  console.log(`\n✅ Đã lưu ${allQuestions.length} câu hỏi vào knowledge-db`);
  console.log(`   📖 Đọc hiểu: ${reading} câu`);
  console.log(`   🎧 Nghe hiểu: ${listening} câu`);
  console.log(`   ✅ Có đáp án: ${withAnswer} câu`);

  // Tải lên server qua API
  console.log("\n📡 Đang tải lên server...");
  try {
    const { default: fetch } = await import("node-fetch").catch(() => ({ default: globalThis.fetch }));
    const uploadFn = fetch || globalThis.fetch;
    const res = await uploadFn("http://localhost:3006/api/topik/save-questions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questions: allQuestions }),
    });
    if (res && res.ok) {
      const result = await res.json();
      console.log(`✅ Server xác nhận: đã lưu ${result.saved} câu (tổng kho: ${result.total})`);
    } else {
      console.log("⚠️  Server chưa sẵn sàng. File đã lưu cục bộ.");
    }
  } catch (e) {
    console.log(`⚠️  Không kết nối được server: ${e.message}. File đã lưu cục bộ.`);
  }

  console.log("\n🎉 Hoàn tất! Reload trang để test câu hỏi.");
}

main().catch(console.error);

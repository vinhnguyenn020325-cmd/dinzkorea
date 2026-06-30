// offline-example-generator.js
// Sinh ví dụ tự động KHÔNG dùng AI.
// Ý tưởng: dùng heuristics + template từ kho ngữ pháp/vocab.

function pickOne(arr) {
  return Array.isArray(arr) && arr.length ? arr[0] : null;
}

function normalizeSpaces(s) {
  return String(s || "")
    .replace(/\s+/g, " ")
    .trim();
}

function guessVocabKey(v) {
  return v?.korean || v?.word || v?.korean_form || "";
}

function guessVietKey(v) {
  return (
    v?.vietnamese || v?.meaning || v?.translation || v?.vietnameseMeaning || ""
  );
}

function extractPatternName(g) {
  // offline-search-engine map: grammar item có fields {korean, vietnamese, pattern, ...}
  return normalizeSpaces(g?.korean || g?.pattern || g?.form || "");
}

function extractMeaning(g) {
  return normalizeSpaces(g?.vietnamese || g?.meaning || g?.formMeaning || "");
}

function hasTemplateMarker(pattern) {
  // Một số pattern trong kho có thể dạng: "(으)ㄹ 수 있다" hoặc chứa placeholder
  return (
    pattern.includes("{vocab}") ||
    pattern.includes("<vocab>") ||
    pattern.includes("[vocab]")
  );
}

function applyVocabToPattern(pattern, vocabKo) {
  if (!pattern) return vocabKo;
  if (hasTemplateMarker(pattern)) {
    return pattern.replace(/\{vocab\}|<vocab>|\[vocab\]/gi, vocabKo).trim();
  }

  // Heuristic: nếu pattern có dạng "A(으)ㄹ 수 있다" thì thay A = vocab Ko
  // hoặc nếu pattern có chữ động từ mẫu thường là "하다/먹다/가다".
  // Ở đây ta cố gắng thay ký tự đầu trước khi có ngoặc.
  const bracketIdx = pattern.indexOf("(");
  if (bracketIdx > 0 && pattern.length <= 30) {
    const head = pattern.slice(0, bracketIdx).trim();
    if (head && /^[가-힣]+$/.test(head)) {
      return pattern.replace(head, vocabKo);
    }
  }

  // Fallback: ghép kiểu "<vocab> + <pattern>
  return `${vocabKo} ${pattern}`.replace(/\s+/g, " ").trim();
}

function guessSentenceAround(vocabKo, vocabVi, grammarPattern, grammarMeaning) {
  // Sinh câu theo heuristic theo loại grammar pattern
  // Không đảm bảo 100% ngữ pháp, nhưng tạo được ví dụ “ghép” hợp lý.

  const pat = (grammarPattern || "").replace(/\s+/g, " ").trim();

  // {vocab} + (으)세요 / (으)세요 / 아/어 주세요 / -도록 하다
  if (
    /(으)세요|세요$/i.test(pat) ||
    /주세요/i.test(pat) ||
    /-(아|어) 주세요/.test(pat)
  ) {
    const ko = `${vocabKo} ${pat}`;
    const vi =
      `(${vocabVi}) hãy/bạn hãy ${grammarMeaning || "làm điều đó"}`.replace(
        /\s+/g,
        " ",
      );
    return { korean: ko, vietnamese: vi };
  }

  if (/(으)ㄹ까요\??/i.test(pat) || /-(으)ㄹ까요\??/i.test(pat)) {
    const ko = `${vocabKo}${pat}`;
    const vi = `Bạn/bằng cách nào đó hãy ${grammarMeaning || "(gợi ý)"}`;
    return { korean: normalizeSpaces(ko), vietnamese: normalizeSpaces(vi) };
  }

  if (
    /-(으)면$/i.test(pat) ||
    /으면|면$/i.test(pat) ||
    /-(으)ㄴ다면/i.test(pat)
  ) {
    const ko = `${vocabKo} ${pat}`;
    const vi = `Nếu ${vocabVi}, thì ${grammarMeaning || "(kết quả)"}`;
    return { korean: normalizeSpaces(ko), vietnamese: normalizeSpaces(vi) };
  }

  if (/-(아|어) 보다$/i.test(pat) || /보다$/i.test(pat)) {
    const ko = `${vocabKo} ${pat}`;
    const vi = `Thử ${vocabVi} (một lần) / xem như thế nào"`;
    return { korean: normalizeSpaces(ko), vietnamese: normalizeSpaces(vi) };
  }

  if (/(고 싶다)$/i.test(pat) || /싶다/i.test(pat)) {
    const ko = `${vocabKo}${pat}`;
    const vi = `Tôi muốn ${vocabVi}`;
    return { korean: normalizeSpaces(ko), vietnamese: normalizeSpaces(vi) };
  }

  if (/(겠어요|거예요|려고 해요)/i.test(pat)) {
    const ko = `${vocabKo} ${pat}`;
    const vi = `Tôi định/đang ${vocabVi}… (${grammarMeaning || "ý định"})`;
    return { korean: normalizeSpaces(ko), vietnamese: normalizeSpaces(vi) };
  }

  // Default: ghép tối giản dạng: <vocab> + <pattern> + .
  const ko = `${applyVocabToPattern(pat, vocabKo)}`;
  const vi = `Ví dụ: ${vocabVi} — (${grammarMeaning || pat})`;
  return { korean: normalizeSpaces(ko), vietnamese: normalizeSpaces(vi) };
}

function tryMakeFromExistingExample(
  grammarPattern,
  vocabKo,
  existingKoExample,
) {
  // Nếu ví dụ trong kho đã có pattern, ta thay vocab vào chỗ hay dùng heuristic.
  if (!existingKoExample || !vocabKo) return null;
  const ex = String(existingKoExample);

  // Nếu trong ví dụ đã chứa một token tiếng Hàn dạng danh từ/động từ ở đầu, thay bằng vocabKo.
  // Heuristic: thay cụm đầu tiên có ký tự Hàn.
  const m = ex.match(/^([가-힣]{1,10})/);
  if (!m) return null;
  const head = m[1];
  if (head === vocabKo) return null;
  return ex.replace(head, vocabKo);
}

function generateExamples({
  userQuery,
  vocabItems,
  grammarItems,
  sentenceItems,
}) {
  const vocab = Array.isArray(vocabItems) ? vocabItems : [];
  const grammar = Array.isArray(grammarItems) ? grammarItems : [];
  const sentences = Array.isArray(sentenceItems) ? sentenceItems : [];

  const g = pickOne(grammar);
  const v = pickOne(vocab);
  if (!g || !v) return [];

  const vocabKo = guessVocabKey(v);
  const vocabVi = guessVietKey(v);
  const grammarPattern = extractPatternName(g);
  const grammarMeaning = extractMeaning(g);

  // Thử ưu tiên tạo từ ví dụ có sẵn
  if (sentences.length) {
    // lấy câu có liên quan gần nhất (đã được search-engine rank theo score)
    const s = sentences[0];
    const candidate = tryMakeFromExistingExample(
      grammarPattern,
      vocabKo,
      s.korean || s.example_ko || s.text,
    );
    if (candidate) {
      return [
        {
          kind: "generated_from_template",
          korean: normalizeSpaces(candidate),
          vietnamese: normalizeSpaces(
            `Ví dụ theo ngữ pháp: ${grammarPattern}\n→ Dùng từ: ${vocabKo} (${vocabVi})`,
          ),
          used: {
            vocab: { korean: vocabKo, vietnamese: vocabVi },
            grammar: { pattern: grammarPattern, meaning: grammarMeaning },
            sourceSentence: s.source || s.fileName || "Kho dữ liệu",
          },
        },
      ];
    }
  }

  // Tạo dạng ghép đơn giản theo template heuristic
  const base = guessSentenceAround(
    vocabKo,
    vocabVi,
    grammarPattern,
    grammarMeaning,
  );

  // Nếu pattern quá ngắn/không thực sự là grammar, fallback
  const ko = base.korean || `${vocabKo}`;
  const vi = base.vietnamese || `${vocabVi}`;

  // Có thể tạo thêm 1-2 biến thể bằng cách đổi vị trí pattern
  const alt = applyVocabToPattern(grammarPattern, vocabKo);
  const ko2 = alt && alt !== ko ? alt : null;

  const out = [
    {
      kind: "generated",
      korean: normalizeSpaces(ko),
      vietnamese: normalizeSpaces(vi),
      used: {
        vocab: { korean: vocabKo, vietnamese: vocabVi },
        grammar: { pattern: grammarPattern, meaning: grammarMeaning },
      },
    },
  ];

  if (ko2) {
    out.push({
      kind: "generated_variant",
      korean: normalizeSpaces(ko2),
      vietnamese: normalizeSpaces(
        `Biến thể: ${vocabVi} — (${grammarMeaning || grammarPattern})`,
      ),
      used: {
        vocab: { korean: vocabKo, vietnamese: vocabVi },
        grammar: { pattern: grammarPattern, meaning: grammarMeaning },
      },
    });
  }

  return out.slice(0, 2);
}

module.exports = {
  generateExamples,
};

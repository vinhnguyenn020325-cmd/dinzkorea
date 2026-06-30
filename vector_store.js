// ── DinZ VectorStore (In-Memory) ──────────────────────────────────────────────
// Lưu trữ & tìm kiếm tài liệu dựa trên cosine similarity đơn giản (browser-safe)
// Không cần module.exports – chạy thẳng trên browser

(function () {
  "use strict";

  const _store = []; // { id, text, fileName, vector }

  /** Tính cosine similarity giữa 2 mảng số */
  function cosineSim(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot   += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
  }

  /** Tạo vector đơn giản từ chuỗi ký tự (bag-of-chars, dim=128) */
  function naiveEmbed(text) {
    const vec = new Float32Array(128).fill(0);
    const s = String(text || "").toLowerCase();
    for (let i = 0; i < s.length; i++) {
      vec[s.charCodeAt(i) % 128] += 1;
    }
    // Normalize
    let norm = 0;
    for (let v of vec) norm += v * v;
    norm = Math.sqrt(norm) || 1;
    return vec.map(v => v / norm);
  }

  window.VectorStore = {
    /** Thêm tài liệu vào store */
    add(id, text, fileName, vector) {
      _store.push({ id, text, fileName, vector: vector || naiveEmbed(text) });
    },

    /** Tìm top-k tài liệu gần nhất với queryVector */
    async search(queryVector, topK = 5) {
      if (_store.length === 0) return [];
      const qv = queryVector || naiveEmbed("");
      return _store
        .map(doc => ({ ...doc, score: cosineSim(qv, doc.vector) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, topK);
    },

    /** Xóa toàn bộ store */
    clear() { _store.length = 0; },

    /** Số lượng tài liệu hiện có */
    size() { return _store.length; },

    /** Embed đơn giản (dùng khi chưa có model Transformers) */
    embed: naiveEmbed,
  };

  console.log("[VectorStore] Khởi tạo thành công.");
})();

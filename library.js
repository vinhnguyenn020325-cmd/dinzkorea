// Module Library: Từ vựng & Ngữ pháp Pro Max

// Cấu hình cho kỹ thuật Virtual Scrolling (Batch Rendering) để tối ưu mobile cũ
const BATCH_SIZE = 24;
let vList = [],
  gList = [];
let vIdx = 0,
  gIdx = 0;
let vObs = null,
  gObs = null;

window.bindVocab = function () {
  const { $ } = window.DinZ; // Sử dụng DinZ.$
  const search = document.querySelector("#vocabSearch");
  const random = document.querySelector("#vocabRandom");
  const voiceBtn = document.querySelector("#vocabVoiceBtn");
  let searchTimeout = null;

  search?.addEventListener("input", () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      const q = search.value.trim().toLowerCase().normalize("NFC");
      const filtered = window.vocabData.filter((item) => {
        const kor = (item.korean || "").toLowerCase().normalize("NFC");
        const vie = (item.vietnamese || "").toLowerCase().normalize("NFC");
        return (
          kor.includes(q) ||
          vie.includes(q) ||
          (item.example && item.example.toLowerCase().includes(q))
        );
      });
      window.renderVocab?.(filtered);
    }, 250);
  });

  random?.addEventListener("click", () => {
    if (!window.vocabData.length) return;
    const item =
      window.vocabData[Math.floor(Math.random() * window.vocabData.length)];
    if (item) window.speak?.(item.korean);
  });

  // Tìm kiếm bằng giọng nói cho Từ vựng
  voiceBtn?.addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return alert("Trình duyệt không hỗ trợ nhận diện giọng nói.");

    const recog = new SR();
    recog.lang = "ko-KR";
    voiceBtn.style.background = "#ef4444"; // Đổi màu khi đang nghe

    recog.start();
    recog.onresult = (e) => {
      const result = e.results[0][0].transcript;
      if (search) {
        search.value = result;
        search.dispatchEvent(new Event("input"));
      }
    };
    recog.onend = () => (voiceBtn.style.background = "");
  });
};

window.renderVocab = function (list) {
  const grid = document.querySelector("#vocabGrid");
  if (!grid) return;

  // Khởi tạo trạng thái Batch Rendering
  grid.innerHTML = "";
  vList = list;
  vIdx = 0;
  if (vObs) vObs.disconnect();

  grid.style.display = "grid";
  grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(180px, 1fr))";
  grid.style.gap = "20px";
  grid.style.padding = "20px 5px";

  if (!list.length) {
    grid.innerHTML = `<p style="color:var(--text-muted); padding:20px;">Không tìm thấy kết quả.</p>`;
    return;
  }

  loadMoreVocab();
};

function loadMoreVocab() {
  const grid = document.querySelector("#vocabGrid");
  const batch = vList.slice(vIdx, vIdx + BATCH_SIZE);
  const fragment = document.createDocumentFragment();

  batch.forEach((item, index) => {
    const card = createVocabCard(item);
    fragment.appendChild(card);

    // Gán observer vào phần tử cuối của batch để nạp thêm khi cuộn tới
    if (index === batch.length - 1 && vIdx + batch.length < vList.length) {
      setupVocabObserver(card);
    }
  });

  grid.appendChild(fragment);
  vIdx += batch.length;
}

function createVocabCard(item) {
  const card = document.createElement("div");
  card.className = "vocab-card animate-slide-up";
  card.style.cssText =
    "will-change: transform; background:var(--card-bg); border: 1px solid var(--border); color:var(--text); box-shadow:var(--shadow); transition: all 0.3s ease; border-radius: 28px;";
  card.onmouseenter = () => (card.style.transform = "translateY(-8px)");
  card.onmouseleave = () => (card.style.transform = "translateY(0)");
  card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
          <span style="font-size: 0.65rem; font-weight: 900; color: var(--text-muted); letter-spacing: 1px; text-transform: uppercase;">Từ vựng</span>
          <div style="background: var(--bg-alt); width: 30px; height: 30px; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 0.9rem; border:1px solid var(--border);" title="Thử giọng" onclick="event.stopPropagation(); window.startPronunciationCheck?.('${item.korean}')">🎤</div>
        </div>
        <div style="font-size: 1.6rem; font-weight: 900; margin-bottom: 5px; color: var(--text);">${item.korean}</div>
        <div style="font-size: 0.95rem; font-weight: 700; color: var(--accent); margin-bottom: 15px;">${item.vietnamese}</div>
        
        ${
          item.example
            ? `
          <div style="margin-top: auto; background: rgba(16, 185, 129, 0.1); padding: 12px; border-radius: 15px; border-left: 3px solid var(--accent);">
            <div style="font-size: 0.85rem; font-weight: 700; color: var(--text); line-height: 1.3;">${item.example}</div>
            ${item.exampleMeaning ? `<div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 5px;">${item.exampleMeaning}</div>` : ""}
          </div>
        `
            : ""
        }

        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button class="card-speak" style="flex:1; padding: 10px; font-size: 0.75rem; border-radius: 12px; background: var(--accent); color: white; font-weight: 800; border: none; cursor: pointer; opacity: 0.9;" onclick="event.stopPropagation(); window.speak?.('${item.korean}')">🔊 Nghe phát âm</button>
        </div>
    `;
  return card;
}

function setupVocabObserver(target) {
  if (vObs) vObs.disconnect();
  vObs = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        vObs.unobserve(target);
        loadMoreVocab();
      }
    },
    { rootMargin: "300px" },
  );
  vObs.observe(target);
}

window.bindGrammar = function () {
  const search = document.querySelector("#grammarSearch");
  const random = document.querySelector("#grammarRandom");
  const voiceBtn = document.querySelector("#grammarVoiceBtn");
  let searchTimeout = null;

  search?.addEventListener("input", () => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      const q = search.value.trim().toLowerCase().normalize("NFC");
      const filtered = window.grammarData.filter((item) => {
        const form = (item.form || "").toLowerCase().normalize("NFC");
        const mean = (item.meaning || "").toLowerCase().normalize("NFC");
        return (
          form.includes(q) ||
          mean.includes(q) ||
          (item.example && item.example.toLowerCase().includes(q))
        );
      });
      window.renderGrammar?.(filtered);
    }, 250);
  });

  random?.addEventListener("click", () => {
    if (!window.grammarData.length) return;
    const item =
      window.grammarData[Math.floor(Math.random() * window.grammarData.length)];
    if (item) window.speak?.(item.example || item.form);
  });

  // Tìm kiếm bằng giọng nói cho Ngữ pháp
  voiceBtn?.addEventListener("click", () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return alert("Trình duyệt không hỗ trợ nhận diện giọng nói.");

    const recog = new SR();
    recog.lang = "ko-KR";
    voiceBtn.style.background = "#ef4444";

    recog.start();
    recog.onresult = (e) => {
      const result = e.results[0][0].transcript;
      if (search) {
        search.value = result;
        search.dispatchEvent(new Event("input"));
      }
    };
    recog.onend = () => (voiceBtn.style.background = "");
  });
};

window.renderGrammar = function (list) {
  const grid = document.querySelector("#grammarGrid");
  if (!grid) return;

  grid.innerHTML = "";
  gList = list;
  gIdx = 0;
  if (gObs) gObs.disconnect();

  grid.style.display = "grid";
  grid.style.gridTemplateColumns = "repeat(auto-fill, minmax(180px, 1fr))";
  grid.style.gap = "20px";
  grid.style.padding = "20px 5px";

  if (!list.length) {
    grid.innerHTML = `<p style="color:var(--text-muted); padding:20px;">Không tìm thấy kết quả.</p>`;
    return;
  }

  loadMoreGrammar();
};

function loadMoreGrammar() {
  const grid = document.querySelector("#grammarGrid");
  const batch = gList.slice(gIdx, gIdx + BATCH_SIZE);
  const fragment = document.createDocumentFragment();

  batch.forEach((item, index) => {
    const card = createGrammarCard(item);
    fragment.appendChild(card);

    if (index === batch.length - 1 && gIdx + batch.length < gList.length) {
      setupGrammarObserver(card);
    }
  });

  grid.appendChild(fragment);
  gIdx += batch.length;
}

function createGrammarCard(item) {
  const card = document.createElement("div");
  card.className = "grammar-card animate-slide-up";
  card.style.cssText =
    "will-change: transform; background: var(--card-bg); border-radius: 24px; padding: 25px; min-height: 280px; display: flex; flex-direction: column; color: var(--text); box-shadow: var(--shadow); border: 1px solid var(--border); transition: transform 0.3s ease, border-color 0.3s ease;";
  card.onmouseenter = () => (card.style.transform = "translateY(-8px)");
  card.onmouseleave = () => (card.style.transform = "translateY(0)");
  card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 12px;">
          <span style="font-size: 0.65rem; font-weight: 900; color: var(--text-muted); letter-spacing: 1px; text-transform: uppercase;">Ngữ pháp</span>
          <div style="background: var(--bg-alt); width: 30px; height: 30px; border-radius: 10px; display: flex; align-items: center; justify-content: center; cursor: pointer; font-size: 0.9rem; border:1px solid var(--border);" title="Nói thử" onclick="event.stopPropagation(); window.startPronunciationCheck?.('${item.example || item.form}')">🎤</div>
        </div>
        <div style="font-size: 1.5rem; font-weight: 900; margin-bottom: 5px; color: var(--text);">${item.form}</div>
        <div style="font-size: 0.9rem; font-weight: 700; color: var(--accent-secondary); margin-bottom: 15px;">${item.meaning}</div>
        
        ${
          item.example
            ? `
          <div style="margin-top: auto; background: rgba(139, 92, 246, 0.12); padding: 12px; border-radius: 15px; border-left: 3px solid var(--accent-secondary);">
            <div style="font-size: 0.85rem; font-weight: 700; color: var(--text); line-height: 1.3;">${item.example}</div>
            ${item.vietnamese ? `<div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 5px;">${item.vietnamese}</div>` : ""}
          </div>
        `
            : ""
        }

        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button class="card-speak" style="flex:1; padding: 10px; font-size: 0.75rem; border-radius: 12px; background: var(--accent-secondary); color: white; font-weight: 800; border: none; cursor: pointer; opacity: 0.9;" onclick="event.stopPropagation(); window.speak?.('${item.example || item.form}')">🔊 Nghe mẫu</button>
        </div>
    `;
  return card;
}

function setupGrammarObserver(target) {
  if (gObs) gObs.disconnect();
  gObs = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        gObs.unobserve(target);
        loadMoreGrammar();
      }
    },
    { rootMargin: "300px" },
  );
  gObs.observe(target);
}

window.startPronunciationCheck = function (targetText) {
  window.AIPronunciation.startPractice(targetText);
};

document.addEventListener("DOMContentLoaded", () => {
  let vocabulary = [];
  let grammar = [];

  const vocabForm = document.getElementById("vocabForm");
  const vocabList = document.getElementById("vocabList");
  const vocabIdInput = document.getElementById("vocabId");
  const vocabKoreanInput = document.getElementById("vocabKorean");
  const vocabVietnameseInput = document.getElementById("vocabVietnamese");

  const grammarForm = document.getElementById("grammarForm");
  const grammarList = document.getElementById("grammarList");
  const grammarIdInput = document.getElementById("grammarId");
  const grammarFormInput = document.getElementById("grammarFormInput");
  const grammarMeaningInput = document.getElementById("grammarMeaning");

  const saveAllButton = document.getElementById("saveAll");

  // --- Render Functions ---
  function renderVocab() {
    vocabList.innerHTML = vocabulary
      .map(
        (item, index) => `
      <div class="data-item">
        <div class="item-text">
          <strong>${item.korean}</strong>
          <small>${item.vietnamese}</small>
        </div>
        <div class="item-actions">
          <button class="btn-edit" onclick="admin.editVocab(${index})">Sửa</button>
          <button class="btn-delete" onclick="admin.deleteVocab(${index})">Xóa</button>
        </div>
      </div>
    `,
      )
      .join("");
  }

  function renderGrammar() {
    grammarList.innerHTML = grammar
      .map(
        (item, index) => `
      <div class="data-item">
        <div class="item-text">
          <strong>${item.form}</strong>
          <small>${item.meaning}</small>
        </div>
        <div class="item-actions">
          <button class="btn-edit" onclick="admin.editGrammar(${index})">Sửa</button>
          <button class="btn-delete" onclick="admin.deleteGrammar(${index})">Xóa</button>
        </div>
      </div>
    `,
      )
      .join("");
  }

  // --- Event Handlers ---
  vocabForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = vocabIdInput.value;
    const newItem = {
      korean: vocabKoreanInput.value,
      vietnamese: vocabVietnameseInput.value,
    };
    if (id) {
      vocabulary[parseInt(id)] = newItem;
    } else {
      vocabulary.unshift(newItem);
    }
    vocabForm.reset();
    renderVocab();
  });

  grammarForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = grammarIdInput.value;
    const newItem = {
      form: grammarFormInput.value,
      meaning: grammarMeaningInput.value,
    };
    if (id) {
      grammar[parseInt(id)] = newItem;
    } else {
      grammar.unshift(newItem);
    }
    grammarForm.reset();
    renderGrammar();
  });

  saveAllButton.addEventListener("click", async () => {
    if (!confirm("Bạn có chắc muốn lưu tất cả thay đổi vào file gốc?")) return;
    try {
      const res = await fetch("/api/admin/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vocabulary, grammar }),
      });
      const result = await res.json();
      if (result.success) {
        alert("Lưu thành công! Hãy chạy lại script build-library.");
      } else {
        alert("Lỗi: " + result.error);
      }
    } catch (err) {
      alert("Lỗi kết nối server: " + err.message);
    }
  });

  // --- Public API for buttons ---
  window.admin = {
    editVocab: (index) => {
      const item = vocabulary[index];
      vocabIdInput.value = index;
      vocabKoreanInput.value = item.korean;
      vocabVietnameseInput.value = item.vietnamese;
      vocabKoreanInput.focus();
    },
    deleteVocab: (index) => {
      if (confirm(`Xóa từ "${vocabulary[index].korean}"?`)) {
        vocabulary.splice(index, 1);
        renderVocab();
      }
    },
    editGrammar: (index) => {
      const item = grammar[index];
      grammarIdInput.value = index;
      grammarFormInput.value = item.form;
      grammarMeaningInput.value = item.meaning;
      grammarFormInput.focus();
    },
    deleteGrammar: (index) => {
      if (confirm(`Xóa ngữ pháp "${grammar[index].form}"?`)) {
        grammar.splice(index, 1);
        renderGrammar();
      }
    },
  };

  // --- Initial Load ---
  async function loadData() {
    const res = await fetch("/api/admin/data");
    const data = await res.json();
    vocabulary = data.vocabulary || [];
    grammar = data.grammar || [];
    renderVocab();
    renderGrammar();
  }

  loadData();
});

export const KnowledgeStorage = {
  dbName: "DinZKnowledgeDB",
  version: 2,
  db: null,

  init: async function () {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("vocabulary")) {
          db.createObjectStore("vocabulary", { keyPath: "word" });
        }
        if (!db.objectStoreNames.contains("grammar")) {
          db.createObjectStore("grammar", { keyPath: "pattern" });
        }
        if (!db.objectStoreNames.contains("books")) {
          db.createObjectStore("books", { keyPath: "name" });
        }
      };
      request.onsuccess = (e) => {
        this.db = e.target.result;
        resolve();
      };
      request.onerror = (e) => reject(e);
    });
  },

  saveVocabulary: async function (items) {
    const tx = this.db.transaction("vocabulary", "readwrite");
    const store = tx.objectStore("vocabulary");
    items.forEach((item) => store.put(item));
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  saveGrammar: async function (items) {
    const tx = this.db.transaction("grammar", "readwrite");
    const store = tx.objectStore("grammar");
    items.forEach((item) => store.put(item));
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  saveBookMetadata: async function (book) {
    const tx = this.db.transaction("books", "readwrite");
    tx.objectStore("books").put(book);
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  getVocabulary: async function () {
    const tx = this.db.transaction("vocabulary", "readonly");
    return new Promise(
      (resolve) =>
        (tx.objectStore("vocabulary").getAll().onsuccess = (e) =>
          resolve(e.target.result)),
    );
  },

  getGrammar: async function () {
    const tx = this.db.transaction("grammar", "readonly");
    return new Promise(
      (resolve) =>
        (tx.objectStore("grammar").getAll().onsuccess = (e) =>
          resolve(e.target.result)),
    );
  },

  getBooks: async function () {
    const tx = this.db.transaction("books", "readonly");
    return new Promise(
      (resolve) =>
        (tx.objectStore("books").getAll().onsuccess = (e) =>
          resolve(e.target.result)),
    );
  },

  deleteItem: async function (storeName, key) {
    const tx = this.db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  clearStore: async function (storeName) {
    const tx = this.db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).clear();
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },
};

// Tự động hóa việc loại bỏ trùng lặp khi lấy dữ liệu
KnowledgeStorage.removeDuplicateVocabulary = (list) => {
  const seen = new Set();
  return list.filter((item) => {
    const val = (item.word || "").normalize("NFC").trim();
    const duplicate = seen.has(val);
    seen.add(val);
    return !duplicate;
  });
};

KnowledgeStorage.removeDuplicateGrammar = (list) => {
  const seen = new Set();
  return list.filter((item) => {
    const val = (item.pattern || "").normalize("NFC").trim();
    const duplicate = seen.has(val);
    seen.add(val);
    return !duplicate;
  });
};

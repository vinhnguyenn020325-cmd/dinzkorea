// Module: Local Vector Storage (IndexedDB)
window.VectorStore = {
  dbName: "DinZOfflineDB",
  dbVersion: 1,
  db: null,
  _ready: null,

  init: async function () {
    if (this.db) return this.db;
    if (this._ready) return this._ready;
    this._ready = new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);
      request.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("embeddings")) {
          db.createObjectStore("embeddings", {
            keyPath: "id",
            autoIncrement: true,
          });
        }
        if (!db.objectStoreNames.contains("books")) {
          db.createObjectStore("books", {
            keyPath: "name",
          });
        }
      };
      request.onsuccess = (e) => {
        this.db = e.target.result;
        resolve(this.db);
      };
      request.onerror = (e) => reject(e);
    });
    return this._ready;
  },

  ensureReady: async function () {
    if (!this.db) await this.init();
    return this.db;
  },

  saveBook: async function (book) {
    await this.ensureReady();
    const tx = this.db.transaction("books", "readwrite");
    tx.objectStore("books").put(book);
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  getBooks: async function () {
    await this.ensureReady();
    return new Promise((resolve) => {
      const tx = this.db.transaction("books", "readonly");
      tx.objectStore("books").getAll().onsuccess = (e) =>
        resolve(e.target.result);
    });
  },

  deleteBook: async function (bookName) {
    await this.ensureReady();
    const tx = this.db.transaction(["books", "embeddings"], "readwrite");
    tx.objectStore("books").delete(bookName);

    // Xóa tất cả embedding thuộc về sách này
    const embeddingStore = tx.objectStore("embeddings");
    const request = embeddingStore.openCursor();
    request.onsuccess = (e) => {
      const cursor = e.target.result;
      if (cursor) {
        if (cursor.value.fileName === bookName) cursor.delete();
        cursor.continue();
      }
    };
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  saveChunks: async function (items) {
    await this.ensureReady();
    const tx = this.db.transaction("embeddings", "readwrite");
    const store = tx.objectStore("embeddings");
    for (const item of items) {
      store.add(item);
    }
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },

  getAll: async function () {
    await this.ensureReady();
    return new Promise((resolve) => {
      const tx = this.db.transaction("embeddings", "readonly");
      const store = tx.objectStore("embeddings");
      store.getAll().onsuccess = (e) => resolve(e.target.result);
    });
  },

  // Tìm kiếm ngữ nghĩa bằng Cosine Similarity
  search: async function (queryVector, limit = 3) {
    const allData = await this.getAll();
    if (!allData.length) return [];

    const results = allData.map((item) => {
      const similarity = this.cosineSimilarity(queryVector, item.embedding);
      return { ...item, similarity };
    });

    return results.sort((a, b) => b.similarity - a.similarity).slice(0, limit);
  },

  cosineSimilarity: function (vecA, vecB) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  },

  clearData: async function () {
    await this.ensureReady();
    const tx = this.db.transaction("embeddings", "readwrite");
    tx.objectStore("embeddings").clear();
    return new Promise((resolve) => (tx.oncomplete = resolve));
  },
};

// Khởi tạo DB khi load
window.VectorStore.init().catch(console.error);

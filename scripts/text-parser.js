window.TextParser = {
  cleanText: function (text) {
    return text
      .replace(/[^\uAC00-\uD7AF\u1100-\u11FF\u3130-\u318F\s.,!?;:"'()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  },

  chunkText: function (text, size = 600, overlap = 150) {
    const chunks = [];
    let start = 0;
    while (start < text.length) {
      chunks.push(text.substring(start, start + size));
      start += size - overlap;
    }
    return chunks;
  },

  parsePDF: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      fullText += content.items.map((s) => s.str).join(" ") + "\n";
    }
    return this.cleanText(fullText);
  },

  parseDOCX: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return this.cleanText(result.value);
  },

  parseEPUB: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const book = ePub(arrayBuffer);
    let fullText = "";
    const spine = await book.loaded.spine;
    for (const item of spine.spineItems) {
      const chapter = await book.load(item.href);
      fullText += chapter.innerText + "\n";
    }
    return this.cleanText(fullText);
  },

  parseTXT: async function (file) {
    const text = await file.text();
    return this.cleanText(text);
  },

  extract: async function (file) {
    try {
      if (file.type === "application/pdf") return await this.parsePDF(file);
      if (file.type.includes("word")) return await this.parseDOCX(file);
      if (file.type.includes("epub") || file.name.endsWith(".epub"))
        return await this.parseEPUB(file);
      return await this.parseTXT(file);
    } catch (e) {
      console.error("Lỗi parse file:", e);
      return "";
    }
  },
};

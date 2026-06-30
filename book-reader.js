export const BookReader = {
  read: async function (file) {
    const extension = file.name.split(".").pop().toLowerCase();

    switch (extension) {
      case "txt":
        return await file.text();
      case "json":
        const json = JSON.parse(await file.text());
        return JSON.stringify(json);
      case "pdf":
        return await this.readPDF(file);
      case "docx":
        return await this.readDOCX(file);
      case "epub":
        return await this.readEPUB(file);
      default:
        throw new Error("Định dạng file không hỗ trợ.");
    }
  },

  readPDF: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = "";
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      fullText += content.items.map((s) => s.str).join(" ") + "\n";
    }
    return fullText;
  },

  readDOCX: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  },

  readEPUB: async function (file) {
    const arrayBuffer = await file.arrayBuffer();
    const book = ePub(arrayBuffer);
    let fullText = "";
    try {
      const locations = await book.locations.generate(1000);
      for (let i = 0; i < book.spine.length; i++) {
        const item = book.spine.get(i);
        const chapter = await book.load(item.href);
        fullText += chapter.innerText + "\n";
      }
    } catch (e) {
      console.warn("EPUB parser limited functionality for this file.");
    }
    return fullText;
  },
};

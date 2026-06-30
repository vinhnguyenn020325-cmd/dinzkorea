import { BookReader } from "./book-reader.js";
import { TextCleaner } from "./text-cleaner.js";
import { VocabularyExtractor } from "./vocabulary-extractor.js";
import { GrammarExtractor } from "./grammar-extractor.js";
import { KnowledgeStorage } from "./knowledge-storage.js";

export const BookUploadController = {
  processBook: async function (file) {
    try {
      // 1. Đọc nội dung
      const rawText = await BookReader.read(file);

      // 2. Làm sạch
      const cleanText = TextCleaner.clean(rawText);

      // 3. Bóc tách
      const vocabs = VocabularyExtractor.extract(cleanText, file.name);
      const grammars = GrammarExtractor.extract(cleanText, file.name);

      // 4. Metadata sách
      const bookData = {
        name: file.name,
        size: file.size,
        vocabCount: vocabs.length,
        grammarCount: grammars.length,
        processedAt: new Date().toISOString(),
      };

      return {
        book: bookData,
        vocabulary: vocabs,
        grammar: grammars,
      };
    } catch (error) {
      console.error("Lỗi xử lý sách:", error);
      throw error;
    }
  },

  saveToKnowledge: async function (data) {
    await KnowledgeStorage.saveBookMetadata(data.book);

    // Lọc trùng trước khi lưu
    const currentVocab = await KnowledgeStorage.getVocabulary();
    const newVocab = data.vocabulary.filter(
      (v) => !currentVocab.some((cv) => cv.word === v.word),
    );
    await KnowledgeStorage.saveVocabulary(newVocab);

    const currentGrammar = await KnowledgeStorage.getGrammar();
    const newGrammar = data.grammar.filter(
      (g) => !currentGrammar.some((cg) => cg.pattern === g.pattern),
    );
    await KnowledgeStorage.saveGrammar(newGrammar);
  },
};

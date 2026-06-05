export const GrammarExtractor = {
  patterns: [
    { pattern: "~고 있다", regex: /[\uAC00-\uD7AF]+고 있[다어습]/g },
    { pattern: "~아/어 보다", regex: /[\uAC00-\uD7AF]+[아어여] 보[다어습]/g },
    { pattern: "~아/어서", regex: /[\uAC00-\uD7AF]+[아서어서여서]/g },
    { pattern: "~(으)니까", regex: /[\uAC00-\uD7AF]+(?:으니까|니까)/g },
    { pattern: "~지만", regex: /[\uAC00-\uD7AF]+지만/g },
    { pattern: "~(으)면", regex: /[\uAC00-\uD7AF]+(?:으면|면)/g },
    { pattern: "~는 것", regex: /[\uAC00-\uD7AF]+는 것/g },
    {
      pattern: "~려고 하다",
      regex: /[\uAC00-\uD7AF]+(?:으려고|려고) 하[다어습]/g,
    },
  ],

  extract: function (text, sourceName) {
    const results = [];
    this.patterns.forEach((p) => {
      const matches = text.match(p.regex) || [];
      if (matches.length > 0) {
        results.push({
          pattern: p.pattern,
          meaning: "",
          example: matches[0], // Lấy ví dụ đầu tiên tìm thấy
          level: this.inferLevel(p.pattern),
          source: sourceName,
        });
      }
    });
    return results;
  },

  inferLevel: function (pattern) {
    const beginner = ["~고 있다", "~아/어서", "~(으)면"];
    const intermediate = ["~(으)니까", "~지만", "~려고 하다"];
    if (beginner.includes(pattern)) return "Sơ cấp";
    if (intermediate.includes(pattern)) return "Trung cấp";
    return "N/A";
  },
};

window.GrammarExtractor = GrammarExtractor;

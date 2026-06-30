// Module: AI Speech Checker
window.AIChecker = {
  // Tính toán độ tương đồng giữa 2 câu
  calculateSimilarity: function (s1, s2) {
    const longer = s1.length > s2.length ? s1 : s2;
    const shorter = s1.length > s2.length ? s2 : s1;
    if (longer.length === 0) return 1.0;

    const editDistance = this.getEditDistance(s1, s2);
    return (longer.length - editDistance) / parseFloat(longer.length);
  },

  // Thuật toán Levenshtein Distance
  getEditDistance: function (s1, s2) {
    s1 = s1
      .toLowerCase()
      .replace(/[.?!,]/g, "")
      .trim();
    s2 = s2
      .toLowerCase()
      .replace(/[.?!,]/g, "")
      .trim();

    const costs = [];
    for (let i = 0; i <= s1.length; i++) {
      let lastValue = i;
      for (let j = 0; j <= s2.length; j++) {
        if (i === 0) costs[j] = j;
        else if (j > 0) {
          let newValue = costs[j - 1];
          if (s1.charAt(i - 1) !== s2.charAt(j - 1))
            newValue = Math.min(Math.min(newValue, lastValue), costs[j]) + 1;
          costs[j - 1] = lastValue;
          lastValue = newValue;
        }
      }
      if (i > 0) costs[s2.length] = lastValue;
    }
    return costs[s2.length];
  },

  // Phát hiện các từ bị nói sai hoặc thiếu
  analyzeErrors: function (target, transcript) {
    const targetWords = target
      .toLowerCase()
      .replace(/[.?!,]/g, "")
      .split(/\s+/);
    const userWords = transcript
      .toLowerCase()
      .replace(/[.?!,]/g, "")
      .split(/\s+/);

    const analysis = targetWords.map((word) => {
      const isCorrect = userWords.some(
        (uWord) => this.calculateSimilarity(uWord, word) > 0.8,
      );
      return {
        word: word,
        isCorrect: isCorrect,
      };
    });

    const wrongWords = analysis.filter((a) => !a.isCorrect).map((a) => a.word);
    return { analysis, wrongWords };
  },
};

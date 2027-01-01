const { tokens, passages } = require("./text");

const sourceText = (source) =>
  [source.text, ...(source.additions || []).map((a) => a.line)].join("\n");

// Splits documents into searchable passages.
const toPassages = (docs) =>
  docs.flatMap((doc) =>
    passages(doc.text).map((value, i) => ({
      id: `${doc.id}:${i}`,
      docId: doc.id,
      title: doc.title,
      kind: doc.kind,
      text: value,
    })),
  );

// BM25 keyword ranking. `coverage` is the share of question words found, weighted by rarity.
const search = (question, items, limit = 6) => {
  const query = [...new Set(tokens(question))];
  if (!query.length || !items.length) return [];
  const docs = items.map((item) => tokens(`${item.title} ${item.text}`));
  const average = docs.reduce((sum, d) => sum + d.length, 0) / docs.length || 1;
  const idf = Object.fromEntries(
    query.map((word) => {
      const n = docs.filter((d) => d.includes(word)).length;
      return [word, Math.log(1 + (docs.length - n + 0.5) / (n + 0.5))];
    }),
  );
  const totalIdf = query.reduce((sum, word) => sum + idf[word], 0);

  return items
    .map((item, i) => {
      let score = 0;
      let covered = 0;
      for (const word of query) {
        const tf = docs[i].filter((w) => w === word).length;
        if (!tf) continue;
        covered += idf[word];
        score += (idf[word] * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * docs[i].length) / average));
      }
      return { ...item, score, coverage: covered / totalIdf };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
};

module.exports = { sourceText, toPassages, search };

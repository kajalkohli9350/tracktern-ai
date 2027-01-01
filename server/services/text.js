// Plain text helpers shared by search, matching and answer checks.

const STOP = new Set(
  ("a about am an and any are as at be been but by can could did do does for from had has have how i if in into is it its " +
    "me my of on or our should so some than that the their them then there these they this to up us was we were what when " +
    "where which who why will with would you your tell show give please know say says make made use used using ask asks need needs").split(" "),
);

const IRREGULAR = { won: "win", built: "build", wrote: "write", written: "write", made: "make", led: "lead", taught: "teach", ran: "run" };

const stem = (word) => {
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (word.length > 5 && word.endsWith("ing")) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith("ied")) return word.slice(0, -3) + "y";
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && word.endsWith("ed")) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
  return word;
};

const tokens = (value) =>
  (value.toLowerCase().match(/[a-z0-9]+(?:[.+#][a-z0-9+#]+|[+#]+)?/g) || [])
    .filter((word) => word.length > 1 && !STOP.has(word))
    .map(stem);

const sentences = (value) =>
  value
    .split(/\n+|(?<=[.!?])\s+/)
    .map((line) => line.replace(/^[\s•*#>-]+/, "").trim())
    .filter((line) => /[a-z0-9]/i.test(line));

// Joins sentences into passages of about 60 words.
const passages = (value, size = 60) => {
  const out = [];
  let current = [];
  let count = 0;
  for (const sentence of sentences(value)) {
    const words = sentence.split(/\s+/).length;
    if (count && count + words > size) {
      out.push(current.join("\n"));
      current = [];
      count = 0;
    }
    current.push(sentence);
    count += words;
  }
  if (current.length) out.push(current.join("\n"));
  return out;
};

const flat = (value) =>
  value.toLowerCase().replace(/[“”"'‘’]/g, "").replace(/\s+/g, " ").trim();

// True only when the quote really appears in the source.
const quoteFound = (quote, source) => {
  const q = flat(quote);
  return q.length > 3 && flat(source).includes(q);
};

const DAY = 24 * 60 * 60 * 1000;
const daysBetween = (from, to) => {
  const day = (d) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((day(new Date(to)) - day(new Date(from))) / DAY);
};

const formatDate = (date) =>
  new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

module.exports = { tokens, sentences, passages, quoteFound, daysBetween, formatDate };

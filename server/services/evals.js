const set = require("../data/evalSet");
const { answer } = require("./assistant");
const { extractJob } = require("./extract");

const TARGETS = { sources: 95, relevant: 90, posts: 90, refusal: 90 };

const pool = async (items, size, work) => {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i]);
    }
  }));
  return out;
};

// Runs the same pipeline that users get, on the fixed test set.
const runEval = async (version, { useLlm = false } = {}) => {
  const failures = [];
  const options = { version, useLlm, now: set.NOW };
  const said = (r) => [r.intro, ...r.points.map((p) => p.text)].filter(Boolean).join(" ");

  const grounded = await pool(set.grounded, 4, async (test) => {
    const result = await answer(test.q, set.data, options);
    const all = `${said(result)} ${result.points.map((p) => p.quote || "").join(" ")}`.toLowerCase();
    const relevant = result.found && all.includes(test.expect);
    const sources = result.found && result.points.length > 0 && result.points.every((p) => test.source.includes(p.source));
    if (!relevant || !sources)
      failures.push({ question: test.q, expected: `“${test.expect}” from ${test.source.join(" or ")}`, got: `${said(result).slice(0, 160)} (${result.points.map((p) => p.source || "no source").join(", ")})`, check: !relevant ? "Relevance" : "Sources" });
    return { relevant, sources };
  });

  const refusals = await pool(set.refusals, 4, async (q) => {
    const result = await answer(q, set.data, options);
    if (result.found) failures.push({ question: q, expected: "Say that nothing was found", got: said(result).slice(0, 160), check: "Refusal" });
    return !result.found;
  });

  const posts = await pool(set.posts, 4, async (test) => {
    const result = await extractJob(test.post, { useLlm });
    const ok = result.companyName === test.company && result.role === test.role && test.skills.every((s) => result.skills.includes(s));
    if (!ok) failures.push({ question: test.post.split("\n")[0], expected: `${test.role}, ${test.company}`, got: `${result.role || "no role"}, ${result.companyName || "no company"}`, check: "Job post" });
    return ok;
  });

  const metric = (key, name, about, results) => {
    const passed = results.filter(Boolean).length;
    const percent = Math.round((passed / results.length) * 100);
    return { key, name, about, passed, total: results.length, percent, target: TARGETS[key], ok: percent >= TARGETS[key] };
  };
  return {
    metrics: [
      metric("sources", "Sources are correct", "Every quote comes from the right document.", grounded.map((g) => g.sources)),
      metric("relevant", "Answer is relevant", "The answer contains the expected fact.", grounded.map((g) => g.relevant)),
      metric("posts", "Job post read correctly", "Company, role and skills match the post.", posts),
      metric("refusal", "Says “I don’t know” when it should", "No source means no claim.", refusals),
    ],
    failures,
  };
};

module.exports = { runEval };

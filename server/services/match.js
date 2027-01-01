const { z } = require("zod");
const { extractJob } = require("./extract");
const { proofIn } = require("./skills");
const { sourceText } = require("./retrieval");
const { tokens } = require("./text");
const llm = require("./llm");

const WEIGHTS = { skills: 50, projects: 30, wording: 20 };

// The most repeated meaningful words in a job post.
const keyWords = (post) => {
  const counts = {};
  for (const word of tokens(post)) if (word.length > 3) counts[word] = (counts[word] || 0) + 1;
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 20)
    .map(([word]) => word);
};

// strong = on the resume. partial = proven elsewhere but not on the resume. none = no proof.
const assess = (skills, sources) => {
  const order = { resume: 0, project: 1, note: 2 };
  const docs = [...sources].sort((a, b) => order[a.kind] - order[b.kind]);
  return skills.map((skill) => {
    for (const doc of docs) {
      const quote = proofIn(skill, sourceText(doc));
      if (quote)
        return { skill, result: doc.kind === "resume" ? "strong" : "partial", quote, source: doc.title, kind: doc.kind };
    }
    return { skill, result: "none", quote: null, source: null, kind: null };
  });
};

const scoreOf = (requirements, post, sources) => {
  const n = requirements.length;
  const resume = sources.filter((s) => s.kind === "resume").map(sourceText).join("\n");
  const projects = sources.filter((s) => s.kind === "project");
  const points = requirements.reduce(
    (sum, r) => sum + (r.result === "strong" ? 1 : r.result === "partial" ? 0.5 : 0), 0);
  const inProjects = requirements.filter((r) =>
    projects.some((p) => proofIn(r.skill, sourceText(p)))).length;
  const words = keyWords(post);
  const have = new Set(tokens(resume));
  const shared = words.filter((w) => have.has(w)).length;
  const parts = [
    { name: "Required skills", value: n ? Math.round((points / n) * WEIGHTS.skills) : 0, max: WEIGHTS.skills },
    { name: "Project proof", value: n ? Math.round((inProjects / n) * WEIGHTS.projects) : 0, max: WEIGHTS.projects },
    { name: "Shared wording", value: words.length ? Math.round((shared / words.length) * WEIGHTS.wording) : 0, max: WEIGHTS.wording },
  ];
  return { score: parts.reduce((sum, p) => sum + p.value, 0), parts };
};

const rewriteSchema = z.object({ line: z.string() });

// Suggests a resume line only when a project or note proves the skill.
const suggest = async (requirement, { useLlm }) => {
  const reply =
    useLlm &&
    (await llm.structured({
      schema: rewriteSchema,
      system: `Write one resume bullet of at most 25 words, starting with a past-tense verb. Use only facts in the proof. Add no numbers, tools, results or claims that the proof does not contain. ${llm.DATA_RULE}`,
      user: `Skill to show: ${requirement.skill}\n${llm.asData("proof", requirement.quote)}`,
    }));
  const line = reply ? reply.data.line.trim() : null;
  // A number that is not in the proof means the line was made up.
  const numbersOk = line && (line.match(/\d+/g) || []).every((n) => requirement.quote.includes(n));
  const good = numbersOk && line.length < 300 && proofIn(requirement.skill, line);
  return {
    skill: requirement.skill,
    line: good ? line : requirement.quote,
    proof: requirement.quote,
    source: requirement.source,
  };
};

const runMatch = async (application, sources, { useLlm = true, skills } = {}) => {
  const post = application.jobDescription;
  const active = sources.filter((s) => s.enabled !== false);
  const wanted = skills || (await extractJob(post, { useLlm })).skills;
  const requirements = assess(wanted, active);
  const { score, parts } = scoreOf(requirements, post, active);
  const accepted = active.flatMap((s) => (s.additions || []).map((a) => a.skill));
  const suggestions = await Promise.all(
    requirements.filter((r) => r.result === "partial").slice(0, 4).map((r) => suggest(r, { useLlm })));
  return {
    skills: wanted,
    requirements,
    score: wanted.length ? score : null,
    parts,
    suggestions,
    accepted: wanted.filter((s) => accepted.includes(s)),
    hasResume: active.some((s) => s.kind === "resume"),
    mode: useLlm && llm.isEnabled() ? "claude" : "rules",
    at: new Date(),
  };
};

module.exports = { runMatch, assess };

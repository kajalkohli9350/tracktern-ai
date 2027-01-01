const { z } = require("zod");
const { toPassages, search, sourceText } = require("./retrieval");
const { findSkills, proofIn } = require("./skills");
const { tokens, sentences, quoteFound, daysBetween, formatDate } = require("./text");
const llm = require("./llm");

// Each version is a set of answer rules. AI quality compares them on the same tests.
const VERSIONS = {
  1: { summary: "Answers from the best keyword match, always.", minCoverage: 0, separateJobs: false },
  2: { summary: "Stops when no passage is close enough.", minCoverage: 0.4, separateJobs: false },
  3: { summary: "Also keeps job posts apart from your own documents.", minCoverage: 0.4, separateJobs: true },
};
const CURRENT_VERSION = 3;
const FOLLOW_UP_DAYS = 7;

const REFUSAL =
  "I could not find this in your resume, projects, notes or applications, so I will not guess. Try adding a note about it.";

const mentioned = (question, applications) => {
  const q = ` ${question.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  return applications.find((a) => {
    const name = a.companyName.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    return name && q.includes(` ${name} `);
  });
};

// Decides which data the question needs.
const plan = (question, app) => {
  const q = question.toLowerCase();
  if (/follow.?up|heard back|no reply|waiting for a reply/.test(q)) return "followup";
  if (/\b(ready|prepare|prepared|preparation)\b/.test(q) && (app || /interview/.test(q))) return "readiness";
  if (/\b(improve|strengthen|better|missing|fix)\b/.test(q) && /\b(resume|cv)\b/.test(q)) return "resume";
  if (/^(how many|which|list|show)\b/.test(q) && /\b(applications?|applied|offers?|interviews?|rejected|rejections?|jobs?|companies)\b/.test(q)) return "list";
  if (app && /\b(status|date|when|applied)\b/.test(q)) return "record";
  if (/\bjob posts?\b|\bjob description\b/.test(q) || (app && /\b(ask|asks|need|needs|require|requires|want|wants|look|looking|expect|expects)\b/.test(q))) return "job";
  return "documents";
};

const record = (a) =>
  [`${a.companyName}, ${a.role}.`, `Status: ${a.status}.`, `Applied ${formatDate(a.appliedDate)}.`,
    a.interviewDate && `Interview ${formatDate(a.interviewDate)}.`, a.notes && `Notes: ${a.notes}`]
    .filter(Boolean).join(" ");

const fact = (app, value) => ({
  text: value,
  evidence: { id: `app:${app.id}`, title: `Application, ${app.companyName}`, kind: "application", text: record(app) },
  quote: record(app),
});

const nextInterview = (applications, now) =>
  applications
    .filter((a) => a.status === "Interview" && a.interviewDate && daysBetween(now, a.interviewDate) >= 0)
    .sort((a, b) => new Date(a.interviewDate) - new Date(b.interviewDate))[0];

// Facts computed from the user's records. Each one carries its proof.
const lookUp = (intent, app, data, now) => {
  const { applications, sessions } = data;
  const points = [];
  let action = null;

  if (intent === "followup") {
    const due = applications
      .filter((a) => a.status === "Applied" && daysBetween(a.appliedDate, now) >= FOLLOW_UP_DAYS)
      .sort((a, b) => new Date(a.appliedDate) - new Date(b.appliedDate));
    for (const a of due.slice(0, 5))
      points.push(fact(a, `${a.companyName}: you applied ${daysBetween(a.appliedDate, now)} days ago and the status is still Applied.`));
    if (due[0]) action = { key: `followup:${due[0].id}`, title: `Draft an email to ${due[0].companyName}?`, note: "You read it first. Nothing is sent for you." };
    else return { points, action, note: `No application has waited ${FOLLOW_UP_DAYS} days or more without a change, so nothing needs a follow-up yet.` };
  }

  if (intent === "list") {
    const q = data.question.toLowerCase();
    const status = /offer/.test(q) ? "Offer" : /reject/.test(q) ? "Rejected" : /interview/.test(q) ? "Interview" : null;
    const found = applications.filter((a) => !status || a.status === status);
    const label = status ? ` with status ${status}` : "";
    const note = `You have ${found.length} application${found.length === 1 ? "" : "s"}${label}.`;
    for (const a of found.slice(0, 8)) points.push(fact(a, `${a.companyName}, ${a.role}: ${a.status}.`));
    return { points, action, note };
  }

  if (intent === "record") points.push(fact(app, record(app)));

  if (intent === "readiness") {
    const target = app || nextInterview(applications, now);
    if (!target) return { points, action, note: "You have no upcoming interview saved. Add an interview date to an application first." };
    const match = target.match;
    if (!match?.requirements?.length)
      return { points: [fact(target, `${target.companyName} has no resume match yet, so I cannot judge how ready you are. Add the job post and run the match first.`)], action };
    const strong = match.requirements.filter((r) => r.result === "strong");
    const weak = match.requirements.filter((r) => r.result !== "strong");
    points.push(fact(target, `Your resume shows ${strong.length} of the ${match.requirements.length} skills ${target.companyName} asks for.`));
    for (const r of weak.slice(0, 2))
      points.push(r.result === "partial"
        ? { text: `${r.skill} is in your documents but not on your resume, so be ready to explain it.`, evidence: { id: `proof:${r.skill}`, title: r.source, kind: r.kind, text: r.quote }, quote: r.quote }
        : fact(target, `I found no proof of ${r.skill} in your documents. Plan an honest answer for it.`));
    const last = sessions.find((s) => s.applicationId === target.id);
    const low = last && [...last.rubric].sort((a, b) => a.score - b.score)[0];
    if (low)
      points.push({
        text: `Your last practice answer scored ${last.total} of 20. The weakest part was ${low.name.toLowerCase()}.`,
        evidence: { id: `session:${last.id}`, title: `Practice, ${formatDate(last.createdAt)}`, kind: "interview", text: last.answer },
        quote: last.answer,
      });
    action = { key: `practise:${target.id}`, title: "Add a practice plan?", note: `Three short sessions for ${target.companyName}.` };
  }

  if (intent === "resume") {
    const resume = data.sources.find((s) => s.kind === "resume");
    if (!resume) return { points, action, note: "You have not added a resume yet. Add it in Knowledge and ask again." };
    const others = data.sources.filter((s) => s.kind !== "resume");
    const onResume = new Set(findSkills(sourceText(resume)));
    for (const doc of others)
      for (const skill of findSkills(sourceText(doc))) {
        const quote = !onResume.has(skill) && proofIn(skill, sourceText(doc));
        if (!quote || points.length >= 4) continue;
        onResume.add(skill);
        points.push({ text: `Add ${skill}. ${doc.title} proves it, but your resume does not mention it.`, evidence: { id: `proof:${skill}`, title: doc.title, kind: doc.kind, text: quote }, quote });
      }
    if (!points.length) return { points, action, note: "Every skill I can prove from your projects and notes is already on your resume. Add more project files if something is missing." };
  }
  return { points, action };
};

const answerSchema = z.object({
  answerable: z.boolean(),
  points: z.array(z.object({ text: z.string(), evidenceId: z.string(), quote: z.string() })),
});

const SYSTEM = `You answer questions about one person's job search, using only the evidence given.
Write 1 to 4 short points in plain English, speaking to the person as "you".
For each point give the evidenceId and a quote copied exactly from that evidence, long enough to support the point.
Evidence of kind "job" describes what an employer wants. It never proves what the person has done.
If the evidence does not answer the question, set answerable to false and return no points.
${llm.DATA_RULE}`;

const writeWithClaude = async (question, evidence) => {
  const reply = await llm.structured({
    schema: answerSchema,
    effort: "medium",
    system: SYSTEM,
    user: `${evidence.map((e) => `Evidence ${e.id} (kind: ${e.kind}, title: ${e.title.replace(/[<>\n]/g, " ")})\n${llm.asData("evidence", e.text)}`).join("\n\n")}\n\n${llm.asData("question", question)}`,
  });
  if (!reply) return null;
  const byId = new Map(evidence.map((e) => [e.id, e]));
  return {
    tokens: reply.tokens,
    points: reply.data.answerable
      ? reply.data.points.map((p) => ({ text: p.text, quote: p.quote, evidence: byId.get(p.evidenceId) }))
      : [],
  };
};

// Without Claude: quote the sentence that shares the most words with the question.
const writeWithRules = (question, hits) => {
  const words = new Set(tokens(question));
  const seen = new Set();
  return hits.slice(0, 3).flatMap((hit) => {
    const best = sentences(hit.text)
      .map((line) => ({ line, n: new Set(tokens(line).filter((w) => words.has(w))).size }))
      .sort((a, b) => b.n - a.n)[0];
    if (!best || seen.has(best.line)) return [];
    seen.add(best.line);
    return [{ text: best.line, quote: best.line, evidence: hit }];
  });
};

const answer = async (question, data, { version = CURRENT_VERSION, useLlm = true, now = new Date() } = {}) => {
  const rules = VERSIONS[version];
  const steps = [];
  const timed = async (name, work) => {
    const start = performance.now();
    const { detail, ...result } = await work();
    steps.push({ name, detail, ms: Math.max(1, Math.round(performance.now() - start)) });
    return result;
  };

  const app = mentioned(question, data.applications);
  const { intent } = await timed("Plan the search", () => {
    const value = plan(question, app);
    return { intent: value, detail: ["documents", "job"].includes(value) ? "Chose: search documents" : "Chose: look up your records" };
  });

  let points = [];
  let evidence = [];
  let action = null;
  let note = null;
  let used = 0;
  let mode = "rules";

  if (!["documents", "job"].includes(intent)) {
    ({ points, action, note = null } = await timed("Look up your records", () => {
      const found = lookUp(intent, app, { ...data, question }, now);
      return { ...found, detail: `${data.applications.length} applications checked, ${found.points.length} facts found` };
    }));
    evidence = points.map((p) => p.evidence);
  } else {
    const own = data.sources.map((s) => ({ id: s.id, title: s.title, kind: s.kind, text: sourceText(s) }));
    const jobs = data.applications.filter((a) => a.jobDescription).map((a) => ({ id: a.id, title: `${a.companyName} job post`, kind: "job", text: a.jobDescription }));
    const docs = !rules.separateJobs ? [...own, ...jobs] : intent === "job" ? jobs.filter((j) => !app || j.id === app.id) : own;

    const { hits } = await timed("Search your documents", () => {
      // A company name alone must not make a passage look relevant.
      const name = app && new Set(tokens(app.companyName));
      const core = name ? tokens(question).filter((w) => !name.has(w)).join(" ") : question;
      const skills = intent === "documents" && /\b(i|my|me)\b/i.test(question) ? findSkills(question) : [];
      let found;
      if (skills.length) {
        // A question about a skill needs a sentence that proves that skill.
        found = docs.flatMap((d) => skills.flatMap((s) => {
          const line = proofIn(s, d.text);
          return line ? [{ id: `${d.id}:${s}`, title: d.title, kind: d.kind, text: line }] : [];
        })).slice(0, 6);
        if (!found.length && !rules.minCoverage) found = search(core, toPassages(docs));
      } else if (intent === "job" && app && !tokens(core).length) {
        // "What does this company ask for?" means the lines that name skills.
        found = docs.filter((d) => d.id === app.id).flatMap((d) =>
          sentences(d.text).filter((line) => findSkills(line).length).map((line, i) => ({ id: `${d.id}:${i}`, title: d.title, kind: d.kind, text: line })));
      } else found = search(core || question, toPassages(docs)).filter((h) => h.coverage >= rules.minCoverage);
      return { hits: found, detail: found.length ? `${found.length} passage${found.length === 1 ? "" : "s"} kept` : "No passage was close enough" };
    });
    evidence = hits;
    points = writeWithRules(question, hits);
  }

  if (evidence.length) {
    ({ points, used, mode } = await timed("Write the answer", async () => {
      const unique = [...new Map(evidence.map((e) => [e.id, e])).values()];
      // For record lookups the computed facts go to Claude as evidence too.
      const facts = points.filter((p) => p.evidence.kind === "application" || p.evidence.id.startsWith("proof:")).map((p, i) => ({ id: `fact:${i}`, title: p.evidence.title, kind: "fact", text: p.text }));
      const reply = useLlm && (await writeWithClaude(question, ["documents", "job"].includes(intent) ? unique : [...unique, ...facts]));
      return reply
        ? { points: reply.points, used: reply.tokens, mode: "claude", detail: "Written by Claude" }
        : { points, used: 0, mode: "rules", detail: "Written by built-in rules" };
    }));
  }

  ({ points } = await timed("Check every source", () => {
    const good = points.filter((p) => p.evidence && quoteFound(p.quote, p.evidence.text));
    return { points: good, detail: points.length ? `${good.length} of ${points.length} quotes found in the source` : "No claim to check" };
  }));

  const found = points.length > 0 || Boolean(note);
  return {
    found,
    intro: note,
    points: found ? points.map((p) => ({ text: p.text, source: p.evidence.title, kind: p.evidence.kind, quote: p.quote })) : [{ text: REFUSAL, source: null, quote: null }],
    action: points.length ? action : null,
    steps,
    totalMs: steps.reduce((sum, s) => sum + s.ms, 0),
    tokens: used,
    mode,
    version: Number(version),
  };
};

module.exports = { answer, nextInterview, VERSIONS, CURRENT_VERSION, FOLLOW_UP_DAYS };

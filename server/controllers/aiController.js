const { db, doc } = require("../config/db");
const { HttpError, text } = require("../utils/http");
const llm = require("../services/llm");
const assistant = require("../services/assistant");
const { extractJob } = require("../services/extract");
const { assess } = require("../services/match");
const { questionsFor, judge } = require("../services/interview");
const { suggestions, draftFor, weakTopic } = require("../services/planner");
const { runEval } = require("../services/evals");
const { loadUserData } = require("../services/userData");
const { STATUSES, findById, changeResumeLine } = require("./applicationController");

exports.status = (req, res) => {
  const on = llm.isEnabled();
  res.json({ claude: on, model: on ? llm.MODEL : null });
};

exports.extract = async (req, res) => {
  const post = text(req.body.post, "Job post", { max: 20000 });
  const [job, data] = await Promise.all([extractJob(post), loadUserData(req.user.userId)]);
  const skills = assess(job.skills, data.sources).map((r) => ({ name: r.skill, result: r.result }));
  const points = skills.reduce((n, s) => n + (s.result === "strong" ? 1 : s.result === "partial" ? 0.5 : 0), 0);
  res.json({
    ...job,
    skills,
    percent: skills.length && data.sources.length ? Math.round((points / skills.length) * 100) : null,
    hasSources: data.sources.length > 0,
  });
};

exports.ask = async (req, res) => {
  const question = text(req.body.question, "Question", { max: 500 });
  const answer = await assistant.answer(question, await loadUserData(req.user.userId));
  if (answer.action) {
    const decided = await db().planItem.findUnique({ where: { userId_key: { userId: req.user.userId, key: answer.action.key } } });
    if (decided?.state === "approved") answer.action.item = { state: decided.state, draft: decided.draft };
  }
  const run = await db().aiRun.create({ data: { userId: req.user.userId, question, answer } });
  res.json({ id: run.id, question, answer });
};

exports.history = async (req, res) => {
  const runs = await db().aiRun.findMany({ where: { userId: req.user.userId }, orderBy: { createdAt: "desc" }, take: 10 });
  res.json(runs.reverse().map((r) => ({ id: r.id, question: r.question, answer: r.answer })));
};

exports.clearHistory = async (req, res) => {
  await db().aiRun.deleteMany({ where: { userId: req.user.userId } });
  res.json({ message: "Chat cleared" });
};

exports.dashboard = async (req, res) => {
  const userId = req.user.userId;
  const [data, decisions] = await Promise.all([loadUserData(userId), db().planItem.findMany({ where: { userId }, orderBy: { createdAt: "asc" } })]);
  const decided = new Map(decisions.map((d) => [d.key, d]));
  const all = suggestions(data);
  const live = new Set(all.map((s) => s.key));
  const view = (s) => ({ key: s.key, title: s.title, why: s.why, source: s.source, state: decided.get(s.key)?.state || "open", draft: decided.get(s.key)?.draft || "" });
  // An accepted resume line no longer appears as a suggestion, so show the saved decision.
  const done = decisions
    .filter((d) => d.state === "approved" && d.key.startsWith("resume:") && !live.has(d.key))
    .map((d) => ({ key: d.key, title: d.title, why: "This line is now on your resume in Tracktern.", source: "Knowledge", state: "approved", draft: d.draft }));
  const open = all.filter((s) => !decided.has(s.key)).slice(0, 3).map(view);
  const rest = all.filter((s) => decided.get(s.key)?.state === "approved").map(view);

  const interview = assistant.nextInterview(data.applications, new Date());
  const count = (status) => data.applications.filter((a) => a.status === status).length;
  const requirements = interview?.match?.requirements || [];
  res.json({
    counts: STATUSES.map((status) => ({ status, count: count(status) })),
    total: data.applications.length,
    hasResume: data.sources.some((s) => s.kind === "resume"),
    suggestions: open,
    approved: [...rest, ...done],
    interview: !interview ? null : {
      id: interview.id, companyName: interview.companyName, role: interview.role, date: interview.interviewDate,
      score: interview.match?.score ?? null,
      proven: requirements.filter((r) => r.result === "strong").length,
      required: requirements.length,
      weakest: weakTopic(interview, data.sessions).topic,
    },
    recent: [...data.applications]
      .sort((a, b) => new Date(b.appliedDate) - new Date(a.appliedDate))
      .slice(0, 5)
      .map((a) => ({ _id: a._id, companyName: a.companyName, role: a.role, status: a.status, appliedDate: a.appliedDate, score: a.match?.score ?? null })),
  });
};

exports.decide = async (req, res) => {
  const userId = req.user.userId;
  const key = text(req.body.key, "Suggestion", { max: 200 });
  const { state } = req.body;
  if (!["approved", "skipped", "open"].includes(state)) throw new HttpError(400, "Choose approve, skip or undo.");

  const where = { userId_key: { userId, key } };
  const existing = await db().planItem.findUnique({ where });
  const resumeChange = async (add) => {
    const [, appId, ...skill] = key.split(":");
    const application = await findById(appId, userId);
    await changeResumeLine(application, userId, skill.join(":"), add);
  };

  if (state === "open") {
    if (existing?.state === "approved" && key.startsWith("resume:")) await resumeChange(false);
    if (existing) await db().planItem.delete({ where });
    return res.json({ key, state });
  }
  if (existing?.state === state) return res.json({ key, state, draft: existing.draft });

  const data = await loadUserData(userId);
  const item = suggestions(data).find((s) => s.key === key);
  if (!item) throw new HttpError(404, "This suggestion no longer applies.");
  let draft = "";
  if (state === "approved") {
    const app = data.applications.find((a) => a.id === item.appId);
    if (item.type === "resume") {
      draft = app.match.suggestions.find((s) => s.skill === item.skill).line;
      await resumeChange(true);
    } else {
      const user = await db().user.findUnique({ where: { id: userId } });
      draft = draftFor(item, app, user?.name || "");
    }
  }
  const decision = { title: item.title, state, draft };
  await db().planItem.upsert({ where, update: decision, create: { userId, key, ...decision } });
  res.json({ key, state, draft });
};

const ownApplication = (req) => findById(req.params.id, req.user.userId);

exports.interview = async (req, res) => {
  const application = await ownApplication(req);
  const sessions = await db().interviewSession.findMany({ where: { userId: req.user.userId, applicationId: application._id }, orderBy: { createdAt: "desc" } });
  res.json({
    questions: questionsFor(application).map((q) => {
      const last = sessions.find((s) => s.question === q.question);
      return { ...q, last: last && { answer: last.answer, rubric: last.rubric, total: last.total, next: last.next, mode: last.mode } };
    }),
  });
};

exports.scoreAnswer = async (req, res) => {
  const application = await ownApplication(req);
  const question = text(req.body.question, "Question", { max: 400 });
  const answer = text(req.body.answer, "Answer", { max: 6000 });
  const asked = questionsFor(application).find((q) => q.question === question);
  if (!asked) throw new HttpError(404, "This question has changed. Reload the page.");
  const result = await judge(question, answer);
  await db().interviewSession.create({ data: { userId: req.user.userId, applicationId: application._id, topic: asked.topic, question, answer, ...result } });
  res.status(201).json(result);
};

exports.quality = async (req, res) => {
  const userId = req.user.userId;
  const versions = Object.entries(assistant.VERSIONS).map(([id, v]) => ({ id: Number(id), summary: v.summary, current: Number(id) === assistant.CURRENT_VERSION }));
  const results = await Promise.all(versions.map((v) => db().evalRun.findFirst({ where: { userId, version: v.id }, orderBy: { createdAt: "desc" } })));
  const runs = await db().aiRun.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 });

  const byStep = {};
  for (const run of runs) for (const s of run.answer?.steps || []) (byStep[s.name] ||= []).push(s.ms);
  const middle = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  res.json({
    versions: versions.map((v, i) => ({ ...v, result: results[i] && { metrics: results[i].metrics, failures: results[i].failures, mode: results[i].mode, at: results[i].createdAt } })),
    timing: {
      answers: runs.length,
      total: runs.length ? middle(runs.map((r) => r.answer.totalMs)) : null,
      steps: Object.entries(byStep).map(([name, list]) => ({ name, ms: middle(list) })),
    },
  });
};

exports.runEval = async (req, res) => {
  const version = Number(req.body.version);
  if (!assistant.VERSIONS[version]) throw new HttpError(400, "Choose a valid version.");
  const useLlm = req.body.mode === "claude";
  if (useLlm && !llm.isEnabled()) throw new HttpError(400, "Claude is not connected on this server.");
  const mode = useLlm ? "claude" : "rules";
  const result = await runEval(version, { useLlm });
  const run = await db().evalRun.create({ data: { userId: req.user.userId, version, mode, ...result } });
  res.status(201).json({ metrics: run.metrics, failures: run.failures, mode, at: run.createdAt });
};

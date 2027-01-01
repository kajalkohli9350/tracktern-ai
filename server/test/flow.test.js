const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
process.env.AI_MODE = "rules";
const { start } = require("./helpers");

const DAY = 86400000;
const post = "AI Engineer at Lumen Robotics\nWe need Python, RAG, MongoDB, LLM evaluation and Docker.";
let t, token, app;
const call = (method, path, body) => t.api(method, path, { token, body });
before(async () => {
  t = await start("flow");
  token = await t.user("flow@example.com");
});
after(() => t.stop());

test("a new user gets an empty dashboard", async () => {
  const { data } = await call("GET", "/ai/dashboard");
  assert.equal(data.total, 0);
  assert.deepEqual(data.suggestions, []);
  assert.equal(data.interview, null);
  assert.equal((await call("POST", "/ai/ask", { question: "Am I ready?" })).data.answer.found, false);
});

test("sources and search", async () => {
  await call("POST", "/sources", { kind: "resume", title: "Resume", text: "Built a chatbot using Python and RAG.\nModelled orders in MongoDB." });
  const project = await call("POST", "/sources", { kind: "project", title: "Bot README", text: "Ran an evaluation on 40 test questions.\nI have never used Docker." });
  assert.equal(project.status, 201);
  assert.match((await call("POST", "/sources/search", { query: "test questions" })).data[0].text, /40/);
});

test("extract reads a post and compares it with the sources", async () => {
  const { data } = await call("POST", "/ai/extract", { post });
  assert.equal(data.companyName, "Lumen Robotics");
  assert.equal(data.role, "AI Engineer");
  assert.equal(data.skills.find((s) => s.name === "Docker").result, "none");
});

test("saving an application keeps notes and the job post, and scores it", async () => {
  const soon = new Date(Date.now() + 4 * DAY).toISOString();
  const r = await call("POST", "/applications/add", { companyName: "Lumen Robotics", role: "AI Engineer", status: "Interview", notes: "Ask about team", jobDescription: post, interviewDate: soon });
  assert.equal(r.status, 201);
  app = r.data;
  assert.equal(app.notes, "Ask about team");
  const by = Object.fromEntries(app.match.requirements.map((x) => [x.skill, x.result]));
  assert.deepEqual(by, { Python: "strong", RAG: "strong", MongoDB: "strong", LLMs: "none", "LLM evaluation": "partial", Docker: "none" });
  assert.equal(app.match.parts.reduce((n, p) => n + p.value, 0), app.match.score);
});

test("a resume suggestion can be used and undone, and only exists with proof", async () => {
  assert.deepEqual(app.match.suggestions.map((s) => s.skill), ["LLM evaluation"]);
  const up = (await call("POST", `/applications/${app._id}/suggestion`, { skill: "LLM evaluation" })).data;
  assert.ok(up.match.score > app.match.score);
  assert.deepEqual(up.match.accepted, ["LLM evaluation"]);
  const down = (await call("POST", `/applications/${app._id}/suggestion`, { skill: "LLM evaluation", undo: true })).data;
  assert.equal(down.match.score, app.match.score);
  assert.equal((await call("POST", `/applications/${app._id}/suggestion`, { skill: "Docker" })).status, 404);
});

test("the match is marked out of date when a source changes", async () => {
  await call("POST", `/applications/${app._id}/match`);
  assert.equal((await call("GET", `/applications/${app._id}`)).data.stale, false);
  await call("POST", "/sources", { kind: "note", title: "Class demo", text: "Packaged the app with Docker." });
  assert.equal((await call("GET", `/applications/${app._id}`)).data.stale, true);
  const again = (await call("POST", `/applications/${app._id}/match`)).data;
  assert.equal(again.match.requirements.find((r) => r.skill === "Docker").result, "partial");
});

test("dashboard decisions are saved, give a draft and can be undone", async () => {
  await call("POST", "/applications/add", { companyName: "Kitebase", role: "Intern", appliedDate: new Date(Date.now() - 14 * DAY).toISOString() });
  const { suggestions } = (await call("GET", "/ai/dashboard")).data;
  assert.equal(suggestions.length, 3);
  const { interview } = (await call("GET", "/ai/dashboard")).data;
  assert.ok(suggestions[0].title.includes(interview.weakest));
  const follow = suggestions.find((s) => s.key.startsWith("followup:"));
  const ok = await call("POST", "/ai/decide", { key: follow.key, state: "approved" });
  assert.match(ok.data.draft, /Kitebase/);
  assert.match(ok.data.draft, /Test Person/);
  assert.ok((await call("GET", "/ai/dashboard")).data.approved.some((s) => s.key === follow.key && s.draft));
  await call("POST", "/ai/decide", { key: follow.key, state: "open" });
  assert.ok((await call("GET", "/ai/dashboard")).data.suggestions.some((s) => s.key === follow.key));

  const resume = suggestions.find((s) => s.key.startsWith("resume:"));
  await call("POST", "/ai/decide", { key: resume.key, state: "approved" });
  assert.equal((await call("GET", "/sources")).data[0].additions.length, 1);
  assert.ok((await call("GET", "/ai/dashboard")).data.approved.some((s) => s.key === resume.key));
  await call("POST", "/ai/decide", { key: resume.key, state: "open" });
  assert.equal((await call("GET", "/sources")).data[0].additions.length, 0);
});

test("the assistant answers with real quotes and refuses without proof", async () => {
  const ready = (await call("POST", "/ai/ask", { question: "Am I ready for the Lumen Robotics interview?" })).data.answer;
  assert.ok(ready.points.length >= 2 && ready.points.every((p) => p.source && p.quote));
  assert.ok(ready.action.key.startsWith("practise:"));
  assert.equal(ready.steps.at(-1).name, "Check every source");
  const no = (await call("POST", "/ai/ask", { question: "Do I have AWS experience?" })).data.answer;
  assert.equal(no.found, false);
  assert.ok((await call("GET", "/ai/history")).data.length >= 3);
});

test("interview answers are scored and remembered", async () => {
  const { questions } = (await call("GET", `/ai/interview/${app._id}`)).data;
  assert.ok(["LLM evaluation", "Docker"].includes(questions[0].topic));
  const weak = (await call("POST", `/ai/interview/${app._id}`, { question: questions[0].question, answer: "It looked right." })).data;
  const good = (await call("POST", `/ai/interview/${app._id}`, { question: questions[0].question, answer: "I tested 40 questions because a wrong answer would lose trust." })).data;
  assert.ok(good.total > weak.total);
  assert.equal((await call("GET", `/ai/interview/${app._id}`)).data.questions[0].last.total, good.total);
});

test("quality tests run and version 3 refuses better than version 1", async () => {
  const one = (await call("POST", "/ai/quality", { version: 1 })).data;
  const three = (await call("POST", "/ai/quality", { version: 3 })).data;
  const refusal = (r) => r.metrics.find((m) => m.key === "refusal").percent;
  assert.ok(refusal(three) > refusal(one));
  assert.ok(three.metrics.every((m) => m.ok), JSON.stringify(three.failures));
  const q = (await call("GET", "/ai/quality")).data;
  assert.equal(q.versions.length, 3);
  assert.ok(q.timing.answers >= 3);
  assert.equal((await call("POST", "/ai/quality", { version: 3, mode: "claude" })).status, 400);
});

test("delete can be undone", async () => {
  await call("DELETE", `/applications/${app._id}`);
  assert.equal((await call("GET", "/applications")).data.length, 1);
  assert.equal((await call("POST", `/applications/${app._id}/restore`)).status, 200);
  assert.equal((await call("GET", "/applications")).data.length, 2);
});

test("PDF text can be read and a fake PDF is refused", async () => {
  const stream = "BT /F1 12 Tf 20 100 Td (Built APIs with FastAPI) Tj ET";
  const objects = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>", `<</Length ${stream.length}>>stream\n${stream}\nendstream`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
  let pdf = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj${o}endobj\n`; return p; });
  const x = pdf.length;
  pdf += `xref\n0 6\n0000000000 65535 f \n${at.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  const ok = await t.api("POST", "/sources/read-pdf", { token, raw: pdf, type: "application/pdf" });
  assert.match(ok.data.text, /FastAPI/);
  assert.equal((await t.api("POST", "/sources/read-pdf", { token, raw: "hello", type: "application/pdf" })).status, 400);
});

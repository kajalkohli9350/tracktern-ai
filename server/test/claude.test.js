// Checks the Claude path against a fake API, so no key and no cost.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

let fake, next, last, llm, answer, extractJob, judge;
before(async () => {
  fake = http.createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => {
      last = { body: JSON.parse(body), beta: req.headers["anthropic-beta"] };
      const r = next(last.body);
      res.writeHead(r.status || 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(r.status ? { type: "error", error: { type: "authentication_error", message: "no" } } : {
        id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-6", stop_sequence: null,
        stop_reason: r.stop || "end_turn", usage: { input_tokens: 100, output_tokens: 20 },
        content: r.json ? [{ type: "text", text: JSON.stringify(r.json) }] : [] }));
    });
  }).listen(0);
  await new Promise((done) => fake.once("listening", done));
  process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
  process.env.ANTHROPIC_API_KEY = "test-key";
  delete process.env.AI_MODE;
  llm = require("../services/llm");
  ({ answer } = require("../services/assistant"));
  ({ extractJob } = require("../services/extract"));
  ({ judge } = require("../services/interview"));
});
after(() => { fake.close(); fake.closeAllConnections(); });

const data = { applications: [], sessions: [], sources: [{ id: "s1", title: "Resume", kind: "resume", text: "Built a bot with Python." }] };

test("sends the expected request", async () => {
  next = () => ({ json: { answerable: true, points: [{ text: "Yes, you built a bot.", evidenceId: "s1:Python", quote: "Built a bot with Python." }] } });
  const r = await answer("Do I have Python experience?", data);
  assert.equal(r.mode, "claude");
  assert.equal(r.tokens, 120);
  assert.equal(r.points[0].source, "Resume");
  assert.equal(last.body.model, llm.MODEL);
  assert.equal(last.body.output_config.format.type, "json_schema");
  assert.match(last.beta, /server-side-fallback/);
});

test("drops a made-up quote and a made-up source", async () => {
  next = () => ({ json: { answerable: true, points: [{ text: "You led a team.", evidenceId: "s1:Python", quote: "Led a team of 9." }, { text: "x", evidenceId: "nope", quote: "Built a bot" }] } });
  assert.equal((await answer("Do I have Python experience?", data)).found, false);
});

test("does not call Claude when there is no evidence", async () => {
  next = () => assert.fail("should not be called");
  const r = await answer("Do I have AWS experience?", data);
  assert.equal(r.found, false);
  assert.equal(r.tokens, 0);
});

test("falls back to rules on errors, refusals and schema failures", async () => {
  for (const reply of [{ status: 401 }, { stop: "refusal" }, { stop: "schema_enforcement_failed" }, { json: { wrong: 1 } }]) {
    next = () => reply;
    const r = await answer("Do I have Python experience?", data);
    assert.equal(r.mode, "rules");
    assert.equal(r.found, true);
  }
});

test("ignores a company that is not in the post", async () => {
  next = () => ({ json: { companyName: "Imaginary Inc", role: "AI Engineer", skills: ["Python", "Haystack", "COBOL"] } });
  const r = await extractJob("AI Engineer at Copperline\nPython and Haystack.");
  assert.equal(r.companyName, "Copperline");
  assert.deepEqual(r.skills, ["Python", "Haystack"]);
});

test("keeps interview scores between 1 and 5", async () => {
  const m = (score) => ({ score, comment: "ok" });
  next = () => ({ json: { clear: m(9), evidence: m(0), reasoning: m(3.4), own: m(5), next: "n" } });
  const r = await judge("q", "a");
  assert.deepEqual(r.rubric.map((x) => x.score), [5, 1, 3, 5]);
  assert.equal(r.total, 14);
});

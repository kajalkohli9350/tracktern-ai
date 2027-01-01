const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
process.env.AI_MODE = "rules";
const { start } = require("./helpers");

let t, a, b, id, sourceId;
before(async () => {
  t = await start("security");
  a = await t.user("a@example.com");
  b = await t.user("B@Example.com");
  id = (await t.api("POST", "/applications/add", { token: a, body: { companyName: "Acme", role: "Dev" } })).data._id;
  sourceId = (await t.api("POST", "/sources", { token: a, body: { kind: "note", title: "n", text: "private words" } })).data._id;
});
after(() => t.stop());

test("the user list is no longer public", async () => {
  assert.equal((await t.api("GET", "/register")).status, 404);
});

test("registration never returns the password", async () => {
  const r = await t.api("POST", "/auth/register", { body: { name: "C", email: "c@example.com", password: "password-1" } });
  assert.equal(r.status, 201);
  assert.equal(JSON.stringify(r.data).includes("$2"), false);
});

test("registration checks its input", async () => {
  const bad = [{ name: "", email: "x@y.co", password: "password-1" }, { name: "x", email: "nope", password: "password-1" }, { name: "x", email: "x@y.co", password: "short" }, { name: "x", email: { $gt: "" }, password: "password-1" }, { name: "A", email: "A@EXAMPLE.com", password: "password-1" }];
  for (const body of bad) assert.equal((await t.api("POST", "/auth/register", { body })).status, 400);
});

test("login works in any letter case and gives one message for all failures", async () => {
  assert.equal((await t.api("POST", "/auth/login", { body: { email: "b@example.COM", password: "password-1" } })).status, 200);
  const wrong = await t.api("POST", "/auth/login", { body: { email: "a@example.com", password: "wrong" } });
  const nobody = await t.api("POST", "/auth/login", { body: { email: "zz@example.com", password: "wrong" } });
  assert.equal(wrong.status, 400);
  assert.equal(wrong.data.message, nobody.data.message);
  assert.equal((await t.api("POST", "/auth/login", { body: { email: { $gt: "" }, password: "password-1" } })).status, 400);
});

test("every private route needs a login", async () => {
  for (const path of ["/applications", "/sources", "/ai/dashboard", "/ai/history", "/ai/quality"])
    assert.equal((await t.api("GET", path)).status, 401);
  assert.equal((await t.api("GET", "/applications", { token: "junk" })).status, 401);
});

test("one user cannot reach another user's records", async () => {
  const calls = [["GET", `/applications/${id}`], ["PUT", `/applications/${id}`, { role: "Hacked" }], ["DELETE", `/applications/${id}`], ["POST", `/applications/${id}/match`], ["POST", `/applications/${id}/suggestion`, { skill: "Docker" }], ["GET", `/ai/interview/${id}`], ["POST", `/ai/interview/${id}`, { question: "q", answer: "a" }], ["PUT", `/sources/${sourceId}`, { text: "x" }], ["DELETE", `/sources/${sourceId}`], ["POST", "/ai/decide", { key: `followup:${id}`, state: "approved" }]];
  for (const [method, path, body] of calls)
    assert.equal((await t.api(method, path, { token: b, body })).status, 404, `${method} ${path}`);
  assert.deepEqual((await t.api("POST", "/sources/search", { token: b, body: { query: "private words" } })).data, []);
  assert.equal((await t.api("GET", `/applications/${id}`, { token: a })).data.role, "Dev");
});

test("a request cannot change the owner or the score", async () => {
  await t.api("PUT", `/applications/${id}`, { token: a, body: { user: "000000000000000000000000", match: { score: 100 } } });
  const r = await t.api("GET", `/applications/${id}`, { token: a });
  assert.equal(r.status, 200);
  assert.equal(r.data.match, null);
});

test("bad ids and bad values give clear errors", async () => {
  assert.equal((await t.api("GET", "/applications/not-an-id", { token: a })).status, 404);
  assert.equal((await t.api("PUT", `/applications/${id}`, { token: a, body: { status: "Maybe" } })).status, 400);
  assert.equal((await t.api("PUT", `/applications/${id}`, { token: a, body: { interviewDate: "soon" } })).status, 400);
  assert.equal((await t.api("POST", "/applications/add", { token: a, raw: "{bad" })).status, 400);
});

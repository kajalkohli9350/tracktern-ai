process.env.JWT_SECRET = "test-secret";
const path = require("path");
const { execFileSync } = require("child_process");
const { db, disconnectDB } = require("../config/db");

// Each test file uses its own schema, so files can run side by side.
// The name always ends in _test and is removed afterwards. Your real DATABASE_URL is never read.
exports.start = async (name) => {
  const url_ = new URL(process.env.TEST_DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:5432/postgres");
  const schema = `tracktern_${name}_${process.pid}_test`;
  url_.searchParams.set("schema", schema);
  process.env.DATABASE_URL = url_.href;
  const prisma = path.join(path.dirname(require.resolve("prisma/package.json")), "build", "index.js");
  execFileSync(process.execPath, [prisma, "db", "push", "--skip-generate"], { cwd: path.join(__dirname, ".."), env: process.env, stdio: "pipe" });
  const server = require("../app").listen(0);
  await new Promise((done) => server.once("listening", done));
  const url = `http://127.0.0.1:${server.address().port}/api`;

  const api = async (method, path, { token, body, raw, type } = {}) => {
    const res = await fetch(url + path, {
      method,
      headers: { "Content-Type": type || "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: raw ?? (body && JSON.stringify(body)),
    });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  const user = async (email) =>
    (await api("POST", "/auth/register", { body: { name: "Test Person", email, password: "password-1" } })).data.token;
  const stop = async () => {
    await db().$executeRawUnsafe(`DROP SCHEMA "${schema}" CASCADE`);
    await disconnectDB();
    server.close();
    server.closeAllConnections();
  };
  return { api, user, stop };
};

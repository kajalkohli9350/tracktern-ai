// Copies all data from MongoDB to PostgreSQL. It only reads from MongoDB.
// Safe to run again: records that are already copied are skipped.
require("dotenv").config();
const mongoose = require("mongoose");
const { db, disconnectDB } = require("../config/db");

// PostgreSQL does not accept the NUL character in text.
const clean = (value) =>
  JSON.parse(JSON.stringify(value ?? null).replace(/(?<!\\)((?:\\\\)*)\\u0000/g, "$1"));
const str = (value, fallback = "") => (value == null ? fallback : clean(String(value)));
const date = (value) => (value ? new Date(value) : undefined);
const json = (value) => (value == null ? undefined : clean(value));

const read = (name) => mongoose.connection.db.collection(name).find().toArray();

const copy = async (collection, model, userIds, toRow) => {
  const docs = await read(collection);
  const rows = docs
    .filter((d) => !userIds || userIds.has(String(d.user)))
    .map((d) => ({
      id: String(d._id),
      createdAt: date(d.createdAt),
      updatedAt: date(d.updatedAt),
      ...(userIds && { userId: String(d.user) }),
      ...toRow(d),
    }));
  const { count } = await db()[model].createMany({ data: rows, skipDuplicates: true });
  const skipped = docs.length - rows.length;
  console.log(
    `${collection}: ${docs.length} in MongoDB, ${count} copied, ${rows.length - count} already there` +
      (skipped ? `, ${skipped} without an owner (not copied)` : ""),
  );
};

async function main() {
  for (const name of ["MONGO_URI", "DATABASE_URL"])
    if (!process.env[name]) throw new Error(`Set ${name} in server/.env.`);
  await mongoose.connect(process.env.MONGO_URI);

  await copy("users", "user", null, (d) => ({
    name: str(d.name),
    email: str(d.email),
    password: d.password,
  }));
  const userIds = new Set((await db().user.findMany({ select: { id: true } })).map((u) => u.id));

  await copy("applications", "application", userIds, (d) => ({
    companyName: str(d.companyName),
    role: str(d.role),
    status: str(d.status, "Applied"),
    appliedDate: date(d.appliedDate),
    interviewDate: date(d.interviewDate),
    notes: str(d.notes),
    jobDescription: str(d.jobDescription),
    match: json(d.match),
    deletedAt: date(d.deletedAt),
  }));
  await copy("sources", "source", userIds, (d) => ({
    title: str(d.title),
    kind: str(d.kind, "note"),
    text: str(d.text),
    additions: json(d.additions) ?? [],
    enabled: d.enabled !== false,
  }));
  await copy("airuns", "aiRun", userIds, (d) => ({
    question: str(d.question),
    answer: json(d.answer) ?? {},
  }));
  await copy("evalruns", "evalRun", userIds, (d) => ({
    version: d.version,
    mode: d.mode,
    metrics: json(d.metrics),
    failures: json(d.failures),
  }));
  await copy("interviewsessions", "interviewSession", userIds, (d) => ({
    applicationId: d.application ? String(d.application) : null,
    topic: str(d.topic),
    question: str(d.question),
    answer: str(d.answer),
    rubric: json(d.rubric) ?? [],
    total: d.total,
    next: d.next,
    mode: d.mode,
  }));
  await copy("planitems", "planItem", userIds, (d) => ({
    key: str(d.key),
    title: d.title,
    state: str(d.state),
    draft: str(d.draft),
  }));
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
    await mongoose.disconnect();
  });

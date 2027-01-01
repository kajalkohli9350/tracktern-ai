const { db, doc, Prisma } = require("../config/db");
const { HttpError, text } = require("../utils/http");
const { runMatch } = require("../services/match");
const { signatureOf } = require("../services/userData");

const STATUSES = ["Applied", "Interview", "Offer", "Rejected"];
const DAY = 24 * 60 * 60 * 1000;

const date = (value, name) => {
  if (!value) return null;
  const parsed = new Date(value);
  if (typeof value !== "string" || Number.isNaN(parsed.getTime()))
    throw new HttpError(400, `${name} is not a valid date.`);
  return parsed;
};

// Copies only the fields a user may set. `user` and `match` can never come from the request.
const readFields = (body, { partial = false } = {}) => {
  const fields = {};
  const has = (key) => !partial || body[key] !== undefined;
  if (has("companyName")) fields.companyName = text(body.companyName, "Company name", { max: 120 });
  if (has("role")) fields.role = text(body.role, "Role", { max: 120 });
  if (body.status !== undefined) {
    if (!STATUSES.includes(body.status)) throw new HttpError(400, "Choose a valid status.");
    fields.status = body.status;
  }
  if (body.notes !== undefined) fields.notes = text(body.notes, "Notes", { max: 5000, required: false });
  if (body.jobDescription !== undefined)
    fields.jobDescription = text(body.jobDescription, "Job post", { max: 20000, required: false });
  if (body.interviewDate !== undefined) fields.interviewDate = date(body.interviewDate, "Interview date");
  if (body.appliedDate) fields.appliedDate = date(body.appliedDate, "Applied date");
  return fields;
};

// Every lookup includes the owner, so one user can never reach another user's record.
const findById = async (id, userId) => {
  const application = await db().application.findFirst({ where: { id, userId, deletedAt: null } });
  if (!application) throw new HttpError(404, "Application not found.");
  return doc(application);
};
const findOwn = (req) => findById(req.params.id, req.user.userId);

const update = async (id, data) => doc(await db().application.update({ where: { id }, data }));

const sourcesOf = async (userId) =>
  (await db().source.findMany({ where: { userId, enabled: true }, orderBy: { createdAt: "asc" } })).map(doc);

const saveMatch = async (application, userId, options) => {
  const sources = await sourcesOf(userId);
  const match = { ...(await runMatch(application, sources, options)), signature: signatureOf(sources) };
  return update(application._id, { match });
};

// Deleted applications stay for one day so they can be restored.
const purgeDeleted = (userId) =>
  db().application.deleteMany({ where: { userId, deletedAt: { lt: new Date(Date.now() - DAY) } } });

exports.addApplication = async (req, res) => {
  let application = doc(await db().application.create({ data: { ...readFields(req.body), userId: req.user.userId } }));
  if (application.jobDescription) application = await saveMatch(application, req.user.userId);
  res.status(201).json(application);
};

exports.getApplications = async (req, res) => {
  await purgeDeleted(req.user.userId);
  const rows = await db().application.findMany({
    where: { userId: req.user.userId, deletedAt: null },
    orderBy: [{ appliedDate: "desc" }, { createdAt: "desc" }],
  });
  // The list leaves out the long fields.
  res.json(rows.map((row) => {
    const { jobDescription, match, ...application } = doc(row);
    const { requirements, suggestions, signature, ...summary } = match || {};
    return { ...application, match: match && summary };
  }));
};

exports.getApplication = async (req, res) => {
  const application = await findOwn(req);
  const stale = Boolean(application.match) &&
    application.match.signature !== signatureOf(await sourcesOf(req.user.userId));
  res.json({ ...application, stale });
};

exports.updateApplication = async (req, res) => {
  const application = await findOwn(req);
  const fields = readFields(req.body, { partial: true });
  const newPost = fields.jobDescription !== undefined && fields.jobDescription !== application.jobDescription;
  let updated = await update(application._id, { ...fields, ...(newPost && { match: Prisma.DbNull }) });
  if (newPost && updated.jobDescription) updated = await saveMatch(updated, req.user.userId);
  res.json(updated);
};

exports.deleteApplication = async (req, res) => {
  const { _id } = await findOwn(req);
  await update(_id, { deletedAt: new Date() });
  res.json({ message: "Application deleted" });
};

exports.restoreApplication = async (req, res) => {
  const where = { id: req.params.id, userId: req.user.userId };
  const { count } = await db().application.updateMany({
    where: { ...where, deletedAt: { gte: new Date(Date.now() - DAY) } },
    data: { deletedAt: null },
  });
  if (!count) throw new HttpError(404, "This application can no longer be restored.");
  res.json(doc(await db().application.findFirst({ where })));
};

exports.matchApplication = async (req, res) => {
  const application = await findOwn(req);
  if (!application.jobDescription) throw new HttpError(400, "Add the job post first.");
  res.json({ ...(await saveMatch(application, req.user.userId)), stale: false });
};

// Adds or removes one suggested line on the user's resume, then scores again.
const changeResumeLine = async (application, userId, skill, add) => {
  const resumes = await db().source.findMany({ where: { userId, kind: "resume" }, orderBy: { updatedAt: "desc" } });
  const resume = resumes.find((r) => r.enabled);
  if (!resume) throw new HttpError(400, "Add your resume in Knowledge first.");
  const setAdditions = (id, additions) => db().source.update({ where: { id }, data: { additions } });
  if (add) {
    const suggestion = application.match?.suggestions?.find((s) => s.skill === skill);
    if (!suggestion) throw new HttpError(404, "This suggestion no longer applies. Run the match again.");
    if (!resume.additions.some((a) => a.skill === skill))
      await setAdditions(resume.id, [...resume.additions, { skill, line: suggestion.line }]);
  } else {
    // The line may be on an older resume, so clear it from every one.
    for (const old of resumes.filter((r) => r.additions.some((a) => a.skill === skill)))
      await setAdditions(old.id, old.additions.filter((a) => a.skill !== skill));
  }
  return saveMatch(application, userId, { useLlm: false, skills: application.match?.skills });
};

exports.STATUSES = STATUSES;
exports.findById = findById;
exports.changeResumeLine = changeResumeLine;

exports.applySuggestion = async (req, res) => {
  const application = await findOwn(req);
  const skill = text(req.body.skill, "Skill", { max: 60 });
  const updated = await changeResumeLine(application, req.user.userId, skill, req.body.undo !== true);
  res.json({ ...updated, stale: false });
};

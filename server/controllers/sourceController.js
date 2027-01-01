const { db, doc } = require("../config/db");
const { HttpError, text } = require("../utils/http");
const { toPassages, search, sourceText } = require("../services/retrieval");

const KINDS = ["resume", "project", "note"];
const present = (row) => {
  const source = doc(row);
  return { ...source, passages: toPassages([{ id: source._id, title: source.title, kind: source.kind, text: sourceText(source) }]).length };
};

const findOwn = async (req) => {
  const source = await db().source.findFirst({ where: { id: req.params.id, userId: req.user.userId } });
  if (!source) throw new HttpError(404, "Source not found.");
  return source;
};

exports.list = async (req, res) => {
  const sources = await db().source.findMany({ where: { userId: req.user.userId }, orderBy: { createdAt: "asc" } });
  res.json(sources.map(present));
};

exports.create = async (req, res) => {
  if (!KINDS.includes(req.body.kind)) throw new HttpError(400, "Choose resume, project or note.");
  if ((await db().source.count({ where: { userId: req.user.userId } })) >= 50)
    throw new HttpError(400, "You can keep up to 50 sources. Delete one first.");
  const source = await db().source.create({
    data: {
      userId: req.user.userId,
      kind: req.body.kind,
      title: text(req.body.title, "Title", { max: 120 }),
      text: text(req.body.text, "Text", { max: 50000 }),
    },
  });
  res.status(201).json(present(source));
};

exports.update = async (req, res) => {
  const source = await findOwn(req);
  const changes = {};
  if (req.body.title !== undefined) changes.title = text(req.body.title, "Title", { max: 120 });
  if (req.body.text !== undefined) changes.text = text(req.body.text, "Text", { max: 50000 });
  if (typeof req.body.enabled === "boolean") changes.enabled = req.body.enabled;
  // Skip the write when nothing differs, so match scores are not marked out of date.
  const changed = Object.entries(changes).some(([key, value]) => source[key] !== value);
  res.json(present(changed ? await db().source.update({ where: { id: source.id }, data: changes }) : source));
};

exports.remove = async (req, res) => {
  const { id } = await findOwn(req);
  await db().source.delete({ where: { id } });
  res.json({ message: "Source deleted" });
};

exports.search = async (req, res) => {
  const query = text(req.body.query, "Search", { max: 300 });
  const sources = await db().source.findMany({ where: { userId: req.user.userId, enabled: true }, orderBy: { createdAt: "asc" } });
  const docs = sources.map((s) => ({ id: s.id, title: s.title, kind: s.kind, text: sourceText(s) }));
  res.json(search(query, toPassages(docs), 3).map((h) => ({ id: h.id, title: h.title, text: h.text, match: Math.round(h.coverage * 100) })));
};

// Turns an uploaded PDF into text. The user checks it before saving.
exports.readPdf = async (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.subarray(0, 5).toString() !== "%PDF-")
    throw new HttpError(400, "Upload a PDF file.");
  let content;
  try {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(req.body));
    if (pdf.numPages > 20) throw new HttpError(400, "This PDF has more than 20 pages.");
    content = (await extractText(pdf)).text.join("\n").replaceAll("\u0000", "").trim();
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "This PDF could not be read. Paste the text instead.");
  }
  if (!content) throw new HttpError(400, "This PDF has no text, only images. Paste the text instead.");
  res.json({ text: content.slice(0, 50000) });
};

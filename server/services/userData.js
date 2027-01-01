const { db, doc } = require("../config/db");

// Loads everything the AI may use for one user. Sources that are off are left out.
const loadUserData = async (userId) => {
  const [applications, sources, sessions] = await Promise.all([
    db().application.findMany({ where: { userId, deletedAt: null }, orderBy: { createdAt: "asc" } }),
    db().source.findMany({ where: { userId, enabled: true }, orderBy: { createdAt: "asc" } }),
    db().interviewSession.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);
  // The AI services read `id`.
  const withId = (row) => ({ ...doc(row), id: row.id });
  return {
    applications: applications.map(withId),
    sources: sources.map(withId),
    sessions: sessions.map(withId),
  };
};

// Changes whenever a source is added, edited, switched or removed.
const signatureOf = (sources) =>
  sources.map((s) => `${s._id}@${new Date(s.updatedAt).getTime()}`).sort().join("|");

module.exports = { loadUserData, signatureOf };

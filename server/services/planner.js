const { daysBetween, formatDate } = require("./text");
const { nextInterview, FOLLOW_UP_DAYS } = require("./assistant");

const OPEN = ["Applied", "Interview"];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

const weakTopic = (app, sessions) => {
  const last = sessions.find((s) => s.applicationId === app.id);
  const gap = app.match?.requirements?.find((r) => r.result !== "strong");
  if (last && last.total < 16) return { topic: last.topic, source: `Practice, ${formatDate(last.createdAt)}` };
  if (gap) return { topic: gap.skill, source: "Resume match" };
  return { topic: last?.topic || "your main project", source: "Application" };
};

// Everything worth suggesting, each built from the user's own records.
const suggestions = ({ applications, sources, sessions }, now = new Date()) => {
  const list = [];
  const interview = nextInterview(applications, now);
  for (const app of applications.filter((a) => a.status === "Interview")) {
    const { topic, source } = weakTopic(app, sessions);
    const days = app.interviewDate ? daysBetween(now, app.interviewDate) : null;
    if (days !== null && days < 0) continue;
    list.push({
      key: `practise:${app.id}`, type: "practise", appId: app.id, topic, days,
      title: `Practise ${topic} for ${app.companyName}`,
      why: days === null ? "The interview has no date yet. This is your weakest topic for it."
        : days === 0 ? "The interview is today. This is your weakest topic for it."
          : `The interview is in ${plural(days, "day")} and this is your weakest topic for it.`,
      source, rank: app === interview ? 0 : 2,
    });
  }
  for (const app of applications.filter((a) => a.status === "Applied")) {
    const days = daysBetween(app.appliedDate, now);
    if (days >= FOLLOW_UP_DAYS)
      list.push({
        key: `followup:${app.id}`, type: "followup", appId: app.id, days,
        title: `Follow up with ${app.companyName}`,
        why: `You applied ${plural(days, "day")} ago and the status is still Applied.`,
        source: `Application, ${formatDate(app.appliedDate)}`, rank: 1,
      });
  }
  const seen = new Set();
  const resume = sources.find((s) => s.kind === "resume");
  for (const app of applications.filter((a) => OPEN.includes(a.status)))
    for (const s of app.match?.suggestions || []) {
      if (!resume || seen.has(s.skill)) continue;
      seen.add(s.skill);
      list.push({
        key: `resume:${app.id}:${s.skill}`, type: "resume", appId: app.id, skill: s.skill,
        title: `Add ${s.skill} to your resume`,
        why: `${app.companyName} asks for it and ${s.source} proves it, but your resume does not mention it.`,
        source: s.source, rank: 1.5,
      });
    }
  return list.sort((a, b) => a.rank - b.rank || (b.days || 0) - (a.days || 0));
};

// What the user gets after approving. Nothing is sent anywhere.
const draftFor = (item, app, userName) => {
  if (item.type === "followup")
    return `Subject: Following up on my ${app.role} application

Hello ${app.companyName} hiring team,

I applied for the ${app.role} role on ${formatDate(app.appliedDate)} and I am still very interested. Could you share any update on the next steps?

I am happy to send more details about my work if that helps.

Thank you,
${userName}`;
  if (item.type === "practise")
    return `1. Answer one question on ${item.topic} and score it.
2. Rewrite that answer with a number and a reason, then score it again.
3. Practise a question on your main project, out loud and under 2 minutes.`;
  return "";
};

module.exports = { suggestions, draftFor, weakTopic };

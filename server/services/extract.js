const { z } = require("zod");
const { findSkills } = require("./skills");
const { quoteFound } = require("./text");
const llm = require("./llm");

const ROLE = /\b(engineer|developer|scientist|analyst|designer|manager|intern|architect|consultant|lead|specialist|researcher|associate)\b/i;
const clean = (value) => (value || "").replace(/[\s,.;:|–-]+$/, "").trim().slice(0, 120);

// Reads labels ("Company: X") first, then a first line such as "AI Engineer at X".
const byRules = (post) => {
  const lines = post.split("\n").map((l) => l.trim()).filter(Boolean);
  const label = (names) =>
    lines.map((l) => l.match(new RegExp(`^(?:${names})\\s*[:-]\\s*(.+)$`, "i"))?.[1]).find(Boolean);
  let role = label("role|position|job title|title");
  let companyName = label("company|company name|employer|organi[sz]ation");

  for (const line of lines.slice(0, 5)) {
    if (role && companyName) break;
    if (line.length > 120) continue;
    const at = line.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
    const dash = line.match(/^(.+?)\s+[|–-]\s+(.+)$/);
    if (at && ROLE.test(at[1])) {
      role ??= at[1];
      companyName ??= at[2];
    } else if (dash && ROLE.test(dash[1]) !== ROLE.test(dash[2])) {
      role ??= ROLE.test(dash[1]) ? dash[1] : dash[2];
      companyName ??= ROLE.test(dash[1]) ? dash[2] : dash[1];
    } else if (ROLE.test(line) && line.split(" ").length <= 7) role ??= line;
  }
  role ||= post.match(/\b(?:hiring|looking for|seeking) an? ([A-Z][\w/.+-]*(?: [A-Z][\w/.+-]*){0,5})/)?.[1];
  companyName ||= post.match(/^We are ([A-Z][\w&]*(?: [A-Z][\w&]*){0,2})[,.]/m)?.[1];
  companyName ||= post.match(/\b(?:at|[Jj]oin)\s+([A-Z][\w&]*(?:\s+[A-Z][\w&]*){0,2})/)?.[1];
  return { companyName: clean(companyName), role: clean(role) };
};

const schema = z.object({
  companyName: z.string().nullable(),
  role: z.string().nullable(),
  skills: z.array(z.string()),
});

const extractJob = async (post, { useLlm = true } = {}) => {
  const rules = byRules(post);
  const skills = findSkills(post);
  const reply =
    useLlm &&
    (await llm.structured({
      schema,
      system: `Read a job post. Return the hiring company, the job title and the technical skills it asks for, each written as in the post. Use null when the post does not state a value. ${llm.DATA_RULE}`,
      user: llm.asData("job_post", post),
    }));
  if (!reply) return { ...rules, skills, mode: "rules" };

  // Keep only values that are really in the post.
  const real = (value) => (value && quoteFound(value, post) ? clean(value) : "");
  const known = new Set(skills.map((s) => s.toLowerCase()));
  const extra = reply.data.skills.filter(
    (s) => s.length < 40 && quoteFound(s, post) && !findSkills(s).length && !known.has(s.toLowerCase()),
  );
  return {
    companyName: real(reply.data.companyName) || rules.companyName,
    role: real(reply.data.role) || rules.role,
    skills: [...skills, ...new Set(extra)],
    mode: "claude",
  };
};

module.exports = { extractJob };

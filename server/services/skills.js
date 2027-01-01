const SKILLS = require("../data/skills");
const { sentences } = require("./text");

const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const whole = (names) =>
  new RegExp(`(?<![a-z0-9])(?:${names.map(escape).join("|")})(?![a-z0-9+#])`, "i");

const patterns = Object.fromEntries(
  Object.entries(SKILLS).map(([name, aliases]) => [name, whole(aliases)]),
);

const patternFor = (skill) => patterns[skill] || whole([skill]);

const findSkills = (value) => Object.keys(patterns).filter((name) => patterns[name].test(value));

const NEGATION = /\b(?:no|not|never|without|lack|lacking|haven'?t|don'?t|didn'?t|yet to|want to learn|plan to learn)\b/i;

// First sentence that shows the skill in use. "I have not used Docker" is not proof.
const proofIn = (skill, value) => {
  const pattern = patternFor(skill);
  return sentences(value.replace(/’/g, "'")).find((line) => {
    const hit = line.match(pattern);
    return hit && !NEGATION.test(line.slice(0, hit.index));
  });
};

module.exports = { findSkills, proofIn };

const { z } = require("zod");
const llm = require("./llm");

const QUESTIONS = {
  RAG: "How does your retrieval step choose passages, and how would you improve it?",
  "LLM evaluation": "How do you know that your model gives correct answers?",
  Docker: "How would you package and deploy your project so that others can run it?",
  LLMs: "Tell me about a feature you built with a language model. What went wrong first?",
  Embeddings: "Why would you use embeddings instead of keyword search, and when would you not?",
  "AI agents": "How do you stop an AI agent from taking a wrong action?",
  "Prompt engineering": "Describe a prompt you changed. How did you know the new one was better?",
  Python: "Tell me about a Python service you built and one decision you would change.",
  SQL: "Describe a slow query you had to fix. What did you look at first?",
  React: "How do you decide where state lives in a React app?",
  "Node.js": "How do you handle errors in a Node.js API?",
  MongoDB: "How did you model your data in MongoDB, and why?",
};

const questionFor = (skill) =>
  QUESTIONS[skill] || `Tell me about a time you used ${skill}. What did you choose and why?`;

// Weakest requirements first, because those need the most practice.
const questionsFor = (application) => {
  const rank = { partial: 0, none: 1, strong: 2 };
  const requirements = [...(application.match?.requirements || [])].sort((a, b) => rank[a.result] - rank[b.result]);
  if (!requirements.length)
    return [
      { topic: "Your project", question: "Tell me about the project you are most proud of.", why: "A common first question. Add a job post to get questions for this role." },
      { topic: "A hard problem", question: "Describe a technical problem you solved. What did you try first?", why: "Asked in most technical interviews." },
      { topic: "This role", question: `Why do you want to work as ${application.role} at ${application.companyName}?`, why: "Expect this in the first round." },
    ];
  return requirements.slice(0, 5).map((r) => ({
    topic: r.skill,
    question: questionFor(r.skill),
    why: {
      strong: `The job asks for ${r.skill} and your resume mentions it.`,
      partial: `The job asks for ${r.skill}. You have proof in ${r.source}, but not on your resume.`,
      none: `The job asks for ${r.skill} and your documents do not show it.`,
    }[r.result],
  }));
};

const TIPS = {
  "Clear answer": "Open with the result in one sentence, then explain how you got there.",
  Evidence: "Name what you measured and give the number.",
  Reasoning: "Say what you chose, what you rejected and why.",
  "Own work": "Use “I” and describe the part you built yourself.",
};

const byRules = (answer) => {
  const words = answer.trim().split(/\s+/).length;
  const number = /\d/.test(answer);
  const why = /\b(because|instead|trade-?offs?|so that|rather than|since)\b/i.test(answer);
  const own = /\b(I|my)\b/.test(answer);
  const rubric = [
    { name: "Clear answer", score: words > 220 ? 3 : words >= 35 ? 4 : 2, comment: words > 220 ? "Long. Lead with the result." : words >= 35 ? "A good length." : "Too short to show the full idea." },
    { name: "Evidence", score: number ? 4 : 2, comment: number ? "You gave a number." : "No number or measure yet." },
    { name: "Reasoning", score: why ? 4 : 2, comment: why ? "You gave a reason." : "No reason for your choice." },
    { name: "Own work", score: own ? 4 : 1, comment: own ? "Your role is clear." : "Your own role is unclear." },
  ];
  const low = [...rubric].sort((a, b) => a.score - b.score)[0];
  return { rubric, next: TIPS[low.name], mode: "rules" };
};

const mark = z.object({ score: z.number(), comment: z.string() });
const schema = z.object({ clear: mark, evidence: mark, reasoning: mark, own: mark, next: z.string() });

const judge = async (question, answer) => {
  const reply = await llm.structured({
    schema,
    effort: "medium",
    system: `You coach a candidate for a technical interview. Score the answer from 1 to 5 on four points:
clear: it answers the question directly. evidence: it gives a measure, number or concrete result. reasoning: it explains a choice and its trade-off. own: the candidate's own part is clear.
Give each a comment of at most 15 words. In next, give one specific improvement of at most 35 words. Never invent facts about the candidate. ${llm.DATA_RULE}`,
    user: `${llm.asData("question", question)}\n${llm.asData("answer", answer)}`,
  });
  const result = reply
    ? {
        rubric: [["Clear answer", reply.data.clear], ["Evidence", reply.data.evidence], ["Reasoning", reply.data.reasoning], ["Own work", reply.data.own]].map(([name, m]) => ({
          name, score: Math.min(5, Math.max(1, Math.round(m.score))), comment: m.comment })),
        next: reply.data.next,
        mode: "claude",
      }
    : byRules(answer);
  return { ...result, total: result.rubric.reduce((sum, r) => sum + r.score, 0) };
};

module.exports = { questionsFor, judge };

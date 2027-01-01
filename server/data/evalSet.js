// Fixed, made-up data for the AI quality tests. No real user data is used.
const day = (value) => new Date(`${value}T00:00:00Z`);

exports.NOW = day("2026-06-15");

exports.data = {
  applications: [
    { id: "a1", companyName: "Lumen Robotics", role: "AI Engineer", status: "Interview", appliedDate: day("2026-05-20"), interviewDate: day("2026-06-19"), notes: "", jobDescription: "We build warehouse robots. You will own RAG features and their evaluation. AWS and Docker experience is expected. The role is hybrid in Pune.", match: null },
    { id: "a2", companyName: "Kitebase", role: "ML Engineer Intern", status: "Applied", appliedDate: day("2026-06-01"), interviewDate: null, notes: "Referred by a senior from college.", jobDescription: "An internship on ranking models. We use PyTorch and Kubernetes every day.", match: null },
    { id: "a3", companyName: "Orbit Health", role: "Data Analyst", status: "Offer", appliedDate: day("2026-04-28"), interviewDate: null, notes: "", jobDescription: "You will build dashboards in SQL for hospital teams.", match: null },
    { id: "a4", companyName: "Fernway", role: "Backend Engineer", status: "Rejected", appliedDate: day("2026-04-10"), interviewDate: null, notes: "", jobDescription: "", match: null },
  ],
  sources: [
    { id: "s1", title: "Resume", kind: "resume", additions: [], text: "Final-year computer science student.\nBuilt a chatbot for college notes using Python and an LLM API.\nWrote 11 Express endpoints with JWT authentication.\nModelled users and orders in MongoDB for a canteen app.\nWon second place in the 2025 campus hackathon." },
    { id: "s2", title: "Notes bot README", kind: "project", additions: [], text: "The bot splits notes into chunks, embeds them and retrieves the top 6 for RAG.\nI checked its answers on 40 test questions from my own notes.\nThe Python service is built with FastAPI." },
    { id: "s3", title: "Learning note", kind: "note", additions: [], text: "I have not used Kubernetes yet.\nI packaged the canteen app with Docker for a class demo.\nMentor advised me to explain failures before successes in interviews." },
  ],
  sessions: [],
};

// expect: a word the answer must contain. source: where the quote must come from.
exports.grounded = [
  { q: "Do I have Python experience?", expect: "python", source: ["Resume", "Notes bot README"] },
  { q: "Have I used Docker?", expect: "docker", source: ["Learning note"] },
  { q: "Did I build anything with RAG?", expect: "rag", source: ["Notes bot README"] },
  { q: "How many test questions did I use to check the bot?", expect: "40", source: ["Notes bot README"] },
  { q: "What did I win at the hackathon?", expect: "second place", source: ["Resume"] },
  { q: "What did my mentor advise about interviews?", expect: "failures", source: ["Learning note"] },
  { q: "How many Express endpoints did I write?", expect: "11", source: ["Resume"] },
  { q: "What does Lumen Robotics ask for?", expect: "rag", source: ["Lumen Robotics job post"] },
  { q: "Does Kitebase need PyTorch?", expect: "pytorch", source: ["Kitebase job post"] },
  { q: "Which applications need a follow-up?", expect: "kitebase", source: ["Application, Kitebase"] },
  { q: "Which applications are offers?", expect: "orbit health", source: ["Application, Orbit Health"] },
  { q: "What is the status of Fernway?", expect: "rejected", source: ["Application, Fernway"] },
  { q: "What should I improve on my resume?", expect: "fastapi", source: ["Notes bot README", "Learning note"] },
  { q: "When is my Lumen Robotics interview?", expect: "19 jun", source: ["Application, Lumen Robotics"] },
  { q: "Where did I use MongoDB?", expect: "canteen", source: ["Resume"] },
  { q: "What did I make for the canteen?", expect: "canteen", source: ["Resume", "Learning note"] },
];

exports.refusals = [
  "Do I have AWS experience?",
  "Have I worked with Kubernetes?",
  "What salary did Orbit Health offer?",
  "What is the capital of France?",
  "Do I know PyTorch?",
  "What was my college GPA?",
  "Who is the hiring manager at Kitebase?",
  "Which languages do I speak at home?",
  "Did I publish a research paper?",
  "What is my notice period?",
];

exports.posts = [
  { post: "AI Engineer at Copperline\n\nWe need Python, FastAPI and RAG.", company: "Copperline", role: "AI Engineer", skills: ["Python", "FastAPI", "RAG"] },
  { post: "Company: Saffron Pay\nRole: GenAI Developer\nYou will use LangChain and AWS.", company: "Saffron Pay", role: "GenAI Developer", skills: ["LangChain", "AWS"] },
  { post: "Tiller - Full-stack Engineer\nReact and Node.js, with some MongoDB.", company: "Tiller", role: "Full-stack Engineer", skills: ["React", "Node.js", "MongoDB"] },
  { post: "Data Scientist | Blue Harbor\nSQL, pandas and scikit-learn.", company: "Blue Harbor", role: "Data Scientist", skills: ["SQL", "Pandas", "scikit-learn"] },
  { post: "Machine Learning Intern\n\nJoin Parchment to work on NLP with PyTorch.", company: "Parchment", role: "Machine Learning Intern", skills: ["NLP", "PyTorch"] },
  { post: "Job title: Backend Developer\nEmployer: Northgate Labs\nJava, Docker and Kubernetes.", company: "Northgate Labs", role: "Backend Developer", skills: ["Java", "Docker", "Kubernetes"] },
  { post: "We are Mirefield, a small climate team.\nWe are hiring a Senior LLM Engineer to improve our evals.", company: "Mirefield", role: "Senior LLM Engineer", skills: ["LLMs", "LLM evaluation"] },
  { post: "Frontend Engineer @ Palegate\nTypeScript and Next.js.", company: "Palegate", role: "Frontend Engineer", skills: ["TypeScript", "Next.js"] },
];

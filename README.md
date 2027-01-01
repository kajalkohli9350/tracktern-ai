# Tracktern AI

A React, Node.js and PostgreSQL app for job seekers. It tracks applications, scores them against your resume, and gives AI help that always shows its source.

## Features

- **Dashboard:** suggestions you approve or skip, your next interview and your pipeline
- **Applications:** paste a job post and the company, role and skills are filled in
- **Resume match:** a score, with a quote from your documents as proof for each skill
- **AI assistant:** answers with sources, a trace of every step, and "I don't know" when there is no proof
- **Mock interview:** questions from the job post, scored on four points
- **Knowledge:** the resume, projects and notes that AI may use
- **AI quality:** three versions of the answer rules, tested on the same fixed questions

## Run it

You need Node.js 20.19 or newer and PostgreSQL.

```bash
cd server
npm install
cp .env.example .env   # then fill in DATABASE_URL and JWT_SECRET\nnpm run db:deploy      # creates the tables
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173. In development the client calls http://localhost:5000. A production build calls https://tracktern-ai.onrender.com. Set `VITE_API_URL` to change either one.

## Claude (optional)

AI features work without a key, using built-in rules. To use Claude (`claude-opus-5-6`):

- On your machine: run `ant auth login` and set `AI_MODE=claude` in `server/.env`, or set `ANTHROPIC_API_KEY`. ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
- On a server such as Render: set `ANTHROPIC_API_KEY` in its environment settings.

With Claude on, the job posts, passages and answers needed for a request are sent to Anthropic. If a call fails, the app uses the built-in rules for that request.

## How an answer is made

1. **Plan:** decide if the question needs your records or your documents.
2. **Search:** look up records, or rank passages with BM25 keyword search.
3. **Write:** Claude or the built-in rules write the answer from those passages only.
4. **Check:** every quote must exist in its source. A point without one is dropped.

## Tests

```bash
cd server && npm test            # needs PostgreSQL; set TEST_DATABASE_URL
cd client && npm run lint && npm run build
```

Tests use their own temporary schemas and never read `DATABASE_URL` from `.env`. Claude calls go to a fake server, so they cost nothing.

## Tech stack

React, Vite, Node.js, Express, PostgreSQL, Prisma, JWT, Claude API\n\n## Move old data from MongoDB\n\nSet both `MONGO_URI` and `DATABASE_URL` in `server/.env`, then run `npm run db:deploy` and `npm run db:copy-mongo`. It only reads from MongoDB and is safe to run again.

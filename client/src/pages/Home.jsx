import { Link } from "react-router-dom";
import {
  FaArrowRight,
  FaBolt,
  FaBookOpen,
  FaBriefcase,
  FaChartLine,
  FaCheck,
  FaFileAlt,
  FaMicrophoneAlt,
  FaRobot,
} from "react-icons/fa";
import Navbar from "../components/Navbar";
import "./Home.css";

const FEATURES = [
  { icon: FaBriefcase, tone: "indigo", title: "Application tracker", text: "Keep every role, status, date and note in one place. Paste a job post and the company, role and skills are filled in." },
  { icon: FaFileAlt, tone: "pink", title: "Resume match", text: "See how well you fit a role, with a quote from your own documents as proof for each skill." },
  { icon: FaRobot, tone: "violet", title: "AI assistant", text: "Ask about your applications and documents. Answers show their source, and it says so when there is no proof." },
  { icon: FaMicrophoneAlt, tone: "orange", title: "Mock interviews", text: "Practise questions built from the job post. Each answer is scored on four points, with a next step." },
  { icon: FaBookOpen, tone: "teal", title: "Knowledge base", text: "Add your resume, project files and notes. You choose which of them the AI may use." },
  { icon: FaChartLine, tone: "sky", title: "Smart dashboard", text: "See your pipeline, your next interview and suggested follow-ups that you approve or skip." },
];

const STEPS = [
  { tone: "indigo", title: "Add your documents", text: "Upload your resume as a PDF or paste it, then add projects and notes." },
  { tone: "pink", title: "Save each application", text: "Paste the job post and get your match score right away." },
  { tone: "orange", title: "Improve and practise", text: "Use resume lines backed by proof, and rehearse likely questions." },
  { tone: "teal", title: "Follow through", text: "Update statuses and use ready drafts to follow up on time." },
];

const FAQ = [
  ["How is the match score calculated?", "Required skills count for 50 points, proof from your projects for 30, and wording shared with the job post for 20."],
  ["Will the AI invent experience for my resume?", "A resume line is suggested only when one of your projects or notes already proves the skill. You decide whether to use it."],
  ["Does it send emails for me?", "No. It writes a draft that you read, edit and send yourself."],
  ["What if I delete an application by mistake?", "You can undo the delete. Deleted applications are kept for one day."],
];

const ROWS = [
  ["Northwind Labs", "Frontend Intern", "applied", "Applied"],
  ["Bluepeak", "React Developer", "interview", "Interview"],
  ["Kitebase", "SDE Intern", "offer", "Offer"],
];

function SectionHead({ eyebrow, title, text }) {
  return (
    <header className="lp-head">
      <span className="lp-eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </header>
  );
}

function Home() {
  return (
    <div className="lp">
      <Navbar />

      <main>
        <section className="lp-hero">
          <div className="lp-wrap lp-split">
            <div>
              <span className="lp-pill"><FaBolt aria-hidden="true" /> Built for internship and placement season</span>
              <h1>
                Track every application. <span className="lp-gradient">Walk into interviews prepared.</span>
              </h1>
              <p className="lp-lead">
                Tracktern AI brings your applications, resume and interview practice together, and shows the proof behind its advice.
              </p>
              <div className="lp-actions">
                <Link to="/register" className="lp-btn lp-btn-main">Get started free <FaArrowRight aria-hidden="true" /></Link>
                <a href="#features" className="lp-btn lp-btn-soft">Explore features</a>
              </div>
              <ul className="lp-checks">
                {["Works without an AI key", "Every answer shows its source", "Nothing is sent for you"].map((item) => (
                  <li key={item}><FaCheck aria-hidden="true" /> {item}</li>
                ))}
              </ul>
            </div>

            <figure className="lp-mock">
              <figcaption><strong>Your dashboard</strong><span>Example data</span></figcaption>
              <div className="lp-stats">
                <div className="tone-indigo"><b>24</b>Applications</div>
                <div className="tone-orange"><b>5</b>Interviews</div>
                <div className="tone-teal"><b>2</b>Offers</div>
              </div>
              <div className="lp-rows">
                {ROWS.map(([company, role, status, label]) => (
                  <div key={company}>
                    <p><strong>{company}</strong><small>{role}</small></p>
                    <span className={`lp-status is-${status}`}>{label}</span>
                  </div>
                ))}
              </div>
              <div className="lp-score">
                <p><span>Resume match</span><strong>82 / 100</strong></p>
                <div><i /></div>
              </div>
            </figure>
          </div>
        </section>

        <section id="features" className="lp-section">
          <div className="lp-wrap">
            <SectionHead eyebrow="Features" title="Everything your job search needs" text="Six tools that share the same data, so you enter things once." />
            <div className="lp-grid lp-three">
              {FEATURES.map(({ icon: Icon, tone, title, text }) => (
                <article key={title} className={`lp-card tone-${tone}`}>
                  <span className="lp-icon"><Icon aria-hidden="true" /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-tinted">
          <div className="lp-wrap">
            <SectionHead eyebrow="How it works" title="From first application to offer" />
            <ol className="lp-grid lp-four">
              {STEPS.map(({ tone, title, text }, i) => (
                <li key={title} className={`lp-card lp-step tone-${tone}`}>
                  <span className="lp-number">{i + 1}</span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap lp-split">
            <div>
              <span className="lp-eyebrow">Proof, not guesswork</span>
              <h2 className="lp-title">Advice you can check</h2>
              <p className="lp-lead">
                Every point in an answer quotes one of your documents or records. A point without a real quote is removed.
              </p>
            </div>
            <div className="lp-chat">
              <p className="lp-question">Do I have experience with React?</p>
              <div className="lp-answer">
                <p>Yes. You built a project with it.</p>
                <blockquote>“Built a placement tracker using React and Express.”</blockquote>
                <span>Source: Resume · Example</span>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-section lp-tinted">
          <div className="lp-wrap lp-narrow">
            <SectionHead eyebrow="FAQ" title="Common questions" />
            {FAQ.map(([question, answer]) => (
              <details key={question} className="lp-faq">
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap lp-cta">
            <h2>Start your next application with a plan</h2>
            <p>Create an account and add your first role today.</p>
            <Link to="/register" className="lp-btn lp-btn-light">Create free account <FaArrowRight aria-hidden="true" /></Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <strong>Tracktern AI</strong>
          <span>Track applications. Prepare with proof.</span>
          <nav aria-label="Footer">
            <a href="#features">Features</a>
            <Link to="/login">Login</Link>
            <Link to="/register">Register</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default Home;

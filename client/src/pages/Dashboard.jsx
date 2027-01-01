import { useState } from "react";
import { Link } from "react-router-dom";
import PageHead from "../components/PageHead";
import { Bar, ErrorNote, Pending, StatusChip } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { day, plural } from "../lib/format";
import { getUser } from "../lib/session";
import useLoad from "../lib/useLoad";

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
};

function Suggestion({ item, busy, onDecide }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(item.draft).then(() => setCopied(true), () => setCopied(false));
  return (
    <article className="card stack">
      <div className="row">
        <div className="grow">
          <h3>{item.title}</h3>
          <p className="small">{item.why}</p>
          <span className="source">Source: {item.source}</span>
        </div>
        {item.state === "open" ? (
          <>
            <button type="button" className="btn" disabled={busy} onClick={() => onDecide(item.key, "approved")}>Approve</button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => onDecide(item.key, "skipped")}>Skip</button>
          </>
        ) : (
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => onDecide(item.key, "open")}>Undo</button>
        )}
      </div>
      {item.draft && (
        <>
          <pre className="draft">{item.draft}</pre>
          <button type="button" className="btn-ghost" style={{ alignSelf: "flex-start" }} onClick={copy}>{copied ? "Copied" : "Copy text"}</button>
        </>
      )}
    </article>
  );
}

function Dashboard() {
  const { data, error, reload } = useLoad("/ai/dashboard");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [skipped, setSkipped] = useState(null);
  const name = getUser()?.name?.split(" ")[0];

  const decide = async (key, state) => {
    setBusy(true);
    setProblem("");
    try {
      await api.post("/ai/decide", { key, state });
      setSkipped(state === "skipped" ? key : null);
      reload();
    } catch (err) {
      setProblem(messageOf(err));
    }
    setBusy(false);
  };

  const head = (
    <PageHead title={name ? `${greeting()}, ${name}` : greeting()} lead="Suggestions come from your applications, resume and notes.">
      <Link className="btn" to="/applications">Add application</Link>
    </PageHead>
  );
  if (!data) return <>{head}<Pending error={error} onRetry={reload} /></>;

  const { interview, suggestions, approved, counts } = data;
  const most = Math.max(1, ...counts.map((c) => c.count));

  return (
    <>
      {head}
      <ErrorNote>{problem || error}</ErrorNote>
      <div className="cols">
        <section className="panel-brand w2">
          <div className="between">
            <h2>Suggested for today</h2>
            <span>{suggestions.length ? `${suggestions.length} waiting for you` : "All reviewed"}</span>
          </div>
          {!data.hasResume && (
            <article className="card row">
              <div className="grow">
                <h3>Add your resume</h3>
                <p className="small">AI needs it to score jobs and find proof of your skills.</p>
              </div>
              <Link className="btn" to="/knowledge">Add resume</Link>
            </article>
          )}
          {data.total === 0 && (
            <article className="card row">
              <div className="grow">
                <h3>Add your first application</h3>
                <p className="small">Paste a job post and the details are filled in for you.</p>
              </div>
              <Link className="btn" to="/applications">Add job</Link>
            </article>
          )}
          {suggestions.map((item) => <Suggestion key={item.key} item={item} busy={busy} onDecide={decide} />)}
          {suggestions.length === 0 && data.total > 0 && data.hasResume && (
            <p>Nothing needs you right now. New suggestions appear as your applications change.</p>
          )}
          <div className="row push">
            <p className="grow">Nothing is sent to an employer. You copy and send drafts yourself.</p>
            {skipped && <button type="button" className="btn-ghost" disabled={busy} onClick={() => decide(skipped, "open")}>Undo skip</button>}
          </div>
        </section>

        <section className="panel-ink w1">
          <h2>Next interview</h2>
          {interview ? (
            <>
              <div>
                <div className="figure">{day(interview.date, { weekday: "short", day: "numeric", month: "short" }).replace(",", "")}</div>
                <p>{interview.companyName}, {interview.role}</p>
              </div>
              <div className="between"><span>Resume match</span><strong>{interview.score === null ? "Not scored" : `${interview.score} of 100`}</strong></div>
              {interview.required > 0 && <div className="between"><span>Skills on resume</span><strong>{interview.proven} of {interview.required}</strong></div>}
              {interview.weakest && <div className="between"><span>Weakest topic</span><strong>{interview.weakest}</strong></div>}
              <div className="row push">
                <Link className="btn" style={{ flex: 1 }} to={`/interviews?app=${interview.id}`}>Practise</Link>
                <Link className="btn-ghost" style={{ flex: 1 }} to={`/applications/${interview.id}`}>See match</Link>
              </div>
            </>
          ) : (
            <p>No interview planned. When you get one, set the status to Interview and add the date.</p>
          )}
        </section>
      </div>

      {approved.length > 0 && (
        <section className="stack">
          <h2>Approved by you</h2>
          <div className="panel-soft">
            {approved.map((item) => <Suggestion key={item.key} item={item} busy={busy} onDecide={decide} />)}
          </div>
        </section>
      )}

      <div className="cols">
        <section className="panel w1">
          <h2>Pipeline</h2>
          {counts.map((c) => (
            <div key={c.status}>
              <div className="between"><span>{c.status}</span><strong>{c.count}</strong></div>
              <Bar value={c.count} max={most} label={`${c.status}: ${c.count} of ${data.total}`} />
            </div>
          ))}
        </section>
        <section className="panel w2">
          <div className="between">
            <h2>Recent applications</h2>
            <Link to="/applications">View all {data.total}</Link>
          </div>
          {data.recent.length ? (
            <div className="table-box">
              <table>
                <thead><tr><th scope="col">Company</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Match</th><th scope="col">Applied</th></tr></thead>
                <tbody>
                  {data.recent.map((a) => (
                    <tr key={a._id}>
                      <th scope="row"><Link to={`/applications/${a._id}`}>{a.companyName}</Link></th>
                      <td>{a.role}</td>
                      <td><StatusChip status={a.status} /></td>
                      <td>{a.score ?? "–"}</td>
                      <td>{day(a.appliedDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>You have {plural(0, "application")} so far.</p>
          )}
        </section>
      </div>
    </>
  );
}

export default Dashboard;

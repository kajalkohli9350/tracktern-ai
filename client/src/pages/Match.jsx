import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import PageHead from "../components/PageHead";
import { Bar, ErrorNote, Pending, ResultChip } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { day, plural } from "../lib/format";
import useLoad from "../lib/useLoad";

function Match() {
  const { id } = useParams();
  const { data: app, error, reload, setData } = useLoad(`/applications/${id}`);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [post, setPost] = useState(null);

  if (!app) return <><PageHead title="Resume match" lead="" /><Pending error={error} onRetry={reload} /></>;

  const attempt = async (work) => {
    setBusy(true);
    setProblem("");
    try {
      setData((await work()).data);
      setPost(null);
    } catch (err) {
      setProblem(messageOf(err));
    }
    setBusy(false);
  };
  const run = () => attempt(() => api.post(`/applications/${id}/match`));
  const line = (skill, undo) => attempt(() => api.post(`/applications/${id}/suggestion`, { skill, undo }));
  const savePost = (e) => {
    e.preventDefault();
    attempt(() => api.put(`/applications/${id}`, { jobDescription: post }));
  };

  const match = app.match;
  const strong = match?.requirements.filter((r) => r.result === "strong").length;
  const missing = match?.requirements.filter((r) => r.result === "none") || [];

  return (
    <>
      <PageHead title={`${app.companyName}, ${app.role}`} lead={`${app.status}. Applied ${day(app.appliedDate)}.${app.interviewDate ? ` Interview ${day(app.interviewDate)}.` : ""}`}>
        <div className="row">
          <Link className="btn" to={`/interviews?app=${id}`}>Practise</Link>
          <Link className="btn-ghost" to="/applications">All applications</Link>
        </div>
      </PageHead>
      <ErrorNote>{problem}</ErrorNote>
      {app.stale && match && (
        <div className="panel-tint row"><p className="grow">Your documents changed after this match.</p><button type="button" className="btn" disabled={busy} onClick={run}>{busy ? "Working…" : "Run match again"}</button></div>
      )}
      {match && !match.hasResume && <div className="panel-tint row"><p className="grow">You have no resume in use, so the score is low. Add one and run the match again.</p><Link className="btn" to="/knowledge">Add resume</Link></div>}

      {match?.requirements.length > 0 && (
        <div className="cols">
          <section className="panel-brand w1">
            <h2>Resume match</h2>
            <div className="row" style={{ alignItems: "baseline" }}><span className="figure" style={{ fontSize: 96 }}>{match.score}</span><span>of 100</span></div>
            <p role="status">{strong} of {plural(match.requirements.length, "skill")} found on your resume.</p>
            {match.parts.map((p) => (
              <div key={p.name}><div className="between"><span>{p.name}</span><strong>{p.value} / {p.max}</strong></div><Bar onDark value={p.value} max={p.max} label={`${p.name}: ${p.value} of ${p.max} points`} /></div>
            ))}
          </section>
          <section className="panel w2">
            <h2>Requirements and proof</h2>
            <div className="table-box">
              <table>
                <thead><tr><th scope="col" style={{ width: "22%" }}>Job asks for</th><th scope="col" style={{ width: "15%" }}>Result</th><th scope="col">What we found</th><th scope="col" style={{ width: "20%" }}>Source</th></tr></thead>
                <tbody>
                  {match.requirements.map((r) => (
                    <tr key={r.skill}><th scope="row">{r.skill}</th><td><ResultChip result={r.result} /></td><td>{r.quote ? `“${r.quote}”` : "Nothing found in your documents."}</td><td>{r.source || "–"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
      {match && !match.requirements.length && <p>No known skills were found in this job post, so there is no score. Check that the full post was pasted.</p>}

      {match && (match.suggestions.length > 0 || match.accepted.length > 0 || missing.length > 0) && (
        <section className="stack">
          <h2>Resume suggestions</h2>
          <div className="cols">
            {match.suggestions.map((s) => (
              <article key={s.skill} className="panel grow">
                <h3>Show {s.skill}</h3>
                <p className="card" style={{ background: "var(--tint)" }}>{s.line}</p>
                <p className="small">Proof in {s.source}: “{s.proof}”</p>
                <button type="button" className="btn push" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => line(s.skill, false)}>Use this line</button>
              </article>
            ))}
            {match.accepted.map((skill) => (
              <article key={skill} className="panel grow">
                <h3>{skill} added</h3>
                <p>This line is now in your resume copy here. Add it to your own resume file too.</p>
                <button type="button" className="btn-ghost push" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => line(skill, true)}>Undo</button>
              </article>
            ))}
            {missing.length > 0 && (
              <article className="panel grow">
                <h3>No suggestion for {missing.map((r) => r.skill).join(", ")}</h3>
                <p>We found no proof, so AI will not write {missing.length === 1 ? "it" : "them"} into your resume.</p>
                <p className="small">If you have used {missing.length === 1 ? "it" : "them"}, add a project or note and run the match again.</p>
                <Link className="btn-ghost push" style={{ alignSelf: "flex-start" }} to="/knowledge">Add a note</Link>
              </article>
            )}
          </div>
        </section>
      )}

      <section className="panel">
        <h2><label htmlFor="jd">Job post</label></h2>
        <form className="stack" onSubmit={savePost}>
          <textarea id="jd" rows={8} maxLength={20000} value={post ?? app.jobDescription ?? ""} onChange={(e) => setPost(e.target.value)} placeholder="Paste the job post to get a score." />
          <div className="row">
            <button className="btn" disabled={busy || post === null || post === app.jobDescription}>{busy ? "Working…" : "Save and score"}</button>
            {app.jobDescription && !match && <button type="button" className="btn-ghost" disabled={busy} onClick={run}>Run match</button>}
          </div>
        </form>
      </section>
      {app.notes && <section className="panel"><h2>Notes</h2><p style={{ whiteSpace: "pre-wrap" }}>{app.notes}</p></section>}
    </>
  );
}

export default Match;

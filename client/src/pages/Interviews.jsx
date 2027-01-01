import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageHead from "../components/PageHead";
import { Bar, ErrorNote, Pending } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { plural } from "../lib/format";
import useLoad from "../lib/useLoad";

function Practice({ appId, item, onScored }) {
  const [answer, setAnswer] = useState(item.last?.answer || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const result = item.last;
  const words = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  const score = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(`/ai/interview/${appId}`, { question: item.question, answer });
      onScored(item.question, { ...data, answer });
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  return (
    <div className="cols">
      <form className="stack w2" style={{ flexGrow: 1.5 }} onSubmit={score}>
        <div className="panel-ink"><h2 style={{ fontSize: 27 }}>{item.question}</h2><p>{item.why}</p></div>
        <label className="field"><span>Your answer</span><textarea rows={9} maxLength={6000} value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>
        <ErrorNote>{error}</ErrorNote>
        <div className="row"><button className="btn" disabled={!words || busy}>{busy ? "Scoring…" : "Score my answer"}</button><span className="small">{plural(words, "word")}</span></div>
      </form>
      <section className="panel-tint w1" aria-live="polite">
        <h2>Feedback</h2>
        {result ? (
          <>
            <div className="row" style={{ alignItems: "baseline" }}><span className="figure" style={{ fontSize: 68 }}>{result.total}</span><span>of 20</span></div>
            {result.rubric.map((r) => (
              <div key={r.name}><div className="between"><strong>{r.name}</strong><span>{r.score} of 5</span></div><Bar value={r.score} max={5} label={`${r.name}: ${r.score} of 5`} /><span className="small">{r.comment}</span></div>
            ))}
            <div className="card"><strong>Try this next</strong><p>{result.next}</p></div>
            <p className="small">{result.mode === "claude" ? "Scored by Claude." : "Scored by built-in rules. They check length, numbers, reasons and your own role, not whether the answer is correct."}</p>
          </>
        ) : <p>Answer the question to see your score on four points.</p>}
      </section>
    </div>
  );
}

function Interviews() {
  const [params, setParams] = useSearchParams();
  const apps = useLoad("/applications");
  const open = (apps.data || []).filter((a) => a.status !== "Rejected");
  const wanted = params.get("app");
  const app = open.find((a) => a._id === wanted) || open.find((a) => a.status === "Interview") || open[0];
  const { data, error, reload, setData } = useLoad(app ? `/ai/interview/${app._id}` : null);
  const [picked, setPicked] = useState("");

  const item = data?.questions.find((q) => q.question === picked) || data?.questions[0];
  const scored = (question, last) => setData((d) => ({ questions: d.questions.map((q) => (q.question === question ? { ...q, last } : q)) }));

  return (
    <>
      <PageHead title="Mock interview" lead="Questions come from the job post and the gaps in your resume.">
        {app && <label className="field" style={{ flex: "0 1 320px" }}><span>Practise for</span><select value={app._id} onChange={(e) => { setPicked(""); setParams({ app: e.target.value }); }}>{open.map((a) => <option key={a._id} value={a._id}>{a.companyName}, {a.role}</option>)}</select></label>}
      </PageHead>
      {!apps.data ? <Pending error={apps.error} onRetry={apps.reload} />
        : !app ? <div className="panel-tint row"><p className="grow">Add an application first, so the questions fit the job.</p><Link className="btn" to="/applications">Add application</Link></div>
          : !item ? <Pending error={error} onRetry={reload} />
            : (
              <>
                <div className="row" role="group" aria-label="Questions">{data.questions.map((q) => <button key={q.question} type="button" className="btn-ghost" aria-pressed={q === item} onClick={() => setPicked(q.question)}>{q.topic}</button>)}</div>
                <Practice key={app._id + item.question} appId={app._id} item={item} onScored={scored} />
              </>
            )}
    </>
  );
}

export default Interviews;

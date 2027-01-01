import { useEffect, useRef, useState } from "react";
import PageHead from "../components/PageHead";
import { ErrorNote, Pending } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { time } from "../lib/format";
import useLoad from "../lib/useLoad";

const TIPS = ["Am I ready for my next interview?", "Which applications need a follow-up?", "What should I improve on my resume?"];

function Trace({ run, point }) {
  const { answer } = run;
  const cited = answer.points[point];
  // Running start time of each step, so the bars line up as a timeline.
  const starts = answer.steps.map((_, i) => answer.steps.slice(0, i).reduce((sum, s) => sum + s.ms, 0));
  return (
    <aside className="panel-soft w1" aria-label="How this answer was made">
      <div><h2>How this answer was made</h2><p className="small">{run.question}</p></div>
      <div className="row" style={{ gap: 28 }}>
        <div><div className="figure" style={{ fontSize: 32 }}>{time(answer.totalMs)}</div><span className="small">total time</span></div>
        <div><div className="figure" style={{ fontSize: 32 }}>{answer.tokens.toLocaleString("en")}</div><span className="small">tokens used</span></div>
      </div>
      <ol className="steps">
        {answer.steps.map((s, i) => (
          <li key={s.name}>
            <div className="between"><strong>{s.name}</strong><span className="small">{time(s.ms)}</span></div>
            <p className="small">{s.detail}</p>
            <div className="bar-track" title={`${s.name}: ${s.ms} ms`}><div className="bar-fill" style={{ borderRadius: 4, marginLeft: `${(starts[i] / answer.totalMs) * 100}%`, width: `${(s.ms / answer.totalMs) * 100}%` }} /></div>
          </li>
        ))}
      </ol>
      {cited?.source && <div className="card"><strong>{cited.source}</strong><p>“{cited.quote}”</p><span className="small">Passage used in the answer</span></div>}
      <p className="small">{answer.mode === "claude" ? "Written by Claude" : "Written by built-in rules"}, answer rules version {answer.version}.</p>
    </aside>
  );
}

function Assistant() {
  const { data: runs, error, reload, setData } = useLoad("/ai/history");
  const [text, setText] = useState("");
  const [pending, setPending] = useState("");
  const [problem, setProblem] = useState("");
  const [picked, setPicked] = useState(null);
  const end = useRef(null);
  const count = runs?.length;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [count, pending]);

  const ask = async (question) => {
    if (!question.trim() || pending) return;
    setPending(question);
    setProblem("");
    setText("");
    try {
      const { data } = await api.post("/ai/ask", { question });
      setData((list) => [...(list || []), data]);
      setPicked({ id: data.id, point: 0 });
    } catch (err) {
      setProblem(messageOf(err));
      setText(question);
    }
    setPending("");
  };

  const decide = async (run) => {
    setProblem("");
    const { action } = run.answer;
    const state = action.item ? "open" : "approved";
    try {
      const { data } = await api.post("/ai/decide", { key: action.key, state });
      const item = state === "approved" ? { state, draft: data.draft } : null;
      setData((list) => list.map((r) => (r.answer.action?.key === action.key ? { ...r, answer: { ...r.answer, action: { ...r.answer.action, item } } } : r)));
    } catch (err) {
      setProblem(messageOf(err));
    }
  };

  const clear = async () => {
    try {
      await api.delete("/ai/history");
      setData([]);
      setPicked(null);
    } catch (err) {
      setProblem(messageOf(err));
    }
  };

  const current = runs?.find((r) => r.id === picked?.id) || runs?.at(-1);
  const point = picked && current?.id === picked.id ? picked.point : 0;

  return (
    <>
      <PageHead title="AI assistant" lead="Answers come only from your resume, projects, notes and applications.">
        {runs?.length > 0 && <button type="button" className="btn-ghost" onClick={clear}>Clear chat</button>}
      </PageHead>
      {!runs ? <Pending error={error} onRetry={reload} /> : (
        <div className="cols">
          <section className="chat" aria-label="Conversation">
            <div className="stack" role="log">
              {!runs.length && !pending && <p>Ask a question, or start with one of these.</p>}
              {runs.map((run) => (
                <div key={run.id} className="stack">
                  <p className="chat-q">{run.question}</p>
                  <div className="chat-a">
                    {run.answer.intro && <p>{run.answer.intro}</p>}
                    {run.answer.points.map((p, i) => (
                      <div key={i}>
                        <p>{p.text}</p>
                        {p.source && <button type="button" className="cite" aria-pressed={current?.id === run.id && point === i} onClick={() => setPicked({ id: run.id, point: i })}>{p.source}</button>}
                      </div>
                    ))}
                    {run.answer.action && (
                      <div className="card stack" style={{ background: "var(--tint)" }}>
                        <div className="row">
                          <div className="grow"><strong>{run.answer.action.title}</strong><p className="small">{run.answer.action.item ? "Approved by you. Also saved on your dashboard." : run.answer.action.note}</p></div>
                          <button type="button" className={run.answer.action.item ? "btn-ghost" : "btn"} onClick={() => decide(run)}>{run.answer.action.item ? "Undo" : "Approve"}</button>
                        </div>
                        {run.answer.action.item?.draft && <pre className="draft" style={{ background: "#fff" }}>{run.answer.action.item.draft}</pre>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {pending && <><p className="chat-q">{pending}</p><p role="status">Looking through your documents…</p></>}
              <div ref={end} />
            </div>
            <form className="stack push" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
              <ErrorNote>{problem}</ErrorNote>
              <div className="row">{TIPS.map((tip) => <button key={tip} type="button" className="btn-ghost" disabled={Boolean(pending)} onClick={() => ask(tip)}>{tip}</button>)}</div>
              <label className="field-label" htmlFor="ask">Ask about your job search</label>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input id="ask" autoComplete="off" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
                <button className="btn" disabled={!text.trim() || Boolean(pending)}>Ask</button>
              </div>
            </form>
          </section>
          {current && <Trace run={current} point={point} />}
        </div>
      )}
    </>
  );
}

export default Assistant;

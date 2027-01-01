import { useState } from "react";
import PageHead from "../components/PageHead";
import { Bar, ErrorNote, Pending } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { plural, time } from "../lib/format";
import useLoad from "../lib/useLoad";

function Quality() {
  const { data, error, reload, setData } = useLoad("/ai/quality");
  const status = useLoad("/ai/status");
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");

  const title = "AI quality";
  const lead = "Each version of the answer rules is tested on the same questions, using made-up data.";
  if (!data) return <><PageHead title={title} lead={lead} /><Pending error={error} onRetry={reload} /></>;

  const version = data.versions.find((v) => v.id === picked) || data.versions.find((v) => v.current);
  const { result } = version;
  const passed = result?.metrics.filter((m) => m.ok).length;
  const worst = result && [...result.metrics].filter((m) => !m.ok).sort((a, b) => b.target - b.percent - (a.target - a.percent))[0];
  const { timing } = data;
  const slowest = Math.max(1, ...timing.steps.map((s) => s.ms));

  const run = async (mode) => {
    setBusy(mode);
    setProblem("");
    try {
      const { data: fresh } = await api.post("/ai/quality", { version: version.id, mode });
      setData((d) => ({ ...d, versions: d.versions.map((v) => (v.id === version.id ? { ...v, result: fresh } : v)) }));
    } catch (err) {
      setProblem(messageOf(err));
    }
    setBusy("");
  };

  return (
    <>
      <PageHead title={title} lead={lead}>
        <div className="row" role="group" aria-label="Version">{data.versions.map((v) => <button key={v.id} type="button" className="btn-ghost" aria-pressed={v === version} onClick={() => setPicked(v.id)}>Version {v.id}</button>)}</div>
      </PageHead>
      <div className="row">
        <p className="grow"><strong>Version {version.id}{version.current ? ", in use" : ""}.</strong> {version.summary}</p>
        <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => run("rules")}>{busy === "rules" ? "Running…" : "Run tests"}</button>
        {status.data?.claude && <button type="button" className="btn-ghost" disabled={Boolean(busy)} onClick={() => run("claude")}>{busy === "claude" ? "Running…" : "Run with Claude (uses credits)"}</button>}
      </div>
      <ErrorNote>{problem}</ErrorNote>

      {result ? (
        <div className="cols">
          <section className="panel-ink w1" aria-live="polite">
            <h2>Release check</h2>
            <div className="figure" style={{ fontSize: 84 }}>{passed}/{result.metrics.length}</div>
            <p>{worst ? "Not ready to go live." : "Ready to go live."}</p>
            <p className="push">{worst ? `Largest gap: ${worst.target - worst.percent} points below target on “${worst.name.replace(/[“”]/g, "")}”.` : "Every target is met."}</p>
            <p>{result.mode === "claude" ? "Tested with Claude" : "Tested with built-in rules"}, {new Date(result.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.</p>
          </section>
          <section className="panel w2">
            <h2>Test results against target</h2>
            {result.metrics.map((m) => (
              <div key={m.key}>
                <div className="between"><strong>{m.name}</strong><span>{m.percent}%, {m.ok ? "meets" : "below"} {m.target}%</span></div>
                <div style={{ position: "relative", margin: "6px 0" }}><Bar value={m.percent} label={`${m.name}: ${m.percent}%, target ${m.target}%`} /><div className="bar-target" style={{ left: `${m.target}%` }} /></div>
                <p className="small">{m.about} {m.passed} of {m.total} passed.</p>
              </div>
            ))}
            <p className="small">The black line marks the target.</p>
          </section>
        </div>
      ) : <div className="panel-tint"><p>Version {version.id} has not been tested yet. Run the tests to see its results.</p></div>}

      <div className="cols">
        <section className="panel w1">
          <h2>Where the time goes</h2>
          {timing.answers ? (
            <>
              <p>A typical answer takes <strong>{time(timing.total)}</strong>, based on your last {plural(timing.answers, "question")}.</p>
              {timing.steps.map((s) => <div key={s.name}><div className="between"><span>{s.name}</span><strong>{time(s.ms)}</strong></div><Bar value={s.ms} max={slowest} label={`${s.name}: ${s.ms} ms`} /></div>)}
            </>
          ) : <p>Ask the assistant a question to see timings here.</p>}
        </section>
        {result && (
          <section className="panel w2">
            <h2>Failed tests in version {version.id}</h2>
            {result.failures.length ? (
              <div className="table-box"><table><thead><tr><th scope="col">Test</th><th scope="col">Check</th><th scope="col">Expected</th><th scope="col">What happened</th></tr></thead><tbody>{result.failures.map((f) => <tr key={f.question}><th scope="row">{f.question}</th><td>{f.check}</td><td>{f.expected}</td><td>{f.got}</td></tr>)}</tbody></table></div>
            ) : <p>No failed tests. The set is small, so add harder questions in <code>server/data/evalSet.js</code> as you find them.</p>}
          </section>
        )}
      </div>
    </>
  );
}

export default Quality;

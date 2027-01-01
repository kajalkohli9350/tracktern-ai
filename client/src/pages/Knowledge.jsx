import { useState } from "react";
import PageHead from "../components/PageHead";
import { ErrorNote, Pending } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { plural } from "../lib/format";
import useLoad from "../lib/useLoad";

const KINDS = { resume: "Resume", project: "Project", note: "Note" };

function SearchTest() {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState(null);
  const [error, setError] = useState("");
  const search = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setHits((await api.post("/sources/search", { query })).data);
    } catch (err) {
      setError(messageOf(err));
    }
  };
  return (
    <section className="panel-brand">
      <h2 style={{ fontSize: 26 }}><label htmlFor="find">Test what AI can find</label></h2>
      <form className="row" style={{ flexWrap: "nowrap" }} onSubmit={search}>
        <input id="find" type="search" maxLength={300} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Try a skill, such as Docker" />
        <button className="btn-ghost" disabled={!query.trim()}>Search</button>
      </form>
      <ErrorNote>{error}</ErrorNote>
      <p role="status">{!hits ? "See which passages AI would read for a question." : hits.length ? "Best matches, strongest first" : "Nothing found. AI would say that it does not know."}</p>
      {hits?.length > 0 && <div className="cols" style={{ gap: 16 }}>{hits.map((h) => <article key={h.id} className="card grow"><div className="between"><strong>{h.title}</strong><span className="source">{h.match}% match</span></div><p style={{ overflowWrap: "anywhere" }}>{h.text}</p></article>)}</div>}
    </section>
  );
}

function AddSource({ hasResume, onSaved }) {
  const blank = { kind: hasResume ? "project" : "resume", title: "", text: "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const readFile = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("This file is larger than 5 MB.");
      const text = /\.pdf$/i.test(file.name)
        ? (await api.post("/sources/read-pdf", file, { headers: { "Content-Type": "application/pdf" } })).data.text
        : await file.text();
      if (text.length > 50000) throw new Error("This file is too long. The limit is 50,000 characters.");
      setForm((f) => ({ ...f, text, title: f.title || file.name.replace(/\.[^.]+$/, "").slice(0, 120) }));
      setMessage("File read. Check the text, then save.");
    } catch (err) {
      setError(err.isAxiosError ? messageOf(err) : err.message);
    }
    input.value = "";
    setBusy(false);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/sources", { ...form, title: form.title.trim() || KINDS[form.kind] });
      setForm({ kind: "project", title: "", text: "" });
      setMessage("Saved. AI can use it now.");
      onSaved();
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy(false);
  };

  return (
    <section className="panel w1">
      <h2>Add a source</h2>
      <form className="stack" onSubmit={save}>
        <label className="field"><span>Type</span><select name="kind" value={form.kind} onChange={change}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span>File (PDF, TXT or MD), optional</span><input type="file" accept=".pdf,.txt,.md" disabled={busy} onChange={readFile} /></label>
        <label className="field"><span>Title</span><input name="title" maxLength={120} value={form.title} onChange={change} placeholder={KINDS[form.kind]} /></label>
        <label className="field"><span>Text</span><textarea name="text" rows={7} required maxLength={50000} value={form.text} onChange={change} placeholder="Paste text here, or choose a file." /></label>
        <ErrorNote>{error}</ErrorNote>
        <button className="btn" style={{ alignSelf: "flex-start" }} disabled={busy}>{busy ? "Working…" : "Save source"}</button>
        <p role="status" className="small">{message}</p>
      </form>
    </section>
  );
}

function Knowledge() {
  const { data, error, reload } = useLoad("/sources");
  const status = useLoad("/ai/status");
  const [confirming, setConfirming] = useState(null);
  const [problem, setProblem] = useState("");
  const attempt = async (work) => {
    setProblem("");
    try {
      await work();
      reload();
    } catch (err) {
      setProblem(messageOf(err));
    }
    setConfirming(null);
  };

  return (
    <>
      <PageHead title="Knowledge" lead="Everything AI may use about you. Turn a source off and it stops being used." />
      {status.data?.claude && <p className="small">Claude is connected. When you use an AI feature, the passages it needs are sent to Anthropic.</p>}
      <SearchTest />
      {!data ? <Pending error={error} onRetry={reload} /> : (
        <div className="cols">
          <section className="panel w2" style={{ flexGrow: 1.6 }}>
            <h2>Sources</h2>
            <ErrorNote>{problem || error}</ErrorNote>
            {!data.length && <p>Nothing here yet. Start with your resume.</p>}
            {data.map((s) => (
              <div key={s._id} className="row" style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>
                <div className="grow"><strong style={{ overflowWrap: "anywhere" }}>{s.title}</strong><p className="small">{KINDS[s.kind]}, {plural(s.passages, "passage")}{s.additions.length ? `, ${plural(s.additions.length, "added line")}` : ""}</p></div>
                {confirming === s._id ? (
                  <><span>Delete for good?</span><button type="button" className="btn" onClick={() => attempt(() => api.delete(`/sources/${s._id}`))}>Delete</button><button type="button" className="btn-ghost" onClick={() => setConfirming(null)}>Keep</button></>
                ) : (
                  <><label className="row" style={{ minHeight: 44, cursor: "pointer" }}><input type="checkbox" style={{ width: 20, minHeight: 20, accentColor: "var(--brand)" }} checked={s.enabled} onChange={() => attempt(() => api.put(`/sources/${s._id}`, { enabled: !s.enabled }))} /> In use</label><button type="button" className="btn-ghost" aria-label={`Delete ${s.title}`} onClick={() => setConfirming(s._id)}>Delete</button></>
                )}
              </div>
            ))}
          </section>
          <AddSource hasResume={data.some((s) => s.kind === "resume")} onSaved={reload} />
        </div>
      )}
    </>
  );
}

export default Knowledge;

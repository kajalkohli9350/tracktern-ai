import { useState } from "react";
import { Link } from "react-router-dom";
import EditDialog from "../components/EditDialog";
import PageHead from "../components/PageHead";
import { Bar, ErrorNote, Pending } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { STATUSES, day, plural } from "../lib/format";
import useLoad from "../lib/useLoad";

const EMPTY = { companyName: "", role: "" };
const SKILL_TEXT = { strong: "on resume", partial: "not on resume yet", none: "no proof" };

function AddPanel({ onSaved }) {
  const [post, setPost] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [found, setFound] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("Paste a job post, or type the company and role yourself.");
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const read = async () => {
    setBusy("read");
    setError("");
    try {
      const { data } = await api.post("/ai/extract", { post });
      setFound(data);
      setForm({ companyName: data.companyName, role: data.role });
      setMessage(data.companyName && data.role ? "Details filled from the post. Edit anything that looks wrong." : "Some details were not clear in the post. Please type them in.");
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy("");
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy("save");
    setError("");
    try {
      const { data } = await api.post("/applications/add", { ...form, jobDescription: post });
      setPost("");
      setForm(EMPTY);
      setFound(null);
      setMessage(`${data.companyName} saved.`);
      onSaved();
    } catch (err) {
      setError(messageOf(err));
    }
    setBusy("");
  };

  return (
    <section className="panel-tint">
      <div className="cols">
        <div className="stack w1">
          <h2><label htmlFor="post">Job post</label></h2>
          <textarea id="post" rows={8} maxLength={20000} value={post} onChange={(e) => { setPost(e.target.value); setFound(null); }} placeholder={"AI Engineer at Example Company\nWe need Python, RAG and Docker…"} />
          <div className="row">
            <button type="button" className="btn" disabled={!post.trim() || Boolean(busy)} onClick={read}>{busy === "read" ? "Reading…" : "Read job post"}</button>
            <button type="button" className="btn-ghost" disabled={Boolean(busy)} onClick={() => { setPost(""); setForm(EMPTY); setFound(null); setError(""); setMessage("Cleared."); }}>Clear</button>
          </div>
          <p role="status" className="small">{message}</p>
        </div>
        <form className="stack w1" onSubmit={save}>
          <h2>Check before saving</h2>
          <div className="cols">
            <label className="field grow"><span>Company</span><input name="companyName" required maxLength={120} value={form.companyName} onChange={change} /></label>
            <label className="field grow"><span>Role</span><input name="role" required maxLength={120} value={form.role} onChange={change} /></label>
          </div>
          {found && (
            <>
              <span className="field-label">Skills in the post</span>
              <div className="row">
                {found.skills.map((s) => <span key={s.name} className={`chip chip-${s.result}`}>{s.name}{found.hasSources ? `, ${SKILL_TEXT[s.result]}` : ""}</span>)}
                {!found.skills.length && <span>No known skills found.</span>}
              </div>
              {found.percent !== null
                ? <div className="row"><span className="figure">{found.percent}%</span><span>skills match</span></div>
                : found.skills.length > 0 && <p><Link to="/knowledge">Add your resume</Link> to see how well you match.</p>}
            </>
          )}
          <ErrorNote>{error}</ErrorNote>
          <button className="btn push" style={{ alignSelf: "flex-start" }} disabled={Boolean(busy)}>{busy === "save" ? "Saving…" : "Save application"}</button>
        </form>
      </div>
    </section>
  );
}

function Applications() {
  const { data, error, reload, setData } = useLoad("/applications");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleted, setDeleted] = useState(null);
  const [problem, setProblem] = useState("");

  const attempt = async (work) => {
    setProblem("");
    try {
      await work();
    } catch (err) {
      setProblem(messageOf(err));
    }
  };
  const setRowStatus = (app, value) => attempt(async () => {
    await api.put(`/applications/${app._id}`, { status: value });
    setData((list) => list.map((a) => (a._id === app._id ? { ...a, status: value } : a)));
    if (value === "Interview" && !app.interviewDate) setEditing({ ...app, status: value });
  });
  const remove = (app) => attempt(async () => {
    await api.delete(`/applications/${app._id}`);
    setDeleted(app);
    setData((list) => list.filter((a) => a._id !== app._id));
  });
  const restore = () => attempt(async () => {
    await api.post(`/applications/${deleted._id}/restore`);
    setDeleted(null);
    reload();
  });

  const query = search.trim().toLowerCase();
  const rows = (data || []).filter((a) => `${a.companyName} ${a.role}`.toLowerCase().includes(query) && (!status || a.status === status));

  return (
    <>
      <PageHead title="Applications" lead="Paste a job post. AI fills the details and scores it against your resume." />
      <AddPanel onSaved={reload} />
      {!data ? <Pending error={error} onRetry={reload} /> : (
        <section className="panel">
          <div className="cols" style={{ alignItems: "end" }}>
            <h2 className="grow">{plural(rows.length, "application")}</h2>
            <label className="field" style={{ flex: "1 1 200px", maxWidth: 320 }}><span>Search company or role</span><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
            <label className="field" style={{ flex: "0 1 180px" }}><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          </div>
          <ErrorNote>{problem || error}</ErrorNote>
          {deleted && (
            <div className="row" role="status"><span>{deleted.companyName} deleted.</span><button type="button" className="btn-ghost" onClick={restore}>Undo</button></div>
          )}
          {rows.length > 0 ? (
            <div className="table-box wide">
              <table>
                <thead><tr><th scope="col">Company</th><th scope="col">Role</th><th scope="col" style={{ width: "13%" }}>Match</th><th scope="col">Applied</th><th scope="col" style={{ width: 150 }}>Status</th><th scope="col" style={{ width: 190 }}>Actions</th></tr></thead>
                <tbody>
                  {rows.map((app) => (
                    <tr key={app._id}>
                      <th scope="row"><Link to={`/applications/${app._id}`}>{app.companyName}</Link></th>
                      <td>{app.role}</td>
                      <td>{app.match?.score == null ? <Link to={`/applications/${app._id}`}>Get score</Link> : <><strong>{app.match.score}</strong><Bar value={app.match.score} label={`${app.match.score} of 100`} /></>}</td>
                      <td>{day(app.appliedDate)}</td>
                      <td><select aria-label={`Status for ${app.companyName}`} value={app.status} onChange={(e) => setRowStatus(app, e.target.value)}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></td>
                      <td><div className="row" style={{ flexWrap: "nowrap" }}><button type="button" className="btn-ghost" aria-label={`Edit ${app.companyName}`} onClick={() => setEditing(app)}>Edit</button><button type="button" className="btn-ghost" aria-label={`Delete ${app.companyName}`} onClick={() => remove(app)}>Delete</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>{data.length ? "No applications match. Clear the search or choose another status." : "No applications yet. Add your first one above."}</p>
          )}
        </section>
      )}
      {editing && <EditDialog application={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}

export default Applications;

import { useEffect, useRef, useState } from "react";
import api, { messageOf } from "../lib/api";
import { STATUSES, inputDate } from "../lib/format";
import { ErrorNote } from "./Ui";

// Edits one application. Every field starts with its saved value.
function EditDialog({ application, onClose, onSaved }) {
  const ref = useRef(null);
  const [form, setForm] = useState({
    companyName: application.companyName,
    role: application.role,
    status: application.status,
    appliedDate: inputDate(application.appliedDate),
    interviewDate: inputDate(application.interviewDate),
    notes: application.notes || "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.put(`/applications/${application._id}`, form);
      onSaved(res.data);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); onClose(); }} aria-labelledby="edit-title">
      <form className="stack" onSubmit={submit}>
        <h2 id="edit-title">Edit application</h2>
        <label className="field"><span>Company</span><input name="companyName" required maxLength={120} value={form.companyName} onChange={change} /></label>
        <label className="field"><span>Role</span><input name="role" required maxLength={120} value={form.role} onChange={change} /></label>
        <div className="cols">
          <label className="field grow"><span>Status</span><select name="status" value={form.status} onChange={change}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="field grow"><span>Applied on</span><input type="date" name="appliedDate" required value={form.appliedDate} onChange={change} /></label>
        </div>
        <label className="field"><span>Interview date</span><input type="date" name="interviewDate" value={form.interviewDate} onChange={change} /></label>
        <label className="field"><span>Notes</span><textarea name="notes" rows={4} maxLength={5000} value={form.notes} onChange={change} /></label>
        <ErrorNote>{error}</ErrorNote>
        <div className="row">
          <button className="btn" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          <button type="button" className="btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}

export default EditDialog;

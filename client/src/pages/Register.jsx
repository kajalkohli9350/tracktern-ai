import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ErrorNote } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { saveSession } from "../lib/session";

function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError("The two passwords are different.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { name, email, password } = form;
      const res = await api.post("/auth/register", { name, email, password });
      saveSession(res.data);
      navigate("/dashboard");
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <>
      <Navbar />
      <div className="auth">
        <form onSubmit={submit}>
          <h1>Create account</h1>
          <label className="field">
            <span>Full name</span>
            <input name="name" autoComplete="name" required value={form.name} onChange={change} />
          </label>
          <label className="field">
            <span>Email</span>
            <input type="email" name="email" autoComplete="email" required value={form.email} onChange={change} />
          </label>
          <label className="field">
            <span>Password, at least 8 characters</span>
            <input type="password" name="password" autoComplete="new-password" minLength={8} required value={form.password} onChange={change} />
          </label>
          <label className="field">
            <span>Confirm password</span>
            <input type="password" name="confirmPassword" autoComplete="new-password" required value={form.confirmPassword} onChange={change} />
          </label>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
          <p>
            Already have an account? <Link to="/login">Log in</Link>
          </p>
        </form>
      </div>
    </>
  );
}

export default Register;

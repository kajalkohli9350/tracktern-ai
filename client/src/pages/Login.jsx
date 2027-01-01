import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar";
import { ErrorNote } from "../components/Ui";
import api, { messageOf } from "../lib/api";
import { saveSession } from "../lib/session";

function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api.post("/auth/login", form);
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
          <h1>Log in</h1>
          <label className="field">
            <span>Email</span>
            <input type="email" name="email" autoComplete="email" required value={form.email} onChange={change} />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" name="password" autoComplete="current-password" required value={form.password} onChange={change} />
          </label>
          <ErrorNote>{error}</ErrorNote>
          <button className="btn" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
          <p>
            No account yet? <Link to="/register">Register</Link>
          </p>
        </form>
      </div>
    </>
  );
}

export default Login;

import toast from "react-hot-toast";
import { useState } from "react";
import { api } from "../api/client";
import Icon from "../components/Icon";

const ROLES = [
  { id: "admin", label: "Admin", icon: "shield", hint: "Manage the system" },
  { id: "teacher", label: "Teacher", icon: "userCheck", hint: "Mark attendance" },
  { id: "student", label: "Student", icon: "graduationCap", hint: "View your record" },
];

export default function Login({ onLogin }) {
  const [role, setRole] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!email || !password) return setError("Enter email and password");
    setLoading(true);
    try {
      const r = await api.login({ email, password, user_type: role });
      if (!r?.success || !r?.token) {
        toast.error(r?.message || "Login failed. Please try again.");
        return;
      }
      toast.success(r.message || `Signed in as ${role}.`);
      onLogin(r);
    } catch (err) {
      toast.error(err.message || "Login failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-shell">
        <div className="login-card">
          <div className="login-brand">
            <img className="login-logo" src="/attendx-logo.png" alt="AttendX" />
            <div className="login-name">AttendX</div>
            <p className="login-tagline">Attendance Management System</p>
          </div>

          <div className="login-head">
            <h1>Welcome back</h1>
            <p>Choose your portal and sign in to continue.</p>
          </div>

          <div className="login-roles" role="group" aria-label="Choose your portal">
            {ROLES.map(item => (
              <button
                key={item.id}
                type="button"
                className={`login-role ${role === item.id ? "active" : ""}`}
                onClick={() => setRole(item.id)}
                aria-pressed={role === item.id}
              >
                <Icon name={item.icon} size={20} />
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </button>
            ))}
          </div>

          <form className="login-form" onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                type="email"
                placeholder="you@college.edu"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            {error && (
              <p className="login-error" role="alert">
                <Icon name="alert" size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                {error}
              </p>
            )}

            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Signing in..." : `Sign in as ${ROLES.find(r => r.id === role)?.label}`}
            </button>
          </form>

          <p className="login-help">
            {role === "admin"
              ? "Admin accounts are created on the server."
              : `Your ${role} login is created by your college admin. Forgot your password? Ask the admin to reset it.`}
          </p>
        </div>

        <p className="login-footnote">AttendX &middot; Attendance Management System</p>
      </div>
    </div>
  );
}

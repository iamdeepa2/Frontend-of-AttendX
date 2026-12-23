import toast from "react-hot-toast";
import { useState } from "react";
import { api } from "../api/client";
import Icon from "../components/Icon";

const ROLES = [
  {
    id: "admin",
    label: "Admin",
    icon: "shield",
    hint: "Set up classes, people and subjects",
  },
  {
    id: "teacher",
    label: "Teacher",
    icon: "userCheck",
    hint: "Mark attendance for your subjects",
  },
  {
    id: "student",
    label: "Student",
    icon: "graduationCap",
    hint: "Follow your attendance and notices",
  },
];

export default function Login({ onLogin }) {
  const [role, setRole] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const active = ROLES.find(item => item.id === role) || ROLES[0];

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!email || !password) return setError("Enter your email and password.");
    setLoading(true);
    try {
      const r = await api.login({ email, password, user_type: role });
      if (!r?.success || !r?.token) {
        setError(r?.message || "Sign-in failed. Please try again.");
        return;
      }
      toast.success(r.message || `Signed in as ${role}.`);
      onLogin(r);
    } catch (err) {
      setError(err.message || "Sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      {/* Mirrors the dashboard sidebar: same navy panel, logo and item style. */}
      <aside className="login-aside">
        <img className="brand-mark" src="/attendx-logo.png" alt="AttendX" />
        <div className="login-aside-copy">
          <h2>Attendance for every classroom</h2>
          <p>One place for admins, teachers and students to keep attendance accurate and visible.</p>
        </div>
        <ul className="login-aside-list">
          {ROLES.map(item => (
            <li key={item.id} className={`nav-item ${item.id === role ? "active" : ""}`}>
              <Icon name={item.icon} size={18} className="nav-icon" />
              <span className="login-aside-item">
                <strong>{item.label}</strong>
                <span>{item.hint}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="login-aside-foot">AttendX · Attendance Management System</p>
      </aside>

      <main className="login-main">
        <section className="panel login-card">
          <div className="page-header login-head">
            <h2>Welcome back</h2>
            <p className="page-subtitle">Choose your portal and sign in to continue.</p>
          </div>

          <div className="section-tabs login-tabs" role="group" aria-label="Choose your portal">
            {ROLES.map(item => (
              <button
                key={item.id}
                type="button"
                className={`tab-btn ${role === item.id ? "active" : ""}`}
                onClick={() => {
                  setRole(item.id);
                  setError("");
                }}
                aria-pressed={role === item.id}
              >
                <Icon name={item.icon} size={16} />
                {item.label}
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
                onChange={event => setEmail(event.target.value)}
                autoComplete="email"
                autoFocus
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="password-field">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="btn-ghost password-toggle"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                >
                  <Icon name={showPassword ? "eyeOff" : "eye"} size={17} />
                </button>
              </div>
            </div>

            {error && (
              <p className="form-alert login-error" role="alert">
                <Icon name="alert" size={16} />
                {error}
              </p>
            )}

            <button type="submit" className="login-submit" disabled={loading}>
              {loading ? "Signing in..." : `Sign in as ${active.label}`}
            </button>
          </form>

          <p className="login-help">
            {role === "admin"
              ? "Admin accounts are created on the server."
              : `Your ${role} login is created by your college admin. Forgot your password? Ask the admin to reset it.`}
          </p>
        </section>
      </main>
    </div>
  );
}

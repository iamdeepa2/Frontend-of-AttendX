import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";
import TeacherPortal from "./pages/portal/TeacherPortal";
import StudentPortal from "./pages/portal/StudentPortal";
import { api, getToken, setToken, SESSION_EXPIRED_EVENT } from "./api/client";

const STORAGE_KEY = "attendx_user";

function readStoredUser() {
  try {
    if (!getToken()) return null;
    const user = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return user?.user_type ? user : null;
  } catch {
    return null;
  }
}

function App() {
  const [user, setUser] = useState(readStoredUser);
  const [checking, setChecking] = useState(() => Boolean(getToken()));

  useEffect(() => {
    if (!getToken()) return;
    let active = true;
    api
      .me()
      .then(me => {
        if (!active) return;
        setUser({
          id: me.user_id,
          name: me.name,
          email: me.email,
          phone: me.phone,
          user_type: me.user_type,
        });
      })
      .catch(() => {
        if (!active) return;
        setToken(null);
        setUser(null);
      })
      .finally(() => active && setChecking(false));

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function expire() {
      if (getToken()) toast.error("Your session has expired. Please sign in again.");
      setToken(null);
      setUser(null);
    }
    // Re-check the session when the user returns to the tab, so a revoked or
    // expired session is noticed even on pages that make no new requests.
    function recheck() {
      if (document.visibilityState !== "visible" || !getToken()) return;
      api
        .me()
        .then(me => {
          if (getToken()) setUser(current => (current ? { ...current, phone: me.phone } : current));
        })
        .catch(() => {});
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, []);

  useEffect(() => {
    try {
      if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // storage unavailable; keep the session in memory only
    }
  }, [user]);

  function handleLogin(session) {
    if (!session?.token || !session?.user_type) return;
    setToken(session.token);
    setUser({
      id: session.user_id,
      name: session.name,
      email: session.email,
      phone: session.phone,
      user_type: session.user_type,
    });
  }

  function handleLogout() {
    // Revoke the token on the server; sign out locally either way.
    api.logout().catch(() => {});
    setToken(null);
    setUser(null);
  }

  function handleUserUpdate(patch) {
    setUser(current => (current ? { ...current, ...patch } : current));
  }

  if (checking) {
    return (
      <div className="session-check">
        <img className="brand-mark" src="/attendx-logo.png" alt="AttendX" />
        <div className="loading">Checking your session...</div>
      </div>
    );
  }

  if (!user) {
    return <Login onLogin={handleLogin} />;
  }

  if (user.user_type === "teacher") {
    return <TeacherPortal user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />;
  }

  if (user.user_type === "student") {
    return <StudentPortal user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />;
  }

  return <AdminDashboard user={user} onLogout={handleLogout} onUserUpdate={handleUserUpdate} />;
}

export default App;

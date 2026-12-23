import toast from "react-hot-toast";
import { useState } from "react";
import { api } from "../api/client";
import { Section } from "../pages/admin/adminShared";

const EMPTY = { current: "", next: "", confirm: "" };

export default function ChangePassword() {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = key => event => setForm(current => ({ ...current, [key]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!form.current || !form.next) return setError("Fill in your current and new password.");
    if (form.next.length < 6) return setError("Use at least 6 characters for the new password.");
    if (form.next !== form.confirm) return setError("The new passwords do not match.");
    setBusy(true);
    try {
      await api.changePassword(form.current, form.next);
      toast.success("Password updated. Other devices have been signed out.");
      setForm(EMPTY);
    } catch (err) {
      setError(err.message || "Could not update your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Change password">
      <form className="form-box compact-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="pw-current">Current password</label>
          <input
            id="pw-current"
            type="password"
            autoComplete="current-password"
            value={form.current}
            onChange={set("current")}
          />
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="pw-new">New password</label>
            <input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={form.next}
              onChange={set("next")}
            />
          </div>
          <div className="field">
            <label htmlFor="pw-confirm">Confirm new password</label>
            <input
              id="pw-confirm"
              type="password"
              autoComplete="new-password"
              value={form.confirm}
              onChange={set("confirm")}
            />
          </div>
        </div>
        {error && <p className="form-alert" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="submit" disabled={busy}>
            {busy ? "Updating..." : "Update password"}
          </button>
        </div>
      </form>
    </Section>
  );
}

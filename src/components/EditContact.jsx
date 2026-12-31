import toast from "react-hot-toast";
import { useState } from "react";
import { api } from "../api/client";
import { Section } from "../pages/admin/adminShared";

const FORMAT_ERROR = "Enter a valid contact number: 7 to 14 digits, with an optional leading +.";

function validateContactNumber(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return { error: "Enter your contact number." };
  if (!/^\+?\d+(?:[ -]\d+)*$/.test(value)) return { error: FORMAT_ERROR };
  const normalized = value.replace(/[ -]/g, "");
  if (
    normalized.length > 15 ||
    !/^\+?\d{7,14}$/.test(normalized) ||
    /^0+$/.test(normalized.replace(/^\+/, ""))
  ) {
    return { error: FORMAT_ERROR };
  }
  return { value: normalized };
}

export default function EditContact({ user, onSaved }) {
  const externalPhone = user?.phone || "";
  const [phone, setPhone] = useState(externalPhone);
  const [lastExternalPhone, setLastExternalPhone] = useState(externalPhone);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (externalPhone !== lastExternalPhone) {
    setLastExternalPhone(externalPhone);
    setPhone(externalPhone);
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    const checked = validateContactNumber(phone);
    if (checked.error) return setError(checked.error);
    setBusy(true);
    try {
      const res = await api.updateContact(checked.value);
      const saved = typeof res?.phone === "string" ? res.phone : checked.value;
      setPhone(saved);
      onSaved?.(saved);
      toast.success("Contact number updated.");
    } catch (err) {
      setError(err.message || "Could not update your contact number.");
    } finally {
      setBusy(false);
    }
  }

  const inputId = `contact-phone-${user?.user_type || "user"}`;

  return (
    <Section title="Contact number">
      <form className="form-box compact-form" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor={inputId}>Contact Number</label>
          <input
            id={inputId}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={32}
            placeholder="Enter your contact number"
            value={phone}
            onChange={event => {
              setPhone(event.target.value);
              if (error) setError("");
            }}
          />
        </div>
        {error && <p className="form-alert" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="submit" disabled={busy}>
            {busy ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </Section>
  );
}

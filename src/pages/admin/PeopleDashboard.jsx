import toast from "react-hot-toast";
import { Fragment, useMemo, useState } from "react";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import RecordEditForm from "../../components/RecordEditForm";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import { Section, PersonCell, Chip } from "./adminShared";

const DEFAULT_PASSWORD = "password123";
const EMPTY_FORM = { name: "", email: "", phone: "", password: "", classroom_id: "" };

const KINDS = {
  student: {
    title: "Students",
    singular: "Student",
    subtitle: "Every student account, the classes they are enrolled in, and their login details.",
    icon: "users",
    list: "students",
    create: api.createStudent,
    update: api.updateStudent,
    remove: api.deleteStudent,
    deleteWarning: name =>
      `Delete ${name}? This removes the student's login, class enrolments and all of their attendance records. This cannot be undone.`,
  },
  teacher: {
    title: "Teachers",
    singular: "Teacher",
    subtitle: "Teaching staff, the classes they belong to and how many subjects they teach.",
    icon: "user",
    list: "teachers",
    create: api.createTeacher,
    update: api.updateTeacher,
    remove: api.deleteTeacher,
    deleteWarning: name =>
      `Delete ${name}? Their login and teaching assignments are removed. Attendance they already recorded is kept.`,
  },
};

export function SearchField({ value, onChange, placeholder, id }) {
  return (
    <label className="search-field" htmlFor={id}>
      <Icon name="search" size={16} />
      <input
        id={id}
        type="search"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
      />
    </label>
  );
}

export default function PeopleDashboard({ kind, data, loading, reload }) {
  const config = KINDS[kind];
  const list = data[config.list];
  const rows = useMemo(() => list || [], [list]);
  const classrooms = data.classrooms || [];
  const isTeacher = kind === "teacher";

  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(row =>
      [row.name, row.email, row.phone, ...(row.classrooms || []).map(room => room.name)]
        .filter(Boolean)
        .some(value => value.toLowerCase().includes(needle))
    );
  }, [rows, query]);

  const enrolled = rows.filter(row => row.classrooms?.length).length;
  const teaching = rows.filter(row => row.assignment_count > 0).length;
  const assignmentTotal = rows.reduce((sum, row) => sum + (row.assignment_count || 0), 0);

  function refresh() {
    reload[config.list]?.();
    reload.classrooms?.();
  }

  function openAdd() {
    setAdding(value => !value);
    setForm(EMPTY_FORM);
    setFormError("");
    setEditingId(null);
  }

  async function submitNew(event) {
    event.preventDefault();
    setFormError("");
    if (!form.name.trim()) return setFormError("Enter a name.");
    if (!form.email.trim()) return setFormError("Enter an email.");
    setBusy(true);
    try {
      const res = await config.create({
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password || DEFAULT_PASSWORD,
        ...(form.classroom_id ? { classroom_id: Number(form.classroom_id) } : {}),
      });
      toast.success(res?.message || `${config.singular} added.`);
      setForm(EMPTY_FORM);
      setAdding(false);
      refresh();
    } catch (err) {
      setFormError(err.message || `Could not add the ${kind}.`);
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(row, payload) {
    setBusy(true);
    try {
      await config.update({ id: row.id, ...payload });
      toast.success(`${config.singular} updated.`);
      setEditingId(null);
      refresh();
      return true;
    } catch (err) {
      toast.error(err.message || `Could not update the ${kind}.`);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function remove(row) {
    if (!window.confirm(config.deleteWarning(row.name))) return;
    try {
      await config.remove(row.id);
      toast.success(`${row.name} deleted.`);
      refresh();
    } catch (err) {
      toast.error(err.message || `Could not delete the ${kind}.`);
    }
  }

  const columnCount = isTeacher ? 6 : 5;
  const isLoading = loading?.[config.list] && !rows.length;

  return (
    <>
      <PageHeader
        title={config.title}
        subtitle={config.subtitle}
        actions={
          <button type="button" onClick={openAdd} aria-expanded={adding}>
            <Icon name={adding ? "x" : "plus"} size={16} /> {adding ? "Close" : `Add ${kind}`}
          </button>
        }
      />
      <div className="stat-grid">
        <StatCard icon={config.icon} label={config.title} value={rows.length} tone="tone-blue" />
        {isTeacher ? (
          <>
            <StatCard icon="userCheck" label="Teaching a subject" value={teaching} tone="tone-green" />
            <StatCard
              icon="alert"
              label="No subject yet"
              value={rows.length - teaching}
              tone="tone-amber"
              meta="Cannot mark attendance yet"
            />
            <StatCard icon="layers" label="Subject assignments" value={assignmentTotal} tone="tone-purple" />
          </>
        ) : (
          <>
            <StatCard icon="classroom" label="Enrolled" value={enrolled} tone="tone-green" />
            <StatCard
              icon="alert"
              label="Not enrolled"
              value={rows.length - enrolled}
              tone="tone-amber"
              meta="Not in any classroom"
            />
            <StatCard icon="classroom" label="Classrooms" value={classrooms.length} tone="tone-purple" />
          </>
        )}
      </div>

      {adding && (
        <Section title={`New ${kind}`}>
          <form className="form-box compact-form" onSubmit={submitNew} noValidate>
            <div className="field-row">
              <div className="field">
                <label htmlFor={`new-${kind}-name`}>Full name</label>
                <input
                  id={`new-${kind}-name`}
                  value={form.name}
                  onChange={event => setForm({ ...form, name: event.target.value })}
                  placeholder="e.g. Sita Karki"
                />
              </div>
              <div className="field">
                <label htmlFor={`new-${kind}-email`}>Email (used to sign in)</label>
                <input
                  id={`new-${kind}-email`}
                  type="email"
                  value={form.email}
                  onChange={event => setForm({ ...form, email: event.target.value })}
                  placeholder="name@college.edu"
                />
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor={`new-${kind}-phone`}>Contact number</label>
                <input
                  id={`new-${kind}-phone`}
                  value={form.phone}
                  onChange={event => setForm({ ...form, phone: event.target.value })}
                  placeholder="Optional"
                />
              </div>
              <div className="field">
                <label htmlFor={`new-${kind}-password`}>Password</label>
                <input
                  id={`new-${kind}-password`}
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={event => setForm({ ...form, password: event.target.value })}
                  placeholder={`Default: ${DEFAULT_PASSWORD}`}
                />
              </div>
              <div className="field">
                <label htmlFor={`new-${kind}-classroom`}>Add to classroom</label>
                <select
                  id={`new-${kind}-classroom`}
                  value={form.classroom_id}
                  onChange={event => setForm({ ...form, classroom_id: event.target.value })}
                >
                  <option value="">Not yet</option>
                  {classrooms.map(room => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {formError && <p className="form-alert" role="alert">{formError}</p>}
            <div className="form-actions">
              <button type="submit" disabled={busy}>
                {busy ? "Saving..." : `Save ${kind}`}
              </button>
              <button type="button" className="btn-secondary" onClick={openAdd}>
                Cancel
              </button>
            </div>
            <p className="info-hint">
              Share the email and password with the {kind} so they can sign in to the{" "}
              {config.singular} portal. They can change the password from their profile.
              {isTeacher && " Assign subjects from Teacher Assignment so they can mark attendance."}
            </p>
          </form>
        </Section>
      )}

      <Section
        title={`${config.singular} directory`}
        action={
          <SearchField
            id={`${kind}-search`}
            value={query}
            onChange={setQuery}
            placeholder={`Search ${config.title.toLowerCase()}`}
          />
        }
      >
        {isLoading ? (
          <LoadingState label={`Loading ${config.title.toLowerCase()}...`} />
        ) : filtered.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{config.singular}</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Classrooms</th>
                  {isTeacher && <th>Subjects</th>}
                  <th className="actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(row => (
                  <Fragment key={row.id}>
                    <tr>
                      <td>
                        <PersonCell name={row.name} />
                      </td>
                      <td>{row.email}</td>
                      <td>{row.phone || "—"}</td>
                      <td>
                        {row.classrooms?.length ? (
                          <div className="portal-chip-row">
                            {row.classrooms.map(room => (
                              <Chip key={room.id} tone="tone-blue">
                                {room.name}
                              </Chip>
                            ))}
                          </div>
                        ) : (
                          <Chip tone="tone-amber">Not enrolled</Chip>
                        )}
                      </td>
                      {isTeacher && (
                        <td>
                          <Chip tone={row.assignment_count ? "tone-green" : "tone-slate"}>
                            {row.assignment_count || 0}
                          </Chip>
                        </td>
                      )}
                      <td className="actions">
                        <button
                          type="button"
                          className="btn-secondary btn-sm"
                          onClick={() => {
                            setEditingId(current => (current === row.id ? null : row.id));
                            setAdding(false);
                          }}
                        >
                          {editingId === row.id ? "Close" : "Edit"}
                        </button>
                        <button type="button" className="btn-danger btn-sm" onClick={() => remove(row)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                    {editingId === row.id && (
                      <tr className="edit-row">
                        <td colSpan={columnCount}>
                          <RecordEditForm
                            kind={kind}
                            record={row}
                            busy={busy}
                            onSave={payload => saveEdit(row, payload)}
                            onCancel={() => setEditingId(null)}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon={config.icon}
            title={query ? "No matches" : `No ${config.title.toLowerCase()} yet`}
            text={
              query
                ? "Try a different name, email or classroom."
                : `Use "Add ${kind}" to create the first ${kind} account.`
            }
          />
        )}
      </Section>
    </>
  );
}

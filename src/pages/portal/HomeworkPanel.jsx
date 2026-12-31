import { useState } from "react";
import toast from "react-hot-toast";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { EmptyState, LoadingState } from "../../components/ui";
import { Section, Chip } from "../admin/adminShared";

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
];
const EXT_BY_TYPE = {
  "application/pdf": [".pdf"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
};
const DATA_URL_RE = /^data:(application\/pdf|image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/;
const SIGNATURES = {
  "application/pdf": bytes => bytes.length >= 5 && String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-",
  "image/png": bytes => bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a,
  "image/jpeg": bytes => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/gif": bytes => bytes.length >= 6 && ["GIF87a", "GIF89a"].includes(String.fromCharCode(...bytes.slice(0, 6))),
  "image/webp": bytes => bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50,
};

const STATUS_TONE = {
  Pending: "tone-slate",
  Submitted: "tone-blue",
  Late: "tone-amber",
  Reviewed: "tone-green",
};

function formatBytes(size) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDue(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function safeFileName(name, mime) {
  const base = Array.from(String(name || "").replace(/\\/g, "/").split("/").pop())
    .filter(ch => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127 && !"\"'<>|".includes(ch);
    })
    .join("").trim().slice(0, 180);
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const ext = dot > 0 ? base.slice(dot).toLowerCase() : "";
  const allowed = mime ? EXT_BY_TYPE[mime] : Object.values(EXT_BY_TYPE).flat();
  return `${stem || "attachment"}${allowed.includes(ext) ? ext : mime ? allowed[0] : ""}`;
}

function parseSafeDataUrl(dataUrl) {
  if (typeof dataUrl !== "string" || dataUrl.length > Math.ceil(MAX_FILE_BYTES * 4 / 3) + 64) {
    return null;
  }
  const match = DATA_URL_RE.exec(dataUrl.trim());
  if (!match) return null;
  const mime = match[1];
  try {
    const binary = atob(match[2]);
    if (!binary.length || binary.length > MAX_FILE_BYTES) return null;
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return { mime, bytes };
  } catch {
    return null;
  }
}

async function readFile(file, onDone, onError) {
  if (!file) return;
  if (!ALLOWED_TYPES.includes(file.type)) {
    onError("Choose a PDF or an image (PNG, JPG, GIF, WebP).");
    return;
  }
  if (file.size > MAX_FILE_BYTES) {
    onError("Choose a file under 2 MB.");
    return;
  }
  const dot = file.name.lastIndexOf(".");
  const ext = dot > 0 ? `.${file.name.slice(dot + 1).toLowerCase()}` : "";
  if (ext && !EXT_BY_TYPE[file.type].includes(ext)) {
    onError("The file name does not match its type.");
    return;
  }
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (!SIGNATURES[file.type](header)) {
      onError("The file content does not match its type.");
      return;
    }
  } catch {
    onError("Could not read that file. Please try again.");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => onDone({ name: safeFileName(file.name, file.type), size: file.size, dataUrl: reader.result });
  reader.onerror = () => onError("Could not read that file. Please try again.");
  reader.readAsDataURL(file);
}

function FileField({ value, onChange, label }) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <label className="file-field">
        <span className="file-field-icon">
          <Icon name={value ? "fileText" : "upload"} size={18} />
        </span>
        <span className="file-field-copy">
          <strong>{value ? value.name : "Attach a PDF or image"}</strong>
          <span>{value ? `${formatBytes(value.size)} ready to submit` : "PDF, PNG, JPG, GIF or WebP · max 2 MB"}</span>
        </span>
        {value && <span className="file-field-state">Attached</span>}
        <input
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/gif,image/webp"
          onChange={event => {
            const selected = event.target.files?.[0] || null;
            event.target.value = "";
            onChange(selected);
          }}
        />
      </label>
      {value && (
        <button
          type="button"
          className="btn-secondary btn-sm notice-photo-remove"
          onClick={() => onChange(null)}
        >
          Remove file
        </button>
      )}
    </div>
  );
}

function FileLink({ dataUrl, name }) {
  const [error, setError] = useState("");
  if (!dataUrl) return null;

  function download(event) {
    event.preventDefault();
    const parsed = parseSafeDataUrl(dataUrl);
    if (!parsed) {
      setError("This attachment is unavailable or unsafe.");
      return;
    }
    setError("");
    const url = URL.createObjectURL(new Blob([parsed.bytes], { type: parsed.mime }));
    const link = document.createElement("a");
    link.href = url;
    link.download = safeFileName(name, parsed.mime);
    link.rel = "noopener noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      <button
        type="button"
        className="file-link"
        style={{ cursor: "pointer", fontFamily: "inherit" }}
        onClick={download}
        title="Download file"
      >
        <Icon name="download" size={14} />
        <span>{safeFileName(name)}</span>
      </button>
      {error && <p className="form-alert">{error}</p>}
    </>
  );
}

function AssignmentCard({ item, children }) {
  return (
    <article className="assignment-card">
      <div className="assignment-card-head">
        <div className="assignment-card-title">
          <span className="assignment-badge"><Icon name="fileText" size={20} /></span>
          <div>
            <h4>{item.title}</h4>
            <div className="assignment-tags">
              <span><Icon name="book" size={13} /> {item.subject_name}</span>
              <span><Icon name="classroom" size={13} /> {item.classroom_name}</span>
              <span><Icon name="user" size={13} /> {item.teacher_name}</span>
            </div>
          </div>
        </div>
        <Chip tone={STATUS_TONE[item.status] || (item.is_overdue ? "tone-amber" : "tone-blue")}>
          {item.status || (item.is_overdue ? "Past due" : "Active")}
        </Chip>
      </div>
      {item.description && <p className="assignment-instructions">{item.description}</p>}
      {item.submission?.feedback && (
        <p className="assignment-instructions"><strong>Feedback:</strong> {item.submission.feedback}</p>
      )}
      <div className="assignment-meta-row">
        <span><Icon name="clock" size={14} /> Due {formatDue(item.due_at)}</span>
        {item.attachment && <FileLink dataUrl={item.attachment} name={item.attachment_name} />}
      </div>
      {children}
    </article>
  );
}

function AssignmentFormModal({ initial, classroomOptions, teacherId, onClose, onSave }) {
  const editing = Boolean(initial);
  const [form, setForm] = useState({
    title: initial?.title || "",
    description: initial?.description || "",
    classroom_id: initial?.classroom_id ? String(initial.classroom_id) : "",
    subject_id: initial?.subject_id ? String(initial.subject_id) : "",
    due_at: toLocalInput(initial?.due_at),
    selected_students: initial?.student_ids || [],
    target_all: !(initial?.student_ids?.length),
    allow_resubmit: initial ? initial.allow_resubmit : true,
    attachment: null,
    clear_attachment: false,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const detail = useAsync(
    () => form.classroom_id
      ? api.getHomeworkClassroom(form.classroom_id, teacherId)
      : Promise.resolve(null),
    [form.classroom_id, teacherId]
  );

  const subjects = detail.data?.subjects || [];
  const students = detail.data?.students || [];

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!form.title.trim()) return setError("Enter an assignment title.");
    if (!form.classroom_id || !form.subject_id) return setError("Choose a classroom and a subject.");
    if (!form.due_at) return setError("Choose a due date and time.");
    if (!form.target_all && !form.selected_students.length) {
      return setError("Select at least one student, or assign to the whole class.");
    }
    setBusy(true);
    try {
      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        classroom_id: Number(form.classroom_id),
        subject_id: Number(form.subject_id),
        due_at: new Date(form.due_at).toISOString(),
        allow_resubmit: form.allow_resubmit,
        student_ids: form.target_all ? [] : form.selected_students,
      };
      if (form.attachment) {
        body.attachment = form.attachment.dataUrl;
        body.attachment_name = form.attachment.name;
      } else if (form.clear_attachment) {
        body.attachment = "";
        body.attachment_name = "";
      }
      await onSave(body, initial?.id);
      onClose();
    } catch (err) {
      setError(err.message || "Could not save the assignment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={editing ? "Edit assignment" : "Create assignment"}>
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-icon"><Icon name="clipboard" size={20} /></span>
            <div>
              <h3>{editing ? "Edit assignment" : "Create assignment"}</h3>
              <p>Publish homework to a classroom or selected students.</p>
            </div>
          </div>
          <button type="button" className="btn-ghost btn-sm icon-only" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <form className="modal-form-shell" onSubmit={submit}>
          <div className="modal-body modal-form">
            <div className="field">
              <label htmlFor="hw-title">Title</label>
              <input
                id="hw-title"
                maxLength={200}
                value={form.title}
                onChange={event => setForm({ ...form, title: event.target.value })}
                placeholder="e.g. Lab Report 1"
              />
            </div>
            <div className="field">
              <label htmlFor="hw-description">Instructions</label>
              <textarea
                id="hw-description"
                rows="4"
                value={form.description}
                onChange={event => setForm({ ...form, description: event.target.value })}
                placeholder="What should students do?"
              />
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="hw-classroom">Classroom</label>
                <select
                  id="hw-classroom"
                  value={form.classroom_id}
                  onChange={event => setForm({
                    ...form,
                    classroom_id: event.target.value,
                    subject_id: "",
                    selected_students: [],
                    target_all: true,
                  })}
                >
                  <option value="">Choose a classroom</option>
                  {classroomOptions.map(room => (
                    <option key={room.id} value={room.id}>{room.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="hw-subject">Subject</label>
                <select
                  id="hw-subject"
                  value={form.subject_id}
                  disabled={!subjects.length || detail.loading}
                  onChange={event => setForm({ ...form, subject_id: event.target.value })}
                >
                  <option value="">Choose a subject</option>
                  {subjects.map(subject => (
                    <option key={subject.id} value={subject.id}>{subject.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="hw-due">Due date &amp; time</label>
                <input
                  id="hw-due"
                  type="datetime-local"
                  value={form.due_at}
                  onChange={event => setForm({ ...form, due_at: event.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <span className="field-label">Assign to</span>
              <div className="portal-chip-row">
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <input
                    type="radio"
                    name="hw-target"
                    checked={form.target_all}
                    onChange={() => setForm({ ...form, target_all: true, selected_students: [] })}
                  />
                  Whole classroom
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13 }}>
                  <input
                    type="radio"
                    name="hw-target"
                    checked={!form.target_all}
                    onChange={() => setForm({ ...form, target_all: false })}
                    disabled={!students.length}
                  />
                  Selected students
                </label>
              </div>
              {!form.target_all && (
                <div className="portal-chip-row" style={{ marginTop: 10 }}>
                  {students.map(student => (
                    <label key={student.id} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12.5 }}>
                      <input
                        type="checkbox"
                        checked={form.selected_students.includes(student.id)}
                        onChange={event => setForm(current => ({
                          ...current,
                          selected_students: event.target.checked
                            ? [...current.selected_students, student.id]
                            : current.selected_students.filter(id => id !== student.id),
                        }))}
                      />
                      {student.name}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <FileField
              label="Study material (optional)"
              value={form.attachment}
              onChange={file => {
                if (!file) {
                  setForm({ ...form, attachment: null, clear_attachment: true });
                  return;
                }
                readFile(
                  file,
                  data => setForm({ ...form, attachment: data, clear_attachment: false }),
                  msg => setError(msg)
                );
              }}
            />
            {editing && initial.attachment && !form.attachment && !form.clear_attachment && (
              <div className="assignment-meta-row" style={{ marginTop: -8 }}>
                <FileLink dataUrl={initial.attachment} name={initial.attachment_name} />
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => setForm({ ...form, clear_attachment: true })}
                >
                  Replace / clear
                </button>
              </div>
            )}
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, marginTop: 4 }}>
              <input
                type="checkbox"
                checked={form.allow_resubmit}
                onChange={event => setForm({ ...form, allow_resubmit: event.target.checked })}
              />
              Allow students to resubmit before the assignment is reviewed
            </label>
            {(error || detail.error) && <p className="form-alert">{error || detail.error}</p>}
          </div>
          <div className="modal-foot">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={busy}>
              {busy ? "Saving..." : editing ? "Save changes" : "Create Assignment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ReviewModal({ submission, onClose, onSave }) {
  const [marks, setMarks] = useState(submission.marks ?? "");
  const [feedback, setFeedback] = useState(submission.feedback || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (marks === "" && !feedback.trim()) return setError("Enter marks or feedback.");
    let numericMarks = "";
    if (marks !== "") {
      numericMarks = Number(marks);
      if (!Number.isFinite(numericMarks)) return setError("Marks must be a number between 0 and 100.");
      if (numericMarks < 0 || numericMarks > 100) return setError("Marks must be between 0 and 100.");
      numericMarks = Math.round(numericMarks * 100) / 100;
    }
    setBusy(true);
    try {
      await onSave({ student_id: submission.student_id, marks: numericMarks, feedback: feedback.trim() });
      onClose();
    } catch (err) {
      setError(err.message || "Could not save the review.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Review submission">
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-icon"><Icon name="award" size={20} /></span>
            <div>
              <h3>Review submission</h3>
              <p>{submission.student_name} · {formatDue(submission.submitted_at)}</p>
            </div>
          </div>
          <button type="button" className="btn-ghost btn-sm icon-only" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <form className="modal-form-shell" onSubmit={submit}>
          <div className="modal-body modal-form">
            {submission.answer_text && (
              <div className="field">
                <span className="field-label">Student answer</span>
                <p className="panel-sub" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{submission.answer_text}</p>
              </div>
            )}
            {submission.file && (
              <div className="field">
                <span className="field-label">Submitted file</span>
                <FileLink dataUrl={submission.file} name={submission.file_name} />
              </div>
            )}
            <div className="field">
              <label htmlFor="hw-marks">Marks</label>
              <input
                id="hw-marks"
                className="marks-input"
                type="number"
                min="0"
                max="100"
                step="0.01"
                inputMode="decimal"
                value={marks}
                onChange={event => setMarks(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="hw-feedback">Feedback</label>
              <textarea
                id="hw-feedback"
                rows="4"
                value={feedback}
                onChange={event => setFeedback(event.target.value)}
                placeholder="Write feedback for the student..."
              />
            </div>
            {error && <p className="form-alert">{error}</p>}
          </div>
          <div className="modal-foot">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={busy}>{busy ? "Saving..." : "Save review"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SubmitModal({ item, onClose, onSave }) {
  const [answer, setAnswer] = useState(item.submission?.answer_text || "");
  const [file, setFile] = useState(null);
  const [removeExisting, setRemoveExisting] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (item.status === "Reviewed") {
      return setError("This submission has already been reviewed and cannot be changed.");
    }
    if (item.submission && item.is_overdue) {
      return setError("Resubmission is only allowed before the due date.");
    }
    if (!answer.trim() && !file && !(item.submission?.file && !removeExisting)) {
      return setError("Write an answer or attach a file.");
    }
    setBusy(true);
    try {
      const body = { answer_text: answer.trim() };
      if (file) {
        body.file = file.dataUrl;
        body.file_name = file.name;
      } else if (removeExisting) {
        body.file = "";
        body.file_name = "";
      }
      await onSave(item.id, body);
      onClose();
    } catch (err) {
      setError(err.message || "Could not submit your work.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Submit assignment">
      <div className="modal-card">
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-icon"><Icon name="upload" size={20} /></span>
            <div>
              <h3>{item.submission ? "Update submission" : "Submit homework"}</h3>
              <p>{item.title} · Due {formatDue(item.due_at)}</p>
            </div>
          </div>
          <button type="button" className="btn-ghost btn-sm icon-only" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <form className="modal-form-shell" onSubmit={submit}>
          <div className="modal-body modal-form">
            <div className={`submission-deadline ${item.is_overdue ? "is-late" : ""}`}>
              <Icon name="clock" size={16} />
              <span>
                {item.is_overdue
                  ? item.submission
                    ? "The deadline has passed. You can no longer resubmit this assignment."
                    : "The deadline has passed. Submissions now will be marked Late."
                  : `Due ${formatDue(item.due_at)}.${item.allow_resubmit ? " You can update your submission before the due date until it is reviewed." : ""}`}
              </span>
            </div>
            <div className="field">
              <label htmlFor="hw-answer">Your answer</label>
              <textarea
                id="hw-answer"
                rows="5"
                value={answer}
                onChange={event => setAnswer(event.target.value)}
                placeholder="Type your answer or notes..."
              />
            </div>
            <FileField
              label="Attachment (optional)"
              value={file}
              onChange={selected => {
                if (!selected) {
                  setFile(null);
                  if (item.submission?.file) setRemoveExisting(true);
                  return;
                }
                setRemoveExisting(false);
                readFile(selected, data => setFile(data), msg => setError(msg));
              }}
            />
            {item.submission?.file && !file && !removeExisting && (
              <div className="assignment-meta-row">
                <span>Current file:</span>
                <FileLink dataUrl={item.submission.file} name={item.submission.file_name} />
                <button type="button" className="link-btn" onClick={() => setRemoveExisting(true)}>
                  Remove current file
                </button>
              </div>
            )}
            {error && <p className="form-alert">{error}</p>}
          </div>
          <div className="modal-foot">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" disabled={busy}>
              {busy ? "Submitting..." : item.submission ? "Update submission" : "Submit homework"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function HomeworkPanel({ role, user }) {
  const homework = useAsync(() => api.getHomework(), []);
  const roomList = useAsync(
    () => (role === "teacher" ? api.getTeacherClassrooms(user.id) : role === "admin" ? api.getClassrooms() : Promise.resolve([])),
    [role, user.id]
  );
  const [filterRoom, setFilterRoom] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [subFilter, setSubFilter] = useState("");
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [submitting, setSubmitting] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const items = homework.data || [];
  const rooms = role === "teacher" ? (roomList.data?.classrooms || []) : (roomList.data || []);
  const visible = items.filter(item => {
    if (filterRoom && String(item.classroom_id) !== filterRoom) return false;
    if (filterStatus && item.status !== filterStatus) return false;
    return true;
  });
  const detail = items.find(item => item.id === detailId) || null;
  const detailSubmissions = detail
    ? (detail.students?.length
        ? detail.students.map(st => {
            const found = (detail.submissions || []).find(s => s.student_id === st.id);
            return found || {
              id: `pending-${st.id}`,
              student_id: st.id,
              student_name: st.name,
              submitted_at: null,
              marks: null,
              feedback: "",
              status: "Pending",
              pending: true,
            };
          })
        : (detail.submissions || []))
    : [];
  const filteredSubmissions = subFilter
    ? detailSubmissions.filter(s => s.status === subFilter)
    : detailSubmissions;

  function reload() {
    homework.reload();
  }

  async function saveAssignment(body, id) {
    if (id) await api.updateHomework(id, body);
    else await api.createHomework(body);
    toast.success(id ? "Assignment updated." : "Assignment published.");
    reload();
  }

  async function removeAssignment(item) {
    if (!window.confirm(`Delete "${item.title}" and all its submissions?`)) return;
    setBusyId(item.id);
    try {
      await api.deleteHomework(item.id);
      toast.success("Assignment deleted.");
      if (detailId === item.id) setDetailId(null);
      reload();
    } catch (err) {
      toast.error(err.message || "Could not delete the assignment.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveSubmission(id, body) {
    const res = await api.submitHomework(id, body);
    toast.success(res?.message || "Submission saved.");
    reload();
  }

  async function saveReview(id, body) {
    await api.reviewHomework(id, body);
    toast.success("Review saved.");
    reload();
  }

  const canCreate = role === "teacher";

  return (
    <>
      <div className="assignment-toolbar" style={{ marginBottom: 16 }}>
        <select
          className="filter-select"
          aria-label="Filter by classroom"
          value={filterRoom}
          onChange={event => setFilterRoom(event.target.value)}
        >
          <option value="">All classrooms</option>
          {rooms.map(room => (
            <option key={room.id} value={room.id}>{room.name}</option>
          ))}
        </select>
        {(role === "student" || role === "admin") && (
          <select
            className="filter-select"
            aria-label="Filter by status"
            value={filterStatus}
            onChange={event => setFilterStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            {["Pending", "Submitted", "Late", "Reviewed"].map(status => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select>
        )}
        {canCreate && (
          <button
            type="button"
            className="btn-sm"
            style={{ marginLeft: "auto" }}
            onClick={() => { setEditing(null); setShowForm(true); }}
          >
            <Icon name="plus" size={14} /> Create assignment
          </button>
        )}
      </div>

      {detail && (
        <Section
          title={role === "student" ? detail.title : `Submissions · ${detail.title}`}
          action={
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => { setDetailId(null); setSubFilter(""); }}
            >
              Back to list
            </button>
          }
        >
          <div className="assignment-detail">
            <div
              className="assignment-detail-main"
              style={role === "student" ? { gridColumn: "1 / -1" } : undefined}
            >
              <div className="assignment-detail-head">
                <h4>{detail.title}</h4>
                <Chip tone={STATUS_TONE[detail.status] || "tone-blue"}>{detail.status}</Chip>
              </div>
              <div className="assignment-tags">
                <span><Icon name="book" size={13} /> {detail.subject_name}</span>
                <span><Icon name="classroom" size={13} /> {detail.classroom_name}</span>
                <span><Icon name="user" size={13} /> {detail.teacher_name}</span>
                <span><Icon name="clock" size={13} /> Due {formatDue(detail.due_at)}</span>
              </div>
              {detail.description && <p className="assignment-instructions">{detail.description}</p>}
              {detail.attachment && <div style={{ marginTop: 10 }}><FileLink dataUrl={detail.attachment} name={detail.attachment_name} /></div>}
              {role === "student" && (
                <div style={{ marginTop: 14 }}>
                  {detail.submission?.feedback && (
                    <p className="assignment-instructions" style={{ whiteSpace: "pre-wrap" }}>
                      <strong>Feedback:</strong> {detail.submission.feedback}
                    </p>
                  )}
                  {detail.submission?.marks != null && (
                    <p className="assignment-instructions"><strong>Marks:</strong> {detail.submission.marks}</p>
                  )}
                  {detail.submission?.answer_text && (
                    <p className="assignment-instructions" style={{ whiteSpace: "pre-wrap" }}>
                      <strong>Your answer:</strong> {detail.submission.answer_text}
                    </p>
                  )}
                  {detail.submission?.file && (
                    <div className="assignment-meta-row">
                      <span>Submitted file:</span>
                      <FileLink dataUrl={detail.submission.file} name={detail.submission.file_name} />
                    </div>
                  )}
                  <div className="assignment-actions" style={{ marginTop: 12 }}>
                    <button
                      type="button"
                      className="btn-sm"
                      disabled={detail.status === "Reviewed" || Boolean(detail.submission && detail.is_overdue)}
                      onClick={() => setSubmitting(detail)}
                    >
                      {detail.status === "Reviewed"
                        ? "Reviewed"
                        : detail.submission
                          ? detail.is_overdue
                            ? "Deadline passed"
                            : "Update submission"
                          : "Submit"}
                    </button>
                  </div>
                </div>
              )}
            </div>
            {role !== "student" && (
              <div className="assignment-summary">
                <div><strong>{detailSubmissions.filter(s => s.status === "Pending").length}</strong><span>Pending</span></div>
                <div><strong>{detailSubmissions.filter(s => !s.pending).length}</strong><span>Submitted</span></div>
                <div><strong>{detailSubmissions.filter(s => s.status === "Late").length}</strong><span>Late</span></div>
                <div><strong>{detail.reviewed_count ?? 0}</strong><span>Reviewed</span></div>
              </div>
            )}
          </div>
          {role !== "student" && (
            <>
              <div className="assignment-toolbar" style={{ marginBottom: 12 }}>
                <select
                  className="filter-select"
                  aria-label="Filter submissions by status"
                  value={subFilter}
                  onChange={event => setSubFilter(event.target.value)}
                >
                  <option value="">All submission statuses</option>
                  {["Pending", "Submitted", "Late", "Reviewed"].map(status => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>
              {filteredSubmissions.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Submitted</th>
                        <th>Status</th>
                        <th>Marks</th>
                        <th>Feedback</th>
                        <th className="actions">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSubmissions.map(sub => (
                        <tr key={sub.id}>
                          <td><strong>{sub.student_name}</strong></td>
                          <td>{sub.submitted_at ? formatDue(sub.submitted_at) : "—"}</td>
                          <td><Chip tone={STATUS_TONE[sub.status]}>{sub.status}</Chip></td>
                          <td>{sub.marks ?? "—"}</td>
                          <td>{sub.feedback ? <span style={{ whiteSpace: "pre-wrap" }}>{sub.feedback}</span> : "—"}</td>
                          <td className="actions">
                            {sub.pending ? (
                              <span>Not submitted</span>
                            ) : (
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => setReviewing(sub)}
                              >
                                {sub.status === "Reviewed" ? "Edit review" : "Review"}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState icon="upload" title="No matching submissions" text="No students match this status filter for the assignment." />
              )}
            </>
          )}
        </Section>
      )}

      {!detail && (homework.loading && !homework.data ? (
        <LoadingState label="Loading assignments..." />
      ) : visible.length ? (
        <div className="assignment-list">
          {visible.map(item => (
            <AssignmentCard key={item.id} item={item}>
              {role === "student" && (
                <div className="assignment-card-foot">
                  <span className="assignment-marks">
                    {item.submission?.marks != null ? `Marks: ${item.submission.marks}` : item.submission ? "Submitted" : "Not submitted"}
                  </span>
                  <div className="assignment-actions">
                    {item.submission && (
                      <Chip tone={STATUS_TONE[item.status]}>{item.status}</Chip>
                    )}
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => { setDetailId(item.id); setSubFilter(""); }}
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      className="btn-sm"
                      disabled={item.status === "Reviewed" || Boolean(item.submission && item.is_overdue)}
                      onClick={() => setSubmitting(item)}
                    >
                      {item.status === "Reviewed"
                        ? "Reviewed"
                        : item.submission
                          ? item.is_overdue
                            ? "Deadline passed"
                            : "Update submission"
                          : "Submit"}
                    </button>
                  </div>
                </div>
              )}
              {role !== "student" && (
                <div className="assignment-card-foot">
                  <span className="assignment-marks">
                    {item.submission_count ?? 0} submitted · {item.reviewed_count ?? 0} reviewed
                  </span>
                  <div className="assignment-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => { setDetailId(item.id); setSubFilter(""); }}
                    >
                      Submissions
                    </button>
                    {canCreate && (
                      <>
                        <button
                          type="button"
                          className="btn-secondary btn-sm icon-only"
                          title="Edit assignment"
                          onClick={() => { setEditing(item); setShowForm(true); }}
                        >
                          <Icon name="edit" size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-danger btn-sm icon-only"
                          title="Delete assignment"
                          disabled={busyId === item.id}
                          onClick={() => removeAssignment(item)}
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </AssignmentCard>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="clipboard"
          title="No assignments yet"
          text={role === "teacher"
            ? "Create your first assignment to share homework with your classes."
            : role === "student"
              ? "Assignments shared with you will appear here."
              : "No homework has been published yet."}
        />
      ))}

      {showForm && canCreate && (
        <AssignmentFormModal
          initial={editing}
          classroomOptions={rooms}
          teacherId={role === "teacher" ? user.id : null}
          onClose={() => setShowForm(false)}
          onSave={saveAssignment}
        />
      )}
      {submitting && (
        <SubmitModal
          item={submitting}
          onClose={() => setSubmitting(null)}
          onSave={saveSubmission}
        />
      )}
      {reviewing && detail && (
        <ReviewModal
          submission={reviewing}
          onClose={() => setReviewing(null)}
          onSave={body => saveReview(detail.id, body)}
        />
      )}
    </>
  );
}

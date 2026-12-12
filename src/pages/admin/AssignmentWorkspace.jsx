import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import {
  formatDate,
  formatDateTime,
  formatBytes,
  useLocalList,
} from "./adminUtils";
import { Section, PersonCell, Chip, Directory } from "./adminShared";

const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ASSIGNMENTS_KEY = "attendx_assignments";
const SUBMISSIONS_KEY = "attendx_assignment_submissions";

function addDaysISO(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = value => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatTime(value) {
  if (!value) return "";
  const [hours, minutes] = value.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function dueAtOf(assignment) {
  return new Date(`${assignment.dueDate}T${assignment.dueTime || "23:59"}:00`);
}

function dueMeta(assignment, now = new Date()) {
  const due = dueAtOf(assignment);
  if (!assignment.dueDate || Number.isNaN(due.getTime())) {
    return { key: "open", label: "No due date", tone: "tone-slate", overdue: false, soon: false };
  }
  const remaining = due.getTime() - now.getTime();
  if (remaining < 0) {
    return { key: "overdue", label: "Overdue", tone: "tone-red", overdue: true, soon: false };
  }
  if (remaining <= 3 * 24 * 60 * 60 * 1000) {
    return { key: "due-soon", label: "Due soon", tone: "tone-amber", overdue: false, soon: true };
  }
  return { key: "open", label: "Open", tone: "tone-green", overdue: false, soon: false };
}

function fileToRecord(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      reject(new Error(`"${file.name}" is too large. Attach a file under 2 MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        name: file.name,
        size: file.size,
        type: file.type || "application/octet-stream",
        dataUrl: reader.result,
      });
    reader.onerror = () => reject(new Error("Could not read that file. Please try again."));
    reader.readAsDataURL(file);
  });
}

function submissionStatus(row, assignment) {
  if (row.submission) {
    return row.submission.late ? (
      <Chip tone="tone-red">Late</Chip>
    ) : (
      <Chip tone="tone-green">Submitted</Chip>
    );
  }
  return dueMeta(assignment).overdue ? <Chip tone="tone-red">Missing</Chip> : <Chip tone="tone-slate">Pending</Chip>;
}

function FileLink({ file }) {
  if (!file) return <span className="muted">—</span>;

  const content = (
    <>
      <Icon name={file.dataUrl ? "download" : "fileText"} size={14} />
      <span>{file.name}</span>
      <em>{formatBytes(file.size)}</em>
    </>
  );

  if (!file.dataUrl) return <span className="file-link is-static">{content}</span>;

  return (
    <a className="file-link" href={file.dataUrl} download={file.name} title={`Download ${file.name}`}>
      {content}
    </a>
  );
}

function FileField({ file, onChange, label = "Attach a file" }) {
  return (
    <label className={`file-field${file ? " has-file" : ""}`}>
      <span className="file-field-icon">
        <Icon name={file ? "fileText" : "upload"} size={18} />
      </span>
      <span className="file-field-copy">
        <strong>{file ? file.name : label}</strong>
        <span>{file ? formatBytes(file.size) : "PDF, DOC, DOCX, ZIP or image · max 2 MB"}</span>
      </span>
      {file && <span className="file-field-state">Ready</span>}
      <input
        type="file"
        accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.zip,.txt,.png,.jpg,.jpeg"
        onChange={event => {
          const next = event.target.files?.[0] || null;
          if (next && next.size > MAX_FILE_SIZE) {
            toast.error("Attach a file under 2 MB.");
            event.target.value = "";
            return;
          }
          onChange(next);
        }}
      />
    </label>
  );
}

function Modal({ title, subtitle, icon = "clipboard", onClose, children, footer }) {
  useEffect(() => {
    const onKey = event => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={event => event.stopPropagation()}
      >
        <div className="modal-head">
          <div className="modal-title">
            <span className="modal-icon">
              <Icon name={icon} size={20} />
            </span>
            <div>
              <h3>{title}</h3>
              {subtitle && <p>{subtitle}</p>}
            </div>
          </div>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close dialog">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

function initialForm(roomDetails) {
  const room =
    roomDetails.find(item => item.teachers?.some(teacher => teacher.subjects?.length)) ||
    roomDetails[0];
  const teacher = room?.teachers?.[0];
  return {
    classroomId: room?.id || "",
    teacherId: teacher?.id || "",
    subjectId: teacher?.subjects?.[0]?.id || "",
    title: "",
    instructions: "",
    dueDate: addDaysISO(7),
    dueTime: "23:59",
    maxMarks: "100",
  };
}

function CreateAssignmentModal({ roomDetails, onClose, onCreate }) {
  const [form, setForm] = useState(() => initialForm(roomDetails));
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const room = roomDetails.find(item => item.id === form.classroomId);
  const teachers = room?.teachers || [];
  const teacher = teachers.find(item => item.id === form.teacherId);
  const subjects = teacher?.subjects || [];
  const canPublish = Boolean(
    form.title.trim() &&
      room &&
      teacher &&
      form.subjectId &&
      form.dueDate &&
      form.dueTime &&
      teachers.length &&
      subjects.length
  );

  function changeClassroom(value) {
    const nextRoom = roomDetails.find(item => item.id === Number(value));
    const nextTeacher = nextRoom?.teachers?.[0];
    setForm(current => ({
      ...current,
      classroomId: Number(value),
      teacherId: nextTeacher?.id || "",
      subjectId: nextTeacher?.subjects?.[0]?.id || "",
    }));
  }

  function changeTeacher(value) {
    const nextTeacher = teachers.find(item => item.id === Number(value));
    setForm(current => ({
      ...current,
      teacherId: Number(value),
      subjectId: nextTeacher?.subjects?.[0]?.id || "",
    }));
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!canPublish) {
      setError("Choose a classroom, teacher and subject from your teaching assignments.");
      return;
    }
    setSaving(true);
    try {
      const attachment = await fileToRecord(file);
      onCreate({
        title: form.title.trim(),
        instructions: form.instructions.trim(),
        classroomId: room.id,
        classroomName: room.name,
        teacherId: teacher.id,
        teacherName: teacher.name,
        subjectId: Number(form.subjectId),
        subjectName: subjects.find(item => item.id === Number(form.subjectId))?.name || "",
        dueDate: form.dueDate,
        dueTime: form.dueTime,
        maxMarks: Number(form.maxMarks) || 0,
        attachment,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title="New assignment"
      subtitle="Set the brief and deadline for a class you teach."
      icon="clipboard"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="create-assignment-form" disabled={saving || !canPublish}>
            {saving ? "Publishing..." : "Publish assignment"}
          </button>
        </>
      }
    >
      <form id="create-assignment-form" className="modal-form" onSubmit={submit}>
        <div className="field">
          <label htmlFor="assignment-title">Assignment title</label>
          <input
            id="assignment-title"
            value={form.title}
            onChange={event => setForm({ ...form, title: event.target.value })}
            placeholder="e.g. Build a responsive dashboard"
            autoFocus
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="assignment-classroom">Classroom</label>
            <select id="assignment-classroom" value={form.classroomId} onChange={event => changeClassroom(event.target.value)}>
              <option value="">Select a classroom</option>
              {roomDetails.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="assignment-teacher">Teacher</label>
            <select
              id="assignment-teacher"
              value={form.teacherId}
              onChange={event => changeTeacher(event.target.value)}
              disabled={!teachers.length}
            >
              <option value="">{teachers.length ? "Select a teacher" : "No teachers assigned"}</option>
              {teachers.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="assignment-subject">Subject</label>
            <select
              id="assignment-subject"
              value={form.subjectId}
              onChange={event => setForm({ ...form, subjectId: Number(event.target.value) })}
              disabled={!subjects.length}
            >
              <option value="">{subjects.length ? "Select a subject" : "No subjects assigned"}</option>
              {subjects.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="assignment-marks">Maximum marks</label>
            <input
              id="assignment-marks"
              type="number"
              min="0"
              max="1000"
              value={form.maxMarks}
              onChange={event => setForm({ ...form, maxMarks: event.target.value })}
            />
          </div>
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="assignment-due-date">Due date</label>
            <input
              id="assignment-due-date"
              type="date"
              value={form.dueDate}
              onChange={event => setForm({ ...form, dueDate: event.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="assignment-due-time">Due time</label>
            <input
              id="assignment-due-time"
              type="time"
              value={form.dueTime}
              onChange={event => setForm({ ...form, dueTime: event.target.value })}
            />
          </div>
        </div>

        <div className="field">
          <label htmlFor="assignment-instructions">Instructions</label>
          <textarea
            id="assignment-instructions"
            rows={4}
            value={form.instructions}
            onChange={event => setForm({ ...form, instructions: event.target.value })}
            placeholder="Explain what students should submit, formatting rules and any resources."
          />
        </div>

        <div className="field">
          <span className="field-label">Brief attachment</span>
          <FileField file={file} onChange={setFile} label="Attach the assignment brief" />
        </div>

        {!teachers.length && (
          <p className="form-hint">
            Assign a teacher and subject to this classroom before publishing coursework.
          </p>
        )}
        {error && <p className="form-alert">{error}</p>}
      </form>
    </Modal>
  );
}

function SubmitAssignmentModal({ assignment, student, existing, onClose, onSubmit }) {
  const [file, setFile] = useState(null);
  const [note, setNote] = useState(existing?.note || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const meta = dueMeta(assignment);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!file) {
      setError("Attach your completed assignment before submitting.");
      return;
    }
    setSaving(true);
    try {
      const attachment = await fileToRecord(file);
      onSubmit({ file: attachment, note: note.trim() });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      title={existing ? "Replace submission" : "Submit assignment"}
      subtitle={`${assignment.title} · ${assignment.teacherName}`}
      icon="upload"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form="submit-assignment-form" disabled={saving}>
            {saving ? "Submitting..." : existing ? "Replace file" : "Submit assignment"}
          </button>
        </>
      }
    >
      <form id="submit-assignment-form" className="modal-form" onSubmit={submit}>
        <div className="submission-target">
          <span className="avatar person-avatar">{student.initials || student.name?.slice(0, 2).toUpperCase()}</span>
          <div>
            <strong>{student.name}</strong>
            <span>
              {assignment.classroomName} · {assignment.subjectName}
            </span>
          </div>
          <Chip tone={meta.tone}>{meta.label}</Chip>
        </div>

        {existing && (
          <p className="form-hint">
            A submission from {formatDateTime(existing.submittedAt)} will be replaced.
          </p>
        )}

        <div className="field">
          <span className="field-label">Completed work</span>
          <FileField file={file} onChange={setFile} label="Attach your completed assignment" />
        </div>

        <div className="field">
          <label htmlFor="submission-note">Note for the teacher (optional)</label>
          <textarea
            id="submission-note"
            rows={3}
            value={note}
            onChange={event => setNote(event.target.value)}
            placeholder="Add a short note about your submission."
          />
        </div>

        <div className={`submission-deadline ${meta.overdue ? "is-late" : ""}`}>
          <Icon name={meta.overdue ? "alert" : "clock"} size={16} />
          <span>
            {meta.overdue
              ? `This assignment was due ${formatDate(assignment.dueDate)} at ${formatTime(assignment.dueTime)}. It will be marked as late.`
              : `Due ${formatDate(assignment.dueDate)} at ${formatTime(assignment.dueTime)}.`}
          </span>
        </div>

        {error && <p className="form-alert">{error}</p>}
      </form>
    </Modal>
  );
}

function AssignmentCard({ assignment, room, submissions, onOpen, onDelete }) {
  const meta = dueMeta(assignment);
  const expected = room?.students?.length || 0;
  const received = submissions.filter(item => item.assignmentId === assignment.id);
  const percent = expected ? Math.round((received.length / expected) * 100) : 0;

  return (
    <article className="assignment-card">
      <div className="assignment-card-head">
        <div className="assignment-card-title">
          <span className="assignment-badge">
            <Icon name="clipboard" size={20} />
          </span>
          <div>
            <h4>{assignment.title}</h4>
            <div className="assignment-tags">
              <span>
                <Icon name="classroom" size={13} /> {assignment.classroomName}
              </span>
              <span>
                <Icon name="book" size={13} /> {assignment.subjectName}
              </span>
              <span>
                <Icon name="user" size={13} /> {assignment.teacherName}
              </span>
            </div>
          </div>
        </div>
        <Chip tone={meta.tone}>{meta.label}</Chip>
      </div>

      {assignment.instructions && <p className="assignment-instructions">{assignment.instructions}</p>}

      <div className="assignment-meta-row">
        <span>
          <Icon name="calendar" size={14} /> Due {formatDate(assignment.dueDate)} ·{" "}
          {formatTime(assignment.dueTime)}
        </span>
        {assignment.attachment && <FileLink file={assignment.attachment} />}
      </div>

      <div className="assignment-progress">
        <div className="assignment-progress-head">
          <span>
            <strong>{received.length}</strong> of {expected || "—"} students submitted
          </span>
          <span>{percent}%</span>
        </div>
        <div className="meter-track">
          <div className="meter-fill" style={{ width: `${percent}%` }} />
        </div>
      </div>

      <div className="assignment-card-foot">
        <span className="assignment-marks">{assignment.maxMarks || "—"} marks</span>
        <div className="assignment-actions">
          <button type="button" className="btn-secondary btn-sm" onClick={onOpen}>
            View submissions
          </button>
          <button
            type="button"
            className="btn-danger btn-sm icon-only"
            onClick={onDelete}
            aria-label={`Delete ${assignment.title}`}
          >
            <Icon name="trash" size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}

export default function AssignmentWorkspace({ data }) {
  const rooms = data.classrooms || [];
  const details = useAsync(
    () => Promise.all(rooms.map(room => api.getClassroom(room.id))),
    [data.classrooms]
  );
  const roomDetails = useMemo(() => details.data || [], [details.data]);
  const roomById = useMemo(() => new Map(roomDetails.map(room => [room.id, room])), [roomDetails]);

  const [assignments, { addWithStatus: addAssignment, remove: removeAssignment }] = useLocalList(ASSIGNMENTS_KEY);
  const [submissions, { save: saveSubmissions }] = useLocalList(SUBMISSIONS_KEY);
  const [tab, setTab] = useState("assignments");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [matrixClass, setMatrixClass] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState(null);

  const sortedAssignments = useMemo(
    () =>
      [...assignments].sort(
        (left, right) => dueAtOf(left).getTime() - dueAtOf(right).getTime()
      ),
    [assignments]
  );

  const activeSelectedId = useMemo(() => {
    if (!sortedAssignments.length) return "";
    if (sortedAssignments.some(item => String(item.id) === String(selectedId))) {
      return String(selectedId);
    }
    return String(sortedAssignments[0].id);
  }, [sortedAssignments, selectedId]);

  const selected =
    sortedAssignments.find(item => String(item.id) === activeSelectedId) || null;
  const selectedRoom = selected ? roomById.get(selected.classroomId) : null;
  const selectedStudents = selectedRoom?.students || [];
  const selectedSubmissions = selected
    ? submissions.filter(item => item.assignmentId === selected.id)
    : [];
  const submissionByStudent = new Map(
    selectedSubmissions.map(item => [item.studentId, item])
  );

  const dueSoon = assignments.filter(item => dueMeta(item).soon).length;
  const lateCount = submissions.filter(item => item.late).length;
  const openCount = assignments.filter(item => !dueMeta(item).overdue).length;

  const filteredAssignments = sortedAssignments.filter(item => {
    if (classFilter && item.classroomId !== Number(classFilter)) return false;
    if (statusFilter !== "all" && dueMeta(item).key !== statusFilter) return false;
    return true;
  });

  const matrixRows = useMemo(() => {
    const rows = [];
    roomDetails.forEach(room => {
      (room.teachers || []).forEach(teacher => {
        if (!teacher.subjects?.length) {
          rows.push({
            id: `${room.id}-${teacher.id}`,
            classroom: room.name,
            teacher: teacher.name,
            subject: "No subject assigned",
          });
          return;
        }
        teacher.subjects.forEach(subject => {
          rows.push({
            id: `${room.id}-${teacher.id}-${subject.id}`,
            classroom: room.name,
            teacher: teacher.name,
            subject: subject.name,
          });
        });
      });
    });
    return rows;
  }, [roomDetails]);

  const filteredMatrix = matrixClass
    ? matrixRows.filter(row => row.classroom === matrixClass)
    : matrixRows;

  function openSubmissions(assignment) {
    setSelectedId(String(assignment.id));
    setTab("submissions");
  }

  function createAssignment(record) {
    const { record: created, stored } = addAssignment(record);
    setSelectedId(String(created.id));
    setCreateOpen(false);
    if (stored) {
      toast.success("Assignment published.");
    } else {
      toast.error("Published for this session, but the browser could not store it. Free up space.");
    }
  }

  function deleteAssignment(assignment) {
    if (!window.confirm(`Delete "${assignment.title}" and all of its submissions?`)) return;
    const removed = removeAssignment(assignment.id);
    const submissionsStored = saveSubmissions(
      submissions.filter(item => item.assignmentId !== assignment.id)
    );
    if (removed && submissionsStored) {
      toast.success("Assignment deleted.");
    } else {
      toast.error("Deleted for this session, but the browser could not update stored data.");
    }
  }

  function submitAssignment({ file, note }) {
    if (!submitTarget) return;
    const { assignment, student } = submitTarget;
    const existing = submissions.find(
      item => item.assignmentId === assignment.id && item.studentId === student.id
    );
    const due = dueAtOf(assignment);
    const submittedAt = new Date();
    const late = !Number.isNaN(due.getTime()) && submittedAt > due;
    const record = {
      ...(existing || {}),
      id: existing?.id || Date.now(),
      assignmentId: assignment.id,
      studentId: student.id,
      studentName: student.name,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      dataUrl: file.dataUrl,
      note,
      submittedAt: submittedAt.toISOString(),
      late,
    };
    const next = existing
      ? submissions.map(item => (item.id === existing.id ? record : item))
      : [record, ...submissions];
    const stored = saveSubmissions(next);
    setSubmitTarget(null);
    toast.success(
      late ? "Submission received and marked late." : "Submission received before the deadline."
    );
    if (!stored) {
      toast.error("The browser could not persist this file. Try a smaller attachment.");
    }
  }

  const submissionRows = selectedStudents.map(student => ({
    ...student,
    submission: submissionByStudent.get(student.id),
  }));

  const selectedLate = selectedSubmissions.filter(item => item.late).length;
  const selectedPercent = selectedStudents.length
    ? Math.round((selectedSubmissions.length / selectedStudents.length) * 100)
    : 0;

  return (
    <>
      <PageHeader
        title="Teacher Assignment"
        subtitle="Publish coursework, share briefs and track every student submission before the deadline."
        actions={
          <button type="button" onClick={() => setCreateOpen(true)} disabled={details.loading && !roomDetails.length}>
            <Icon name="plus" size={16} /> New assignment
          </button>
        }
      />

      <div className="stat-grid">
        <StatCard
          icon="clipboard"
          label="Assignments"
          value={assignments.length}
          meta={`${openCount} open`}
        />
        <StatCard icon="clock" label="Due soon" value={dueSoon} tone="tone-amber" />
        <StatCard
          icon="userCheck"
          label="Submissions"
          value={submissions.length}
          tone="tone-green"
          meta="received from students"
        />
        <StatCard icon="alert" label="Late submissions" value={lateCount} tone="tone-red" />
      </div>

      <div className="section-tabs" role="tablist" aria-label="Teacher assignment views">
        {[
          { id: "assignments", label: "Assignments", count: assignments.length },
          { id: "submissions", label: "Submissions", count: submissions.length },
          { id: "matrix", label: "Teaching matrix" },
        ].map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`tab-btn${tab === item.id ? " active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {typeof item.count === "number" && <span className="tab-count">{item.count}</span>}
          </button>
        ))}
      </div>

      {tab === "assignments" && (
        <Section
          title="Assignment board"
          action={
            <div className="assignment-toolbar">
              <select
                className="filter-select"
                value={classFilter}
                onChange={event => setClassFilter(event.target.value)}
                aria-label="Filter by classroom"
              >
                <option value="">All classrooms</option>
                {rooms.map(room => (
                  <option key={room.id} value={room.id}>
                    {room.name}
                  </option>
                ))}
              </select>
              <select
                className="filter-select"
                value={statusFilter}
                onChange={event => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="due-soon">Due soon</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
          }
        >
          {details.loading && !roomDetails.length ? (
            <LoadingState label="Loading classrooms..." />
          ) : filteredAssignments.length ? (
            <div className="assignment-list">
              {filteredAssignments.map(assignment => (
                <AssignmentCard
                  key={assignment.id}
                  assignment={assignment}
                  room={roomById.get(assignment.classroomId)}
                  submissions={submissions}
                  onOpen={() => openSubmissions(assignment)}
                  onDelete={() => deleteAssignment(assignment)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title={assignments.length ? "No assignments match these filters" : "No assignments yet"}
              text={
                assignments.length
                  ? "Try another classroom or status."
                  : "Create the first assignment, set a deadline and share the brief with your class."
              }
              icon="clipboard"
              action={
                !assignments.length ? (
                  <button type="button" onClick={() => setCreateOpen(true)}>
                    <Icon name="plus" size={16} /> Create assignment
                  </button>
                ) : null
              }
            />
          )}
        </Section>
      )}

      {tab === "submissions" && (
        <Section
          title="Submission tracker"
          action={
            assignments.length ? (
              <select
                className="filter-select"
                value={activeSelectedId}
                onChange={event => setSelectedId(event.target.value)}
                aria-label="Select assignment"
              >
                {sortedAssignments.map(assignment => (
                  <option key={assignment.id} value={assignment.id}>
                    {assignment.title} — {assignment.classroomName}
                  </option>
                ))}
              </select>
            ) : null
          }
        >
          {!selected ? (
            <EmptyState
              title="No assignment selected"
              text="Publish an assignment first, then student submissions will appear here."
              icon="clipboard"
              action={
                <button type="button" onClick={() => setCreateOpen(true)}>
                  <Icon name="plus" size={16} /> New assignment
                </button>
              }
            />
          ) : (
            <>
              <div className="assignment-detail">
                <div className="assignment-detail-main">
                  <div className="assignment-detail-head">
                    <h4>{selected.title}</h4>
                    <Chip tone={dueMeta(selected).tone}>{dueMeta(selected).label}</Chip>
                  </div>
                  <div className="assignment-tags">
                    <span>
                      <Icon name="classroom" size={13} /> {selected.classroomName}
                    </span>
                    <span>
                      <Icon name="book" size={13} /> {selected.subjectName}
                    </span>
                    <span>
                      <Icon name="user" size={13} /> {selected.teacherName}
                    </span>
                    <span>
                      <Icon name="calendar" size={13} /> {formatDate(selected.dueDate)} ·{" "}
                      {formatTime(selected.dueTime)}
                    </span>
                  </div>
                  {selected.instructions && (
                    <p className="assignment-instructions">{selected.instructions}</p>
                  )}
                  {selected.attachment && (
                    <div className="assignment-brief">
                      <span>Brief</span>
                      <FileLink file={selected.attachment} />
                    </div>
                  )}
                </div>
                <div className="assignment-summary">
                  <div>
                    <strong>{selectedStudents.length}</strong>
                    <span>Students</span>
                  </div>
                  <div>
                    <strong>{selectedSubmissions.length}</strong>
                    <span>Submitted</span>
                  </div>
                  <div>
                    <strong>{selectedLate}</strong>
                    <span>Late</span>
                  </div>
                  <div>
                    <strong>{selectedPercent}%</strong>
                    <span>Complete</span>
                  </div>
                </div>
              </div>

              <div className="assignment-progress detail-progress">
                <div className="meter-track">
                  <div className="meter-fill" style={{ width: `${selectedPercent}%` }} />
                </div>
              </div>

              {details.loading && !selectedRoom ? (
                <LoadingState label="Loading student roster..." />
              ) : (
                <Directory
                  rows={submissionRows}
                  columns={[
                    {
                      key: "student",
                      label: "Student",
                      render: row => <PersonCell name={row.name} />,
                    },
                    {
                      key: "status",
                      label: "Status",
                      render: row => submissionStatus(row, selected),
                    },
                    {
                      key: "submitted",
                      label: "Submitted",
                      render: row =>
                        row.submission ? formatDateTime(row.submission.submittedAt) : "—",
                    },
                    {
                      key: "file",
                      label: "Attachment",
                      render: row =>
                        row.submission ? (
                          <FileLink
                            file={{
                              name: row.submission.fileName,
                              size: row.submission.fileSize,
                              dataUrl: row.submission.dataUrl,
                            }}
                          />
                        ) : (
                          "—"
                        ),
                    },
                    {
                      key: "actions",
                      label: "",
                      className: "actions",
                      render: row => (
                        <button
                          type="button"
                          className={`btn-sm ${row.submission ? "btn-secondary" : ""}`}
                          onClick={() =>
                            setSubmitTarget({ assignment: selected, student: row })
                          }
                        >
                          {row.submission ? "Replace file" : "Upload submission"}
                        </button>
                      ),
                    },
                  ]}
                  emptyTitle="No students in this classroom"
                  emptyText="Add students to the classroom so they can submit this assignment."
                />
              )}
            </>
          )}
        </Section>
      )}

      {tab === "matrix" && (
        <Section
          title="Teaching matrix"
          action={
            <select
              className="filter-select"
              value={matrixClass}
              onChange={event => setMatrixClass(event.target.value)}
              aria-label="Filter matrix by classroom"
            >
              <option value="">All classrooms</option>
              {rooms.map(room => (
                <option key={room.id} value={room.name}>
                  {room.name}
                </option>
              ))}
            </select>
          }
        >
          {details.loading && !roomDetails.length ? (
            <LoadingState label="Loading teaching assignments..." />
          ) : (
            <Directory
              rows={filteredMatrix}
              columns={[
                {
                  key: "teacher",
                  label: "Teacher",
                  render: row => <PersonCell name={row.teacher} />,
                },
                { key: "classroom", label: "Classroom" },
                {
                  key: "subject",
                  label: "Subject",
                  render: row => <Chip tone="tone-slate">{row.subject}</Chip>,
                },
              ]}
              emptyTitle="No teaching assignments yet"
              emptyText="Assign teachers to subjects inside a classroom to build this matrix."
            />
          )}
        </Section>
      )}

      {createOpen && (
        <CreateAssignmentModal
          roomDetails={roomDetails}
          onClose={() => setCreateOpen(false)}
          onCreate={createAssignment}
        />
      )}

      {submitTarget && (
        <SubmitAssignmentModal
          assignment={submitTarget.assignment}
          student={submitTarget.student}
          existing={submissions.find(
            item =>
              item.assignmentId === submitTarget.assignment.id &&
              item.studentId === submitTarget.student.id
          )}
          onClose={() => setSubmitTarget(null)}
          onSubmit={submitAssignment}
        />
      )}
    </>
  );
}

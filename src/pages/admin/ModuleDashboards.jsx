import toast from "react-hot-toast";
import { useMemo, useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import { downloadCSV, percentOf, rateTone, studentSummary } from "../../lib/helpers";
import { formatDate, formatBytes } from "./adminUtils";
import { Section, Chip, Directory } from "./adminShared";
import PeopleDashboard from "./PeopleDashboard";
import RegisterDashboard from "./RegisterDashboard";
import DashboardOverview from "./DashboardOverview";
import {
  AttendanceHistoryDashboard,
  AttendanceReportsDashboard,
  ProfileDashboard,
  SettingsDashboard,
} from "./AdminPages";

const MAX_NOTICE_PHOTO = 2 * 1024 * 1024;
const AUDIENCES = ["Everyone", "Students", "Teachers"];
const EMPTY_NOTICE_FORM = { title: "", audience: "Everyone", message: "", photo: null };

export function SubjectsDashboard({ data, reload }) {
  const subjectsQuery = useAsync(() => api.getSubjects(), []);
  const roomsQuery = useAsync(() => api.getClassrooms(), []);
  const teachersQuery = useAsync(() => api.getTeachers(), []);
  const subjects = useMemo(
    () => (subjectsQuery.data?.length ? subjectsQuery.data : (data.subjects || [])),
    [subjectsQuery.data, data.subjects]
  );
  const rooms = useMemo(
    () => (roomsQuery.data?.length ? roomsQuery.data : (data.classrooms || [])),
    [roomsQuery.data, data.classrooms]
  );
  const teachers = useMemo(
    () => (teachersQuery.data?.length ? teachersQuery.data : (data.teachers || [])),
    [teachersQuery.data, data.teachers]
  );
  const details = useAsync(
    () => Promise.all(rooms.map(room => api.getClassroom(room.id))),
    [rooms.map(room => room.id).join(",")]
  );
  const [name, setName] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [editId, setEditId] = useState("");
  const [editClassroomId, setEditClassroomId] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingKey, setDeletingKey] = useState("");

  const selectedRoom = rooms.find(room => String(room.id) === String(classroomId));
  const availableTeachers = useMemo(() => {
    if (!selectedRoom) return [];
    const ids = new Set((selectedRoom.teacher_ids || []).map(String));
    const list = teachers.filter(teacher => ids.has(String(teacher.id)));
    if (teacherId && !list.some(teacher => String(teacher.id) === String(teacherId))) {
      const current = teachers.find(teacher => String(teacher.id) === String(teacherId));
      if (current) list.unshift(current);
    }
    return list;
  }, [selectedRoom, teachers, teacherId]);

  const rows = useMemo(() => {
    const detailRooms = details.data || [];
    const hasDetails = detailRooms.length > 0;
    return subjects.flatMap(subject => {
      let assignments = Array.isArray(subject.assignments) ? subject.assignments : [];

      if (hasDetails) {
        const fromDetails = [];
        detailRooms.forEach(room => {
          const hasSubject = (room.subjects || []).some(item => String(item.id) === String(subject.id));
          if (!hasSubject) return;
          const teacher = (room.teachers || []).find(member =>
            (member.subjects || []).some(item => String(item.id) === String(subject.id))
          );
          fromDetails.push({
            classroom_id: room.id,
            classroom_name: room.name,
            teacher: teacher ? { id: teacher.id, name: teacher.name } : null,
          });
        });
        if (fromDetails.length || assignments.length === 0) assignments = fromDetails;
      }

      if (!assignments.length) {
        assignments = [{ classroom_id: "", classroom_name: "Not assigned", teacher: null }];
      }

      return assignments.map(assignment => ({
        key: `${subject.id}-${assignment.classroom_id || "none"}`,
        subjectId: subject.id,
        subjectName: subject.name,
        classroomId: assignment.classroom_id || "",
        classroomName: assignment.classroom_name || "Not assigned",
        teacherId: assignment.teacher?.id || "",
        teacherName: assignment.teacher?.name || "Not assigned",
      }));
    });
  }, [subjects, details.data]);

  const reset = () => {
    setName("");
    setClassroomId("");
    setTeacherId("");
    setEditId("");
    setEditClassroomId("");
  };

  const refresh = () => {
    subjectsQuery.reload();
    roomsQuery.reload();
    teachersQuery.reload();
    reload?.subjects?.();
    reload?.classrooms?.();
    reload?.teachers?.();
    details.reload();
  };

  const submit = async event => {
    event.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) return toast.error("Enter a subject name.");
    if (!classroomId) return toast.error("Choose a classroom/semester.");

    setSaving(true);
    try {
      const payload = {
        name: cleanName,
        classroom_id: Number(classroomId),
        teacher_id: teacherId ? Number(teacherId) : null,
      };
      const res = editId
        ? await api.updateSubject({
            id: editId,
            ...payload,
            previous_classroom_id: editClassroomId ? Number(editClassroomId) : undefined,
          })
        : await api.createSubject(payload);
      if (!res?.success) return toast.error(res?.message || "Could not save subject.");
      toast.success(res.message || (editId ? "Subject updated." : "Subject added."));
      reset();
      refresh();
    } catch (err) {
      toast.error(err.message || "Could not save subject.");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = row => {
    if (!row.classroomId) {
      return toast.error("This subject is not assigned to a classroom yet. Add it to a classroom first.");
    }
    setEditId(row.subjectId);
    setName(row.subjectName);
    setClassroomId(String(row.classroomId));
    setEditClassroomId(String(row.classroomId));
    setTeacherId(row.teacherId ? String(row.teacherId) : "");
  };

  const remove = async row => {
    if (!row.classroomId) {
      if (!window.confirm(`Delete "${row.subjectName}"? This subject is not assigned to any classroom.`)) return;
      setDeletingKey(row.key);
      try {
        const res = await api.deleteSubject(row.subjectId);
        if (!res?.success) return toast.error(res?.message || "Could not delete subject.");
        toast.success(res.message || "Subject deleted.");
        if (editId === row.subjectId) reset();
        refresh();
      } catch (err) {
        toast.error(err.message || "Could not delete subject.");
      } finally {
        setDeletingKey("");
      }
      return;
    }

    if (!window.confirm(`Remove "${row.subjectName}" from ${row.classroomName}? This removes only this classroom assignment.`)) return;
    setDeletingKey(row.key);
    try {
      const res = await api.removeSubjectAssignment(row.classroomId, row.subjectId);
      if (!res?.success) return toast.error(res?.message || "Could not remove subject assignment.");
      toast.success(res.message || "Subject assignment removed.");
      if (editId === row.subjectId && String(editClassroomId) === String(row.classroomId)) reset();
      refresh();
    } catch (err) {
      toast.error(err.message || "Could not remove subject assignment.");
    } finally {
      setDeletingKey("");
    }
  };

  const loading = (subjectsQuery.loading || roomsQuery.loading || teachersQuery.loading) && !subjects.length && !rooms.length;
  const loadError = subjectsQuery.error || roomsQuery.error || teachersQuery.error;

  return (
    <>
      <PageHeader
        icon="book"
        title="Subjects"
        subtitle="Create subjects for a classroom/semester and assign or reassign the responsible teacher."
      />
      <div className="stat-grid stat-grid-fixed-3">
        <StatCard icon="book" label="Subjects" value={subjects.length} tone="blue" />
        <StatCard icon="building" label="Classrooms" value={rooms.length} tone="teal" />
        <StatCard icon="chalkboard" label="Teachers" value={teachers.length} tone="amber" />
      </div>
      <div className="dashboard-grid">
        <Section title={editId ? "Edit subject assignment" : "Add subject"}>
          {loadError && <p className="form-alert">{loadError}</p>}
          <form className="form-grid" onSubmit={submit}>
            <label>
              <span>Subject name</span>
              <input value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Data Structures" required />
            </label>
            <label>
              <span>Classroom / semester</span>
              <select value={classroomId} onChange={event => { setClassroomId(event.target.value); setTeacherId(""); }} required>
                <option value="">Select classroom</option>
                {rooms.map(room => (
                  <option key={room.id} value={String(room.id)}>{room.name}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Teacher (optional)</span>
              <select value={teacherId} onChange={event => setTeacherId(event.target.value)} disabled={!classroomId}>
                <option value="">{classroomId ? "Not assigned" : "Select classroom first"}</option>
                {availableTeachers.map(teacher => (
                  <option key={teacher.id} value={String(teacher.id)}>{teacher.name}</option>
                ))}
              </select>
            </label>
            {classroomId && !availableTeachers.length && (
              <p className="muted-line">No teachers are added to this classroom yet. You can still create the subject and assign a teacher later.</p>
            )}
            <div className="form-actions">
              <button type="submit" disabled={saving}>{saving ? "Saving..." : editId ? "Save changes" : "Add subject"}</button>
              {editId && <button type="button" className="btn-secondary" onClick={reset}>Cancel</button>}
            </div>
          </form>
        </Section>

        <Section title="Subject assignments">
          {loading ? (
            <LoadingState label="Loading subjects..." />
          ) : loadError && !rows.length ? (
            <EmptyState icon="alert" title="Could not load subjects" text={loadError} />
          ) : (
            <Directory
              rows={rows}
              columns={[
                { key: "subjectName", label: "Subject", render: row => <strong>{row.subjectName}</strong> },
                { key: "classroomName", label: "Classroom / Semester" },
                {
                  key: "teacherName",
                  label: "Assigned teacher",
                  render: row => (
                    <Chip tone={row.teacherId ? "tone-green" : "tone-amber"}>
                      {row.teacherName}
                    </Chip>
                  ),
                },
                {
                  key: "actions",
                  label: "Actions",
                  className: "actions-col",
                  render: row => (
                    <div className="row-actions">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => startEdit(row)}>Edit</button>
                      <button type="button" className="btn-danger btn-sm" disabled={deletingKey === row.key} onClick={() => remove(row)}>
                        {deletingKey === row.key ? "Removing..." : (row.classroomId ? "Remove" : "Delete")}
                      </button>
                    </div>
                  ),
                },
              ]}
              emptyTitle="No subjects yet"
              emptyText="Add a subject and assign it to a classroom/semester."
            />
          )}
        </Section>
      </div>
    </>
  );
}

export function NoticesDashboard() {
  const noticesQuery = useAsync(() => api.getNotices(), []);
  const notices = noticesQuery.data || [];
  const [form, setForm] = useState(EMPTY_NOTICE_FORM);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function attachPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose a JPG, PNG, GIF or WebP image.");
      return;
    }
    if (file.size > MAX_NOTICE_PHOTO) {
      setError("Choose a photo under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setError("");
      setForm(current => ({
        ...current,
        photo: { name: file.name, size: file.size, type: file.type, dataUrl: reader.result },
      }));
    };
    reader.onerror = () => setError("Could not read that photo. Please try another image.");
    reader.readAsDataURL(file);
  }

  async function submit(event) {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Add a title before publishing the notice.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await api.createNotice({
        title: form.title.trim(),
        audience: form.audience,
        message: form.message.trim(),
        photo: form.photo?.dataUrl || "",
        published: true,
      });
      toast.success(`Notice published to ${form.audience.toLowerCase()}.`);
      setForm(EMPTY_NOTICE_FORM);
      noticesQuery.reload();
    } catch (err) {
      setError(err.message || "Could not publish the notice.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePublished(notice) {
    try {
      await api.updateNotice(notice.id, { published: !notice.published });
      toast.success(notice.published ? "Notice hidden." : "Notice published.");
      noticesQuery.reload();
    } catch (err) {
      toast.error(err.message || "Could not update the notice.");
    }
  }

  async function removeNotice(notice) {
    if (!window.confirm(`Delete "${notice.title}"?`)) return;
    try {
      await api.deleteNotice(notice.id);
      toast.success("Notice deleted.");
      noticesQuery.reload();
    } catch (err) {
      toast.error(err.message || "Could not delete the notice.");
    }
  }

  return (
    <>
      <PageHeader title="Notices" subtitle="Publish announcements, with an optional photo, to students, teachers or everyone." />
      <div className="stat-grid">
        <StatCard icon="megaphone" label="Notices" value={notices.length} tone="tone-blue" />
        <StatCard icon="eye" label="Published" value={notices.filter(notice => notice.published).length} tone="tone-green" />
        <StatCard icon="eyeOff" label="Hidden" value={notices.filter(notice => !notice.published).length} tone="tone-amber" />
        <StatCard icon="users" label="Audiences used" value={new Set(notices.map(notice => notice.audience)).size} tone="tone-slate" />
      </div>
      <div className="dashboard-columns">
        <Section title="Notice board">
          {noticesQuery.loading && !noticesQuery.data ? (
            <LoadingState label="Loading notices..." />
          ) : noticesQuery.error ? (
            <EmptyState icon="alert" title="Could not load notices" text={noticesQuery.error} />
          ) : notices.length ? (
            <div className="notice-feed">
              {notices.map(notice => (
                <article className={`notice-card ${notice.published ? "" : "is-hidden"}`} key={notice.id}>
                  <div className="notice-head">
                    <h4>{notice.title}</h4>
                    <Chip tone={notice.published ? "tone-green" : "tone-slate"}>
                      {notice.published ? "Published" : "Hidden"}
                    </Chip>
                  </div>
                  {notice.photo && (
                    <a className="notice-photo" href={notice.photo} target="_blank" rel="noreferrer" title="Open attached photo">
                      <img src={notice.photo} alt="Notice attachment" loading="lazy" />
                    </a>
                  )}
                  {notice.message && <p>{notice.message}</p>}
                  <div className="notice-meta">
                    <span>{notice.audience}</span>
                    <span>{formatDate(notice.date)}</span>
                  </div>
                  <div className="notice-actions">
                    <button type="button" className="btn-secondary btn-sm" onClick={() => togglePublished(notice)}>
                      {notice.published ? "Hide" : "Publish"}
                    </button>
                    <button type="button" className="btn-danger btn-sm" onClick={() => removeNotice(notice)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <EmptyState icon="megaphone" title="No notices yet" text="Publish your first announcement to keep everyone informed." />
          )}
        </Section>
        <Section title="Write a notice">
          <form className="form-box compact-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="notice-title">Title</label>
              <input
                id="notice-title"
                value={form.title}
                maxLength={200}
                onChange={event => setForm({ ...form, title: event.target.value })}
                placeholder="Notice title"
              />
            </div>
            <div className="field">
              <label htmlFor="notice-audience">Audience</label>
              <select
                id="notice-audience"
                value={form.audience}
                onChange={event => setForm({ ...form, audience: event.target.value })}
              >
                {AUDIENCES.map(audience => (
                  <option key={audience}>{audience}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="notice-message">Notice text</label>
              <textarea
                id="notice-message"
                rows="4"
                value={form.message}
                onChange={event => setForm({ ...form, message: event.target.value })}
                placeholder="Write the announcement..."
              />
            </div>
            <div className="field">
              <span className="field-label">Photo (optional)</span>
              {form.photo?.dataUrl && (
                <img className="notice-photo-thumb" src={form.photo.dataUrl} alt="Selected notice attachment preview" />
              )}
              <label className="file-field">
                <span className="file-field-icon">
                  <Icon name={form.photo ? "image" : "upload"} size={18} />
                </span>
                <span className="file-field-copy">
                  <strong>{form.photo ? form.photo.name : "Attach a photo"}</strong>
                  <span>
                    {form.photo ? `${formatBytes(form.photo.size)} · ready to publish` : "JPG, PNG, GIF or WebP · max 2 MB"}
                  </span>
                </span>
                {form.photo && <span className="file-field-state">Attached</span>}
                <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={attachPhoto} />
              </label>
              {form.photo && (
                <button
                  type="button"
                  className="btn-secondary btn-sm notice-photo-remove"
                  onClick={() => setForm(current => ({ ...current, photo: null }))}
                >
                  Remove photo
                </button>
              )}
            </div>
            {error && <p className="form-alert">{error}</p>}
            <div className="form-actions">
              <button type="submit" disabled={busy}>
                {busy ? "Publishing..." : "Publish notice"}
              </button>
            </div>
          </form>
        </Section>
      </div>
    </>
  );
}

const REPORT_TYPES = {
  students: {
    label: "Student-wise attendance",
    hint: "Present, absent and percentage for every student.",
  },
  subjects: {
    label: "Subject-wise attendance",
    hint: "Attendance per subject and classroom.",
  },
  low: {
    label: "Low attendance list",
    hint: "Only students below the threshold you choose.",
  },
};

function subjectSummary(records) {
  const map = new Map();
  records.forEach(record => {
    const key = `${record.classroom_id}:${record.subject_id}`;
    const entry = map.get(key) || {
      id: key,
      subject: record.subject_name,
      classroom: record.classroom_name || "—",
      sessions: new Set(),
      total: 0,
      present: 0,
    };
    entry.total += 1;
    entry.sessions.add(record.date);
    if (record.present) entry.present += 1;
    map.set(key, entry);
  });
  return [...map.values()]
    .map(entry => ({
      ...entry,
      sessions: entry.sessions.size,
      absent: entry.total - entry.present,
      rate: percentOf(entry.present, entry.total),
    }))
    .sort((a, b) => a.classroom.localeCompare(b.classroom) || a.subject.localeCompare(b.subject));
}

export function ReportsDashboard({ data }) {
  const rooms = data.classrooms || [];
  const subjects = data.subjects || [];
  const [type, setType] = useState("students");
  const [classroomId, setClassroomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [threshold, setThreshold] = useState(80);
  const [report, setReport] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [reportError, setReportError] = useState("");

  async function generate(event) {
    event.preventDefault();
    if (from && to && from > to) {
      setReportError("The from date must be on or before the to date.");
      return;
    }
    setGenerating(true);
    setReportError("");
    try {
      const records = await api.getAttendance({
        from_date: from,
        to_date: to,
        classroom_id: classroomId,
        subject_id: subjectId,
      });
      const present = records.filter(record => record.present).length;
      const perStudent = studentSummary(records);
      const rows =
        type === "subjects"
          ? subjectSummary(records)
          : type === "low"
            ? perStudent.filter(row => row.rate < threshold)
            : perStudent;
      setReport({
        type,
        rows,
        classroom: rooms.find(room => String(room.id) === classroomId)?.name || "All classrooms",
        subject: subjects.find(subject => String(subject.id) === subjectId)?.name || "All subjects",
        from,
        to,
        threshold,
        records: records.length,
        students: perStudent.length,
        rate: percentOf(present, records.length),
        generatedAt: new Date().toLocaleString(),
      });
    } catch (error) {
      setReport(null);
      setReportError(error.message || "Could not generate the report.");
    } finally {
      setGenerating(false);
    }
  }

  const columns =
    report?.type === "subjects"
      ? [
          { key: "classroom", label: "Classroom" },
          { key: "subject", label: "Subject" },
          { key: "sessions", label: "Days taken" },
          { key: "present", label: "Present" },
          { key: "absent", label: "Absent" },
          { key: "rate", label: "Attendance %" },
        ]
      : [
          { key: "name", label: "Student" },
          { key: "classrooms", label: "Classroom" },
          { key: "total", label: "Classes" },
          { key: "present", label: "Present" },
          { key: "absent", label: "Absent" },
          { key: "rate", label: "Attendance %" },
        ];

  function exportCSV() {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCSV(`attendx-${report.type}-report-${stamp}.csv`, columns, report.rows);
  }

  return (
    <>
      <PageHeader
        title="Report Generator"
        subtitle="Build student-wise or subject-wise attendance reports for any period, then download them as CSV."
      />
      <div className="dashboard-columns report-columns">
        <Section title="Report configuration">
          <form className="form-box compact-form" onSubmit={generate}>
            <div className="field">
              <label htmlFor="report-type">Report type</label>
              <select id="report-type" value={type} onChange={event => setType(event.target.value)}>
                {Object.entries(REPORT_TYPES).map(([id, item]) => (
                  <option key={id} value={id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <span className="form-hint">{REPORT_TYPES[type].hint}</span>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="report-classroom">Classroom</label>
                <select id="report-classroom" value={classroomId} onChange={event => setClassroomId(event.target.value)}>
                  <option value="">All classrooms</option>
                  {rooms.map(room => (
                    <option key={room.id} value={room.id}>
                      {room.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="report-subject">Subject</label>
                <select id="report-subject" value={subjectId} onChange={event => setSubjectId(event.target.value)}>
                  <option value="">All subjects</option>
                  {subjects.map(subject => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="report-from">From</label>
                <input id="report-from" type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="report-to">To</label>
                <input id="report-to" type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} />
              </div>
            </div>
            {type === "low" && (
              <div className="field">
                <label htmlFor="report-threshold">Below (%)</label>
                <input
                  id="report-threshold"
                  type="number"
                  min="1"
                  max="100"
                  value={threshold}
                  onChange={event => setThreshold(Math.min(100, Math.max(1, Number(event.target.value) || 80)))}
                />
              </div>
            )}
            {reportError && <p className="form-alert">{reportError}</p>}
            <div className="form-actions">
              <button type="submit" disabled={generating}>
                {generating ? "Generating..." : "Generate report"}
              </button>
            </div>
          </form>
        </Section>
        <Section
          title="Report preview"
          action={
            report?.rows.length ? (
              <button type="button" className="btn-secondary btn-sm" onClick={exportCSV}>
                <Icon name="download" size={15} /> Download CSV
              </button>
            ) : null
          }
        >
          {report ? (
            <div className="report-preview">
              <div className="report-title">
                <Icon name="fileText" size={22} />
                <div>
                  <h4>
                    {REPORT_TYPES[report.type].label}
                    {report.type === "low" ? ` (below ${report.threshold}%)` : ""}
                  </h4>
                  <p>
                    {report.classroom} · {report.subject} · {report.from ? formatDate(report.from) : "All time"} to{" "}
                    {report.to ? formatDate(report.to) : "today"}
                  </p>
                </div>
              </div>
              <div className="report-metrics">
                <div>
                  <span>Records</span>
                  <strong>{report.records}</strong>
                </div>
                <div>
                  <span>Students</span>
                  <strong>{report.students}</strong>
                </div>
                <div>
                  <span>Overall rate</span>
                  <strong>{report.rate}%</strong>
                </div>
                <div>
                  <span>Rows</span>
                  <strong>{report.rows.length}</strong>
                </div>
              </div>
              <Directory
                rows={report.rows}
                columns={columns.map(column =>
                  column.key === "rate"
                    ? { ...column, render: row => <Chip tone={rateTone(row.rate)}>{row.rate}%</Chip> }
                    : column
                )}
                emptyTitle={report.type === "low" ? "Nobody is below the threshold" : "No attendance in this range"}
                emptyText={report.type === "low" ? "Every student is at or above it." : "Try a wider date range or fewer filters."}
              />
              <p className="report-stamp">Generated {report.generatedAt}</p>
            </div>
          ) : (
            <EmptyState icon="chart" title="No report generated" text="Choose a report type and filters, then generate a preview." />
          )}
        </Section>
      </div>
    </>
  );
}

const DASHBOARDS = {
  dashboard: DashboardOverview,
  teachers: props => <PeopleDashboard kind="teacher" {...props} />,
  students: props => <PeopleDashboard kind="student" {...props} />,
  "class-attendance": RegisterDashboard,
  "attendance-history": AttendanceHistoryDashboard,
  "attendance-reports": AttendanceReportsDashboard,
  subjects: SubjectsDashboard,
  notices: NoticesDashboard,
  reports: ReportsDashboard,
  profile: ProfileDashboard,
  settings: SettingsDashboard,
};

export default function ModuleDashboard({ id, ...props }) {
  const Dashboard = DASHBOARDS[id];
  if (!Dashboard) return null;
  return <Dashboard {...props} />;
}

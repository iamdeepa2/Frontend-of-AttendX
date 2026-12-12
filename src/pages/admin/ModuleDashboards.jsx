import { useMemo, useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import {
  DAYS,
  todayISO,
  formatDate,
  formatBytes,
  useLocalList,
} from "./adminUtils";
import {
  Section,
  PersonCell,
  Chip,
  Directory,
} from "./adminShared";
import AssignmentWorkspace from "./AssignmentWorkspace";
import DashboardOverview from "./DashboardOverview";
import {
  AttendanceHistoryDashboard,
  AttendanceReportsDashboard,
  ProfileDashboard,
  SettingsDashboard,
} from "./AdminPages";

export function TeachersDashboard({ data, onNavigate }) {
  const teachers = data.teachers || [];
  const classrooms = data.classrooms || [];
  const subjects = data.subjects || [];
  const assignments = classrooms.reduce((total, room) => total + (room.teacher_count || 0), 0);

  return (
    <>
      <PageHeader title="Teachers" subtitle="Teaching staff, their contacts and classroom coverage." />
      <div className="stat-grid">
        <StatCard icon="user" label="Teachers" value={teachers.length} />
        <StatCard icon="classroom" label="Classrooms" value={classrooms.length} tone="tone-slate" />
        <StatCard icon="book" label="Subjects" value={subjects.length} tone="tone-slate" />
        <StatCard icon="layers" label="Assignments" value={assignments} tone="tone-amber" />
      </div>
      <Section
        title="Teacher directory"
        action={<button type="button" onClick={() => onNavigate("classes")}>Open classes</button>}
      >
        <Directory
          rows={teachers}
          columns={[
            { key: "name", label: "Teacher", render: row => <PersonCell name={row.name} /> },
            { key: "email", label: "Email" },
            { key: "phone", label: "Phone", render: row => row.phone || "—" },
          ]}
          emptyTitle="No teachers yet"
          emptyText="Add teachers from a classroom to build your teaching directory."
        />
      </Section>
    </>
  );
}

export function StudentsDashboard({ data, onNavigate }) {
  const students = data.students || [];
  const classrooms = data.classrooms || [];
  const enrolments = classrooms.reduce((total, room) => total + (room.student_count || 0), 0);
  const average = classrooms.length ? Math.round(enrolments / classrooms.length) : 0;

  return (
    <>
      <PageHeader title="Students" subtitle="Student records, enrolment totals and class distribution." />
      <div className="stat-grid">
        <StatCard icon="users" label="Students" value={students.length} />
        <StatCard icon="classroom" label="Classrooms" value={classrooms.length} tone="tone-slate" />
        <StatCard icon="layers" label="Enrolments" value={enrolments} tone="tone-slate" />
        <StatCard icon="percent" label="Average class size" value={average} tone="tone-amber" />
      </div>
      <div className="dashboard-columns">
        <Section title="Student directory">
          <Directory
            rows={students}
            columns={[
              { key: "name", label: "Student", render: row => <PersonCell name={row.name} /> },
              { key: "email", label: "Email" },
              { key: "phone", label: "Phone", render: row => row.phone || "—" },
            ]}
            emptyTitle="No students yet"
            emptyText="Add students from a classroom to populate the student directory."
          />
        </Section>
        <Section
          title="Class membership"
          action={<button type="button" className="btn-secondary btn-sm" onClick={() => onNavigate("classes")}>Manage</button>}
        >
          {classrooms.length ? (
            <ul className="meter-list">
              {classrooms.map(room => (
                <li key={room.id}>
                  <div className="meter-row">
                    <span>{room.name}</span>
                    <strong>{room.student_count ?? 0}</strong>
                  </div>
                  <div className="meter-track">
                    <div
                      className="meter-fill"
                      style={{ width: `${Math.min(100, (room.student_count || 0) * 2)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No classrooms" text="Create a classroom to start enrolling students." />
          )}
        </Section>
      </div>
    </>
  );
}

export function ParentsDashboard({ data }) {
  const [parents, { add, remove }] = useLocalList("attendx_parents");
  const [form, setForm] = useState({ name: "", email: "", student: "" });
  const students = data.students || [];
  const linked = new Set(parents.map(parent => parent.student).filter(Boolean)).size;

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return;
    add({ name: form.name.trim(), email: form.email.trim(), student: form.student });
    setForm({ name: "", email: "", student: "" });
  }

  return (
    <>
      <PageHeader title="Parents" subtitle="Guardian directory and links to enrolled students." />
      <div className="stat-grid">
        <StatCard icon="userCheck" label="Parents" value={parents.length} />
        <StatCard icon="users" label="Linked students" value={linked} tone="tone-slate" />
        <StatCard icon="users" label="Students" value={students.length} tone="tone-slate" />
        <StatCard icon="alert" label="Unlinked" value={Math.max(0, students.length - linked)} tone="tone-amber" />
      </div>
      <div className="dashboard-columns">
        <Section title="Parent directory">
          <Directory
            rows={parents}
            columns={[
              { key: "name", label: "Parent", render: row => <PersonCell name={row.name} /> },
              { key: "email", label: "Email" },
              { key: "student", label: "Student", render: row => row.student || "—" },
              {
                key: "actions",
                label: "",
                className: "actions",
                render: row => (
                  <button type="button" className="btn-danger btn-sm" onClick={() => remove(row.id)}>
                    Remove
                  </button>
                ),
              },
            ]}
            emptyTitle="No parents linked"
            emptyText="Use the form to link a guardian to a student."
          />
        </Section>
        <Section title="Link a parent">
          <form className="form-box compact-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="parent-name">Parent name</label>
              <input
                id="parent-name"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Ramesh Sharma"
              />
            </div>
            <div className="field">
              <label htmlFor="parent-email">Email</label>
              <input
                id="parent-email"
                type="email"
                value={form.email}
                onChange={event => setForm({ ...form, email: event.target.value })}
                placeholder="parent@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="parent-student">Student</label>
              <select
                id="parent-student"
                value={form.student}
                onChange={event => setForm({ ...form, student: event.target.value })}
              >
                <option value="">Select a student</option>
                {students.map(student => (
                  <option key={student.id} value={student.name}>
                    {student.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-actions">
              <button type="submit">Add parent</button>
            </div>
          </form>
        </Section>
      </div>
    </>
  );
}

export function StaffDashboard() {
  const [staff, { add, remove }] = useLocalList("attendx_staff");
  const [form, setForm] = useState({ name: "", role: "Administration", email: "" });
  const roles = new Set(staff.map(person => person.role).filter(Boolean)).size;

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    add({ name: form.name.trim(), role: form.role, email: form.email.trim() });
    setForm({ name: "", role: "Administration", email: "" });
  }

  return (
    <>
      <PageHeader title="Staff" subtitle="Non-teaching team, roles and contact details." />
      <div className="stat-grid">
        <StatCard icon="shield" label="Staff" value={staff.length} />
        <StatCard icon="layers" label="Roles" value={roles} tone="tone-slate" />
        <StatCard icon="mail" label="With email" value={staff.filter(person => person.email).length} tone="tone-slate" />
        <StatCard icon="userCheck" label="Active" value={staff.length} tone="tone-amber" />
      </div>
      <div className="dashboard-columns">
        <Section title="Staff directory">
          <Directory
            rows={staff}
            columns={[
              { key: "name", label: "Name", render: row => <PersonCell name={row.name} /> },
              { key: "role", label: "Role", render: row => <Chip tone="tone-green">{row.role}</Chip> },
              { key: "email", label: "Email", render: row => row.email || "—" },
              {
                key: "actions",
                label: "",
                className: "actions",
                render: row => (
                  <button type="button" className="btn-danger btn-sm" onClick={() => remove(row.id)}>
                    Remove
                  </button>
                ),
              },
            ]}
            emptyTitle="No staff records"
            emptyText="Add administrative and support staff to this directory."
          />
        </Section>
        <Section title="Add staff member">
          <form className="form-box compact-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="staff-name">Full name</label>
              <input
                id="staff-name"
                value={form.name}
                onChange={event => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. Sita Karki"
              />
            </div>
            <div className="field">
              <label htmlFor="staff-role">Role</label>
              <select
                id="staff-role"
                value={form.role}
                onChange={event => setForm({ ...form, role: event.target.value })}
              >
                <option>Administration</option>
                <option>Accounts</option>
                <option>Library</option>
                <option>Transport</option>
                <option>Support</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="staff-email">Email</label>
              <input
                id="staff-email"
                type="email"
                value={form.email}
                onChange={event => setForm({ ...form, email: event.target.value })}
                placeholder="staff@example.com"
              />
            </div>
            <div className="form-actions">
              <button type="submit">Add staff</button>
            </div>
          </form>
        </Section>
      </div>
    </>
  );
}

export function ClassAttendanceDashboard({ data }) {
  const [date, setDate] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const attendance = useAsync(
    () =>
      api.getAttendance({
        date,
        classroom_id: classroomId,
        subject_id: subjectId,
        teacher_id: teacherId,
      }),
    [date, classroomId, subjectId, teacherId]
  );
  const rooms = data.classrooms || [];
  const subjects = data.subjects || [];
  const teachers = data.teachers || [];
  const records = attendance.data || [];
  const present = records.filter(record => record.present).length;
  const rate = records.length ? Math.round((present / records.length) * 100) : 0;
  const hasFilters = Boolean(date || classroomId || subjectId || teacherId);
  const loading = attendance.loading && !attendance.data;

  return (
    <>
      <PageHeader title="Class Attendance" subtitle="Filter the live attendance register by date, classroom, subject or teacher." />
      <div className="stat-grid">
        <StatCard icon="clipboard" label="Records" value={loading ? "—" : records.length} />
        <StatCard icon="userCheck" label="Present" value={loading ? "—" : present} tone="tone-green" />
        <StatCard icon="alert" label="Absent" value={loading ? "—" : records.length - present} tone="tone-amber" />
        <StatCard icon="percent" label="Attendance rate" value={loading ? "—" : `${rate}%`} tone="tone-slate" />
      </div>
      <Section title="Attendance register">
        <div className="field-row" style={{ marginBottom: 16 }}>
          <div className="field">
            <label htmlFor="register-date">Date</label>
            <input
              id="register-date"
              type="date"
              value={date}
              onChange={event => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="register-classroom">Classroom</label>
            <select
              id="register-classroom"
              value={classroomId}
              onChange={event => setClassroomId(event.target.value)}
            >
              <option value="">All classrooms</option>
              {rooms.map(room => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="register-subject">Subject</label>
            <select
              id="register-subject"
              value={subjectId}
              onChange={event => setSubjectId(event.target.value)}
            >
              <option value="">All subjects</option>
              {subjects.map(subject => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="register-teacher">Teacher</label>
            <select
              id="register-teacher"
              value={teacherId}
              onChange={event => setTeacherId(event.target.value)}
            >
              <option value="">All teachers</option>
              {teachers.map(teacher => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {hasFilters && (
          <div className="form-actions" style={{ marginTop: 0, marginBottom: 16 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setDate("");
                setClassroomId("");
                setSubjectId("");
                setTeacherId("");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        {loading ? (
          <LoadingState label="Loading attendance..." />
        ) : (
          <Directory
            rows={records}
            columns={[
              { key: "student_name", label: "Student", render: row => <PersonCell name={row.student_name} /> },
              { key: "roll_no", label: "Roll no", render: row => row.roll_no || "—" },
              { key: "subject_name", label: "Subject" },
              { key: "classroom_name", label: "Classroom", render: row => row.classroom_name || "—" },
              { key: "date", label: "Date", render: row => formatDate(row.date) },
              {
                key: "present",
                label: "Status",
                render: row => (
                  <Chip tone={row.present ? "tone-green" : "tone-red"}>
                    {row.present ? "Present" : "Absent"}
                  </Chip>
                ),
              },
            ]}
            emptyTitle="No attendance records"
            emptyText={
              attendance.error ||
              "No attendance matches these filters. Clear the filters to see all records."
            }
          />
        )}
      </Section>
    </>
  );
}

export function TeacherAssignmentDashboard({ data }) {
  return <AssignmentWorkspace data={data} />;
}

export function SubjectsDashboard({ data, onSubjectsChanged }) {
  const subjects = data.subjects || [];
  const rooms = data.classrooms || [];
  const details = useAsync(
    () => Promise.all(rooms.map(room => api.getClassroom(room.id))),
    [data.classrooms]
  );
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const usage = useMemo(() => {
    const map = new Map();
    (details.data || []).forEach(room => {
      (room.subjects || []).forEach(subject => {
        const entry = map.get(subject.name) || { classes: 0, teachers: 0 };
        entry.classes += 1;
        map.set(subject.name, entry);
      });
      (room.teachers || []).forEach(teacher => {
        (teacher.subjects || []).forEach(subject => {
          const entry = map.get(subject.name) || { classes: 0, teachers: 0 };
          entry.teachers += 1;
          map.set(subject.name, entry);
        });
      });
    });
    return map;
  }, [details.data]);
  const used = subjects.filter(subject => usage.get(subject.name)?.classes).length;

  async function submit(event) {
    event.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await api.createSubject(name.trim());
      setName("");
      details.reload();
      onSubjectsChanged?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Subjects" subtitle="Subject catalogue and how widely each subject is taught." />
      <div className="stat-grid">
        <StatCard icon="book" label="Subjects" value={subjects.length} />
        <StatCard icon="classroom" label="In use" value={used} tone="tone-green" />
        <StatCard icon="alert" label="Unused" value={subjects.length - used} tone="tone-amber" />
        <StatCard icon="layers" label="Class links" value={Array.from(usage.values()).reduce((sum, item) => sum + item.classes, 0)} tone="tone-slate" />
      </div>
      <FormRow title="Add a subject" onSubmit={submit}>
        <input
          value={name}
          onChange={event => setName(event.target.value)}
          placeholder="e.g. Operating Systems"
          aria-label="Subject name"
        />
        <button type="submit" disabled={saving}>
          {saving ? "Adding..." : "Add subject"}
        </button>
      </FormRow>
      <Section title="Subject catalogue">
        {details.loading && !details.data ? (
          <LoadingState label="Loading subject usage..." />
        ) : (
          <Directory
            rows={subjects.map(subject => ({
              ...subject,
              classes: usage.get(subject.name)?.classes || 0,
              teachers: usage.get(subject.name)?.teachers || 0,
            }))}
            columns={[
              { key: "name", label: "Subject" },
              { key: "classes", label: "Classrooms", render: row => row.classes },
              { key: "teachers", label: "Teacher assignments", render: row => row.teachers },
              {
                key: "status",
                label: "Status",
                render: row => (
                  <Chip tone={row.classes ? "tone-green" : "tone-slate"}>
                    {row.classes ? "Active" : "Unused"}
                  </Chip>
                ),
              },
            ]}
            emptyTitle="No subjects yet"
            emptyText="Add your first subject above, then attach it to a classroom."
          />
        )}
      </Section>
    </>
  );
}

function FormRow({ title, onSubmit, children }) {
  return (
    <form className="inline-add-bar" onSubmit={onSubmit}>
      <span className="inline-add-title">{title}</span>
      {children}
    </form>
  );
}

export function DepartmentsDashboard() {
  const [departments, { add, remove }] = useLocalList("attendx_departments");
  const [form, setForm] = useState({ name: "", head: "" });

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    add({ name: form.name.trim(), head: form.head.trim() });
    setForm({ name: "", head: "" });
  }

  return (
    <>
      <PageHeader title="Departments" subtitle="Academic departments and the people leading them." />
      <div className="stat-grid">
        <StatCard icon="building" label="Departments" value={departments.length} />
        <StatCard icon="userCheck" label="Heads assigned" value={departments.filter(item => item.head).length} tone="tone-slate" />
        <StatCard icon="layers" label="Coverage" value={`${departments.length ? 100 : 0}%`} tone="tone-green" />
        <StatCard icon="alert" label="Unassigned heads" value={departments.filter(item => !item.head).length} tone="tone-amber" />
      </div>
      <FormRow title="New department" onSubmit={submit}>
        <input
          value={form.name}
          onChange={event => setForm({ ...form, name: event.target.value })}
          placeholder="Department name"
          aria-label="Department name"
        />
        <input
          value={form.head}
          onChange={event => setForm({ ...form, head: event.target.value })}
          placeholder="Head of department"
          aria-label="Head of department"
        />
        <button type="submit">Add department</button>
      </FormRow>
      <Section title="Department board">
        {departments.length ? (
          <div className="card-grid">
            {departments.map(department => (
              <article className="entity-card" key={department.id}>
                <div className="entity-icon">
                  <Icon name="building" size={20} />
                </div>
                <div className="entity-body">
                  <h4>{department.name}</h4>
                  <p>{department.head || "Head not assigned"}</p>
                </div>
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  onClick={() => remove(department.id)}
                >
                  Remove
                </button>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="building"
            title="No departments yet"
            text="Create departments to organise subjects and teaching teams."
          />
        )}
      </Section>
    </>
  );
}

export function SessionsDashboard() {
  const [sessions, { add, remove }] = useLocalList("attendx_sessions");
  const [form, setForm] = useState({ name: "", start: "", end: "" });
  const today = todayISO();
  const statusOf = session => {
    if (session.start && session.start > today) return "Upcoming";
    if (session.end && session.end < today) return "Completed";
    return "Active";
  };

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    add({ name: form.name.trim(), start: form.start, end: form.end });
    setForm({ name: "", start: "", end: "" });
  }

  return (
    <>
      <PageHeader title="Academic Sessions" subtitle="Session timeline from enrolment through completion." />
      <div className="stat-grid">
        <StatCard icon="calendar" label="Sessions" value={sessions.length} />
        <StatCard icon="clock" label="Active" value={sessions.filter(item => statusOf(item) === "Active").length} tone="tone-green" />
        <StatCard icon="arrowRight" label="Upcoming" value={sessions.filter(item => statusOf(item) === "Upcoming").length} tone="tone-slate" />
        <StatCard icon="award" label="Completed" value={sessions.filter(item => statusOf(item) === "Completed").length} tone="tone-amber" />
      </div>
      <FormRow title="New session" onSubmit={submit}>
        <input
          value={form.name}
          onChange={event => setForm({ ...form, name: event.target.value })}
          placeholder="e.g. 2026-27"
          aria-label="Session name"
        />
        <input
          type="date"
          value={form.start}
          onChange={event => setForm({ ...form, start: event.target.value })}
          aria-label="Start date"
        />
        <input
          type="date"
          value={form.end}
          onChange={event => setForm({ ...form, end: event.target.value })}
          aria-label="End date"
        />
        <button type="submit">Add session</button>
      </FormRow>
      <Section title="Session timeline">
        {sessions.length ? (
          <ol className="timeline">
            {sessions.map(session => {
              const status = statusOf(session);
              return (
                <li className="timeline-item" key={session.id}>
                  <span className="timeline-dot" />
                  <div className="timeline-card">
                    <div className="timeline-head">
                      <h4>{session.name}</h4>
                      <Chip tone={status === "Active" ? "tone-green" : status === "Upcoming" ? "tone-slate" : "tone-amber"}>
                        {status}
                      </Chip>
                    </div>
                    <p>
                      {formatDate(session.start)} — {formatDate(session.end)}
                    </p>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => remove(session.id)}>
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        ) : (
          <EmptyState
            icon="calendar"
            title="No academic sessions"
            text="Create a session to group classes, exams and attendance by academic year."
          />
        )}
      </Section>
    </>
  );
}

export function TimetablesDashboard({ data }) {
  const [entries, { add, remove }] = useLocalList("attendx_timetables");
  const rooms = data.classrooms || [];
  const subjects = data.subjects || [];
  const [form, setForm] = useState({ classroom: "", day: "Monday", time: "09:00", subject: "" });
  const days = DAYS.filter(day => entries.some(entry => entry.day === day) || DAYS.includes(day));

  function submit(event) {
    event.preventDefault();
    if (!form.classroom || !form.subject) return;
    add({ ...form });
    setForm({ ...form, subject: "" });
  }

  return (
    <>
      <PageHeader title="Timetables" subtitle="Weekly period plan for every classroom." />
      <div className="stat-grid">
        <StatCard icon="clock" label="Periods" value={entries.length} />
        <StatCard icon="calendar" label="Days used" value={new Set(entries.map(entry => entry.day)).size} />
        <StatCard icon="classroom" label="Classrooms" value={new Set(entries.map(entry => entry.classroom)).size} tone="tone-slate" />
        <StatCard icon="book" label="Subjects" value={new Set(entries.map(entry => entry.subject)).size} tone="tone-amber" />
      </div>
      <FormRow title="Add period" onSubmit={submit}>
        <select
          value={form.classroom}
          onChange={event => setForm({ ...form, classroom: event.target.value })}
          aria-label="Classroom"
        >
          <option value="">Classroom</option>
          {rooms.map(room => (
            <option key={room.id} value={room.name}>{room.name}</option>
          ))}
        </select>
        <select value={form.day} onChange={event => setForm({ ...form, day: event.target.value })} aria-label="Day">
          {DAYS.map(day => <option key={day} value={day}>{day}</option>)}
        </select>
        <input
          type="time"
          value={form.time}
          onChange={event => setForm({ ...form, time: event.target.value })}
          aria-label="Start time"
        />
        <select
          value={form.subject}
          onChange={event => setForm({ ...form, subject: event.target.value })}
          aria-label="Subject"
        >
          <option value="">Subject</option>
          {subjects.map(subject => (
            <option key={subject.id} value={subject.name}>{subject.name}</option>
          ))}
        </select>
        <button type="submit">Add period</button>
      </FormRow>
      <Section title="Weekly board">
        <div className="week-board">
          {days.map(day => (
            <div className="week-column" key={day}>
              <h4>{day}</h4>
              {entries.filter(entry => entry.day === day).length ? (
                entries
                  .filter(entry => entry.day === day)
                  .sort((a, b) => a.time.localeCompare(b.time))
                  .map(entry => (
                    <div className="period-card" key={entry.id}>
                      <div className="period-time">{entry.time}</div>
                      <strong>{entry.subject}</strong>
                      <span>{entry.classroom}</span>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => remove(entry.id)}>
                        Remove
                      </button>
                    </div>
                  ))
              ) : (
                <p className="week-empty">No periods</p>
              )}
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}

export function ExamsDashboard() {
  const [exams, { add, remove }] = useLocalList("attendx_exams");
  const [form, setForm] = useState({ name: "", classroom: "", date: "", type: "Midterm" });
  const today = todayISO();

  function submit(event) {
    event.preventDefault();
    if (!form.name.trim()) return;
    add({ ...form, name: form.name.trim() });
    setForm({ name: "", classroom: "", date: "", type: "Midterm" });
  }

  return (
    <>
      <PageHeader title="Exams" subtitle="Examination schedule and completion status." />
      <div className="stat-grid">
        <StatCard icon="fileText" label="Exams" value={exams.length} />
        <StatCard icon="clock" label="Upcoming" value={exams.filter(exam => !exam.date || exam.date >= today).length} tone="tone-slate" />
        <StatCard icon="award" label="Completed" value={exams.filter(exam => exam.date && exam.date < today).length} tone="tone-green" />
        <StatCard icon="layers" label="Types" value={new Set(exams.map(exam => exam.type)).size} tone="tone-amber" />
      </div>
      <FormRow title="Schedule exam" onSubmit={submit}>
        <input
          value={form.name}
          onChange={event => setForm({ ...form, name: event.target.value })}
          placeholder="Exam name"
          aria-label="Exam name"
        />
        <input
          value={form.classroom}
          onChange={event => setForm({ ...form, classroom: event.target.value })}
          placeholder="Classroom"
          aria-label="Classroom"
        />
        <input
          type="date"
          value={form.date}
          onChange={event => setForm({ ...form, date: event.target.value })}
          aria-label="Exam date"
        />
        <select value={form.type} onChange={event => setForm({ ...form, type: event.target.value })} aria-label="Exam type">
          <option>Midterm</option>
          <option>Preboard</option>
          <option>Board</option>
        </select>
        <button type="submit">Add exam</button>
      </FormRow>
      <Section title="Exam schedule">
        <Directory
          rows={[...exams].sort((a, b) => (a.date || "").localeCompare(b.date || ""))}
          columns={[
            { key: "name", label: "Exam" },
            { key: "classroom", label: "Classroom", render: row => row.classroom || "—" },
            { key: "type", label: "Type", render: row => <Chip tone="tone-slate">{row.type}</Chip> },
            { key: "date", label: "Date", render: row => formatDate(row.date) },
            {
              key: "status",
              label: "Status",
              render: row => (
                <Chip tone={row.date && row.date < today ? "tone-amber" : "tone-green"}>
                  {row.date && row.date < today ? "Completed" : "Upcoming"}
                </Chip>
              ),
            },
            {
              key: "actions",
              label: "",
              className: "actions",
              render: row => (
                <button type="button" className="btn-danger btn-sm" onClick={() => remove(row.id)}>
                  Remove
                </button>
              ),
            },
          ]}
          emptyTitle="No exams scheduled"
          emptyText="Schedule an exam above to build the examination calendar."
        />
      </Section>
    </>
  );
}

const MAX_NOTICE_PHOTO = 2 * 1024 * 1024;
const EMPTY_NOTICE_FORM = { title: "", audience: "Everyone", message: "", photo: null };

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
        photo: {
          name: file.name,
          size: file.size,
          type: file.type,
          dataUrl: reader.result,
        },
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
      noticesQuery.reload();
    } catch (err) {
      setError(err.message || "Could not update the notice.");
    }
  }

  async function removeNotice(notice) {
    if (!confirm(`Delete "${notice.title}"?`)) return;
    try {
      await api.deleteNotice(notice.id);
      noticesQuery.reload();
    } catch (err) {
      setError(err.message || "Could not delete the notice.");
    }
  }

  return (
    <>
      <PageHeader title="Notices" subtitle="Publish photo announcements and written updates for students, parents and staff." />
      <div className="stat-grid">
        <StatCard icon="megaphone" label="Notices" value={notices.length} />
        <StatCard icon="eye" label="Published" value={notices.filter(notice => notice.published).length} tone="tone-green" />
        <StatCard icon="eyeOff" label="Hidden" value={notices.filter(notice => !notice.published).length} tone="tone-amber" />
        <StatCard icon="users" label="Audiences" value={new Set(notices.map(notice => notice.audience)).size} tone="tone-slate" />
      </div>
      <div className="dashboard-columns">
        <Section title="Notice board">
          {noticesQuery.loading && !noticesQuery.data ? (
            <LoadingState label="Loading notices..." />
          ) : notices.length ? (
            <div className="notice-feed">
              {notices.map(notice => (
                <article className="notice-card" key={notice.id}>
                  <div className="notice-head">
                    <h4>{notice.title}</h4>
                    <Chip tone={notice.published ? "tone-green" : "tone-slate"}>
                      {notice.published ? "Published" : "Hidden"}
                    </Chip>
                  </div>
                  {notice.photo && (
                    <a
                      className="notice-photo"
                      href={notice.photo}
                      target="_blank"
                      rel="noreferrer"
                      title="Open attached photo"
                    >
                      <img
                        src={notice.photo}
                        alt="Notice attachment"
                        loading="lazy"
                      />
                    </a>
                  )}
                  {notice.message && <p>{notice.message}</p>}
                  <div className="notice-meta">
                    <span>{notice.audience}</span>
                    <span>{formatDate(notice.date)}</span>
                    {notice.photo && <span>Photo attached</span>}
                  </div>
                  <div className="notice-actions">
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => togglePublished(notice)}
                    >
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
            <EmptyState
              icon="megaphone"
              title="No notices yet"
              text="Publish your first announcement to keep everyone informed."
            />
          )}
        </Section>
        <Section title="Write a notice">
          <form className="form-box compact-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="notice-title">Title</label>
              <input
                id="notice-title"
                value={form.title}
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
                <option>Everyone</option>
                <option>Students</option>
                <option>Parents</option>
                <option>Teachers</option>
                <option>Staff</option>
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
                <img
                  className="notice-photo-thumb"
                  src={form.photo.dataUrl}
                  alt="Selected notice attachment preview"
                />
              )}
              <label className="file-field">
                <span className="file-field-icon">
                  <Icon name={form.photo ? "image" : "upload"} size={18} />
                </span>
                <span className="file-field-copy">
                  <strong>{form.photo ? form.photo.name : "Attach a photo"}</strong>
                  <span>
                    {form.photo
                      ? `${formatBytes(form.photo.size)} · ready to publish`
                      : "JPG, PNG, GIF or WebP · max 2 MB"}
                  </span>
                </span>
                {form.photo && <span className="file-field-state">Attached</span>}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp"
                  onChange={attachPhoto}
                />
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
              <button type="submit" disabled={busy}>{busy ? "Publishing..." : "Publish notice"}</button>
            </div>
          </form>
        </Section>
      </div>
    </>
  );
}

export function ReportsDashboard({ data }) {
  const attendance = useAsync(() => api.getAttendance(), []);
  const rooms = data.classrooms || [];
  const [type, setType] = useState("attendance");
  const [classroomId, setClassroomId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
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
      const records =
        type === "attendance"
          ? await api.getAttendance({
              from_date: from,
              to_date: to,
              classroom_id: classroomId,
            })
          : (attendance.data || []).filter(record => {
              if (classroomId && String(record.classroom_id) !== classroomId) return false;
              if (from && record.date < from) return false;
              if (to && record.date > to) return false;
              return true;
            });
      const present = records.filter(record => record.present).length;
      setReport({
        type,
        classroom: rooms.find(room => String(room.id) === classroomId)?.name || "All classrooms",
        from,
        to,
        records: records.length,
        present,
        absent: records.length - present,
        rate: records.length ? Math.round((present / records.length) * 100) : 0,
        students: (data.students || []).length,
        teachers: (data.teachers || []).length,
        subjects: (data.subjects || []).length,
        generatedAt: new Date().toLocaleString(),
      });
    } catch (error) {
      setReport(null);
      setReportError(error.message || "Could not generate the report.");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <PageHeader title="Report Generator" subtitle="Build attendance and roster reports for any classroom." />
      <div className="stat-grid">
        <StatCard icon="chart" label="Report templates" value={4} />
        <StatCard icon="clipboard" label="Attendance records" value={(attendance.data || []).length} tone="tone-slate" />
        <StatCard icon="classroom" label="Classrooms" value={rooms.length} tone="tone-slate" />
        <StatCard icon="clock" label="Generated" value={report ? "1" : "0"} tone="tone-amber" />
      </div>
      <div className="dashboard-columns">
        <Section title="Report configuration">
          <form className="form-box compact-form" onSubmit={generate}>
            <div className="field">
              <label htmlFor="report-type">Report type</label>
              <select id="report-type" value={type} onChange={event => setType(event.target.value)}>
                <option value="attendance">Attendance summary</option>
                <option value="students">Student roster</option>
                <option value="teachers">Teacher roster</option>
                <option value="subjects">Subject allocation</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="report-classroom">Classroom</label>
              <select
                id="report-classroom"
                value={classroomId}
                onChange={event => setClassroomId(event.target.value)}
              >
                <option value="">All classrooms</option>
                {rooms.map(room => (
                  <option key={room.id} value={room.id}>{room.name}</option>
                ))}
              </select>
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
            {reportError && (
              <p className="panel-sub" style={{ color: "#b42318", marginTop: 0 }}>
                {reportError}
              </p>
            )}
            <div className="form-actions">
              <button type="submit" disabled={generating}>
                {generating ? "Generating..." : "Generate report"}
              </button>
            </div>
          </form>
        </Section>
        <Section title="Report preview">
          {report ? (
            <div className="report-preview">
              <div className="report-title">
                <Icon name="fileText" size={22} />
                <div>
                  <h4>{report.type === "attendance" ? "Attendance summary" : report.type === "students" ? "Student roster" : report.type === "teachers" ? "Teacher roster" : "Subject allocation"}</h4>
                  <p>{report.classroom} · {report.from ? formatDate(report.from) : "Start"} to {report.to ? formatDate(report.to) : "Today"}</p>
                </div>
              </div>
              <div className="report-metrics">
                {report.type === "attendance" ? (
                  <>
                    <div><span>Records</span><strong>{report.records}</strong></div>
                    <div><span>Present</span><strong>{report.present}</strong></div>
                    <div><span>Absent</span><strong>{report.absent}</strong></div>
                    <div><span>Rate</span><strong>{report.rate}%</strong></div>
                  </>
                ) : report.type === "students" ? (
                  <>
                    <div><span>Students</span><strong>{report.students}</strong></div>
                    <div><span>Classroom</span><strong>{report.classroom}</strong></div>
                  </>
                ) : report.type === "teachers" ? (
                  <>
                    <div><span>Teachers</span><strong>{report.teachers}</strong></div>
                    <div><span>Classroom</span><strong>{report.classroom}</strong></div>
                  </>
                ) : (
                  <>
                    <div><span>Subjects</span><strong>{report.subjects}</strong></div>
                    <div><span>Classroom</span><strong>{report.classroom}</strong></div>
                  </>
                )}
              </div>
              <p className="report-stamp">Generated {report.generatedAt}</p>
            </div>
          ) : (
            <EmptyState
              icon="chart"
              title="No report generated"
              text="Choose a report type and date range, then generate a preview."
            />
          )}
        </Section>
      </div>
    </>
  );
}

const DASHBOARDS = {
  dashboard: DashboardOverview,
  teachers: TeachersDashboard,
  students: StudentsDashboard,
  parents: ParentsDashboard,
  staff: StaffDashboard,
  "class-attendance": ClassAttendanceDashboard,
  "attendance-history": AttendanceHistoryDashboard,
  "attendance-reports": AttendanceReportsDashboard,
  "teacher-assignment": TeacherAssignmentDashboard,
  departments: DepartmentsDashboard,
  subjects: SubjectsDashboard,
  "academic-sessions": SessionsDashboard,
  timetables: TimetablesDashboard,
  exams: ExamsDashboard,
  notices: NoticesDashboard,
  reports: ReportsDashboard,
  profile: ProfileDashboard,
  settings: SettingsDashboard,
};

export default function ModuleDashboard({
  id,
  data,
  loading,
  onNavigate,
  onSubjectsChanged,
  user,
  onLogout,
}) {
  const Dashboard = DASHBOARDS[id];
  if (!Dashboard) return null;
  return (
    <Dashboard
      data={data}
      loading={loading}
      user={user}
      onLogout={onLogout}
      onNavigate={onNavigate}
      onSubjectsChanged={onSubjectsChanged}
    />
  );
}

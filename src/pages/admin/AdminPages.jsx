import { useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, LoadingState } from "../../components/ui";
import { initialsOf, downloadCSV, rateTone } from "../../lib/helpers";
import ChangePassword from "../../components/ChangePassword";
import EditContact from "../../components/EditContact";
import { RateBars, TrendChart } from "../../components/Charts";
import { dailyTrend, ratesBy } from "../../lib/helpers";
import { formatDate } from "./adminUtils";
import { Section, PersonCell, Chip, Directory } from "./adminShared";

export function AttendanceHistoryDashboard({ data }) {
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
  const students = new Set(records.map(record => record.student_id)).size;
  const rate = records.length ? Math.round((present / records.length) * 100) : 0;
  const hasFilters = Boolean(date || classroomId || subjectId || teacherId);
  const loading = attendance.loading && !attendance.data;

  return (
    <>
      <PageHeader
        title="Attendance History"
        subtitle="Filter every attendance record by date, classroom, subject or teacher."
      />
      <div className="stat-grid">
        <StatCard
          icon="clipboard"
          label="Records"
          value={loading ? "—" : records.length}
          tone="tone-purple"
        />
        <StatCard
          icon="users"
          label="Students"
          value={loading ? "—" : students}
          tone="tone-blue"
        />
        <StatCard
          icon="userCheck"
          label="Present"
          value={loading ? "—" : present}
          tone="tone-green"
        />
        <StatCard
          icon="alert"
          label="Absent"
          value={loading ? "—" : records.length - present}
          tone="tone-orange"
        />
        <StatCard
          icon="percent"
          label="Attendance Rate"
          value={loading ? "—" : `${rate}%`}
          tone="tone-purple"
        />
      </div>
      <Section
        title="Attendance records"
        action={
          records.length ? (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() =>
                downloadCSV(
                  "attendx-attendance-history.csv",
                  [
                    { key: "date", label: "Date" },
                    { key: "student_name", label: "Student" },
                    { key: "classroom_name", label: "Classroom" },
                    { key: "subject_name", label: "Subject" },
                    { key: "teacher_name", label: "Marked by" },
                    { key: "status", label: "Status" },
                  ],
                  records.map(row => ({ ...row, status: row.present ? "Present" : "Absent" }))
                )
              }
            >
              <Icon name="download" size={15} /> Export CSV
            </button>
          ) : null
        }
      >
        <div className="field-row" style={{ marginBottom: 16 }}>
          <div className="field">
            <label htmlFor="history-date">Date</label>
            <input
              id="history-date"
              type="date"
              value={date}
              onChange={event => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="history-classroom">Classroom</label>
            <select
              id="history-classroom"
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
            <label htmlFor="history-subject">Subject</label>
            <select
              id="history-subject"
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
            <label htmlFor="history-teacher">Teacher</label>
            <select
              id="history-teacher"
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
          <LoadingState label="Loading attendance history..." />
        ) : (
          <Directory
            rows={records}
            columns={[
              { key: "date", label: "Date", render: row => formatDate(row.date) },
              {
                key: "student_name",
                label: "Student",
                render: row => <PersonCell name={row.student_name} />,
              },
              { key: "subject_name", label: "Subject" },
              {
                key: "classroom_name",
                label: "Classroom",
                render: row => row.classroom_name || "—",
              },
              {
                key: "teacher_name",
                label: "Marked by",
                render: row => row.teacher_name || "—",
              },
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

export function AttendanceReportsDashboard({ data, onNavigate }) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [classroomId, setClassroomId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const attendance = useAsync(
    () =>
      api.getAttendance({
        from_date: fromDate,
        to_date: toDate,
        classroom_id: classroomId,
        subject_id: subjectId,
        teacher_id: teacherId,
      }),
    [fromDate, toDate, classroomId, subjectId, teacherId]
  );
  const rooms = data.classrooms || [];
  const subjects = data.subjects || [];
  const teachers = data.teachers || [];
  const records = attendance.data || [];
  const present = records.filter(record => record.present).length;
  const absent = records.length - present;
  const students = new Set(records.map(record => record.student_id)).size;
  const hasFilters = Boolean(
    fromDate || toDate || classroomId || subjectId || teacherId
  );
  const loading = attendance.loading && !attendance.data;
  const rangeInvalid = Boolean(fromDate && toDate && fromDate > toDate);

  const byClassroom = new Map();
  records.forEach(record => {
    const key = record.classroom_id ?? "unassigned";
    const entry =
      byClassroom.get(key) || {
        id: key,
        classroom: record.classroom_name || "Unassigned",
        total: 0,
        present: 0,
        students: new Set(),
      };
    entry.total += 1;
    entry.students.add(record.student_id);
    if (record.present) entry.present += 1;
    byClassroom.set(key, entry);
  });

  const rows = Array.from(byClassroom.values())
    .map(entry => ({
      ...entry,
      students: entry.students.size,
      absent: entry.total - entry.present,
      rate: entry.total ? Math.round((entry.present / entry.total) * 100) : 0,
    }))
    .sort((left, right) => left.classroom.localeCompare(right.classroom));

  return (
    <>
      <PageHeader
        title="Attendance Reports"
        subtitle="Filter attendance by date range, classroom, subject or teacher."
        actions={
          <button type="button" onClick={() => onNavigate?.("reports")}>
            <Icon name="chart" size={16} /> Open report generator
          </button>
        }
      />
      <div className="stat-grid">
        <StatCard
          icon="clipboard"
          label="Total Records"
          value={loading ? "—" : records.length}
          tone="tone-blue"
        />
        <StatCard
          icon="users"
          label="Total Students"
          value={loading ? "—" : students}
          tone="tone-purple"
        />
        <StatCard
          icon="userCheck"
          label="Present"
          value={loading ? "—" : present}
          tone="tone-green"
        />
        <StatCard
          icon="alert"
          label="Absent"
          value={loading ? "—" : absent}
          tone="tone-orange"
        />
        <StatCard
          icon="percent"
          label="Overall Rate"
          value={
            loading
              ? "—"
              : `${records.length ? Math.round((present / records.length) * 100) : 0}%`
          }
          tone="tone-purple"
        />
      </div>
      <Section title="Report filters">
        <div className="field-row" style={{ marginBottom: 16 }}>
          <div className="field">
            <label htmlFor="report-from">From date</label>
            <input
              id="report-from"
              type="date"
              value={fromDate}
              max={toDate || undefined}
              onChange={event => setFromDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="report-to">To date</label>
            <input
              id="report-to"
              type="date"
              value={toDate}
              min={fromDate || undefined}
              onChange={event => setToDate(event.target.value)}
            />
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
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="report-subject">Subject</label>
            <select
              id="report-subject"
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
            <label htmlFor="report-teacher">Teacher</label>
            <select
              id="report-teacher"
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
        {rangeInvalid && (
          <p className="panel-sub" style={{ color: "#b42318", marginTop: 0 }}>
            The from date must be on or before the to date.
          </p>
        )}
        {hasFilters && (
          <div className="form-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                setFromDate("");
                setToDate("");
                setClassroomId("");
                setSubjectId("");
                setTeacherId("");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </Section>
      {!loading && !rangeInvalid && (
        <div className="charts-grid">
          <Section title="Daily attendance rate">
            <TrendChart points={dailyTrend(records, 31)} emptyText="No attendance matches these filters." />
          </Section>
          <Section title="By subject">
            <RateBars
              rows={ratesBy(records, "subject_id", "subject_name")}
              emptyText="No attendance matches these filters."
            />
          </Section>
        </div>
      )}
      <Section
        title="Classroom attendance summary"
        action={
          rows.length ? (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() =>
                downloadCSV(
                  "attendx-classroom-summary.csv",
                  [
                    { key: "classroom", label: "Classroom" },
                    { key: "students", label: "Students" },
                    { key: "total", label: "Records" },
                    { key: "present", label: "Present" },
                    { key: "absent", label: "Absent" },
                    { key: "rate", label: "Attendance %" },
                  ],
                  rows
                )
              }
            >
              <Icon name="download" size={15} /> Export CSV
            </button>
          ) : null
        }
      >
        {loading ? (
          <LoadingState label="Building attendance summary..." />
        ) : (
          <Directory
            rows={rows}
            columns={[
              { key: "classroom", label: "Classroom" },
              { key: "students", label: "Students" },
              { key: "total", label: "Records" },
              { key: "present", label: "Present" },
              { key: "absent", label: "Absent" },
              {
                key: "rate",
                label: "Attendance",
                render: row => (
                  <Chip tone={rateTone(row.rate)}>{row.rate}%</Chip>
                ),
              },
            ]}
            emptyTitle="No attendance to report"
            emptyText={
              attendance.error ||
              "No attendance matches these filters. Clear the filters to see the full report."
            }
          />
        )}
      </Section>
    </>
  );
}

export function ProfileDashboard({ user, onNavigate, onLogout, onUserUpdate }) {
  return (
    <>
      <PageHeader title="Profile" subtitle="Your AttendX administrator account." />
      <div className="profile-grid">
        <section className="panel profile-hero">
          <div className="profile-avatar-large">{initialsOf(user?.name)}</div>
          <h3>{user?.name}</h3>
          <span className="chip tone-blue">Administrator</span>
          <p>Signed in to the AttendX Attendance Management System.</p>
        </section>
        <Section title="Account details">
          <dl className="detail-list">
            <div>
              <dt>Name</dt>
              <dd>{user?.name}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email || "—"}</dd>
            </div>
            <div>
              <dt>Contact number</dt>
              <dd>{user?.phone || "—"}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>Administrator</dd>
            </div>
            <div>
              <dt>Account ID</dt>
              <dd>#{user?.id}</dd>
            </div>
          </dl>
          <div className="form-actions">
            <button type="button" onClick={() => onNavigate?.("settings")}>
              Open settings
            </button>
            <button type="button" className="btn-secondary" onClick={onLogout}>
              Logout
            </button>
          </div>
        </Section>
      </div>
      <div style={{ height: 16 }} />
      <EditContact user={user} onSaved={phone => onUserUpdate?.({ phone })} />
      <div style={{ height: 16 }} />
      <ChangePassword />
    </>
  );
}

const WORKSPACE_LINKS = [
  {
    id: "classes",
    icon: "classroom",
    title: "Manage classes",
    text: "Create classrooms and assign students, teachers and subjects.",
  },
  {
    id: "subjects",
    icon: "book",
    title: "Subject catalogue",
    text: "Review subjects and how widely they are taught.",
  },
  {
    id: "teacher-assignment",
    icon: "userCheck",
    title: "Teacher assignment",
    text: "Decide which teacher teaches each subject in every classroom.",
  },
  {
    id: "reports",
    icon: "chart",
    title: "Report generator",
    text: "Student-wise and subject-wise attendance reports with CSV export.",
  },
];

export function SettingsDashboard({ user, onNavigate, onLogout }) {
  return (
    <>
      <PageHeader title="Settings" subtitle="Workspace shortcuts and session controls." />
      <div className="dashboard-columns">
        <Section title="Workspace">
          <div className="settings-links">
            {WORKSPACE_LINKS.map(link => (
              <button
                key={link.id}
                type="button"
                className="settings-link"
                onClick={() => onNavigate?.(link.id)}
              >
                <span className="settings-icon">
                  <Icon name={link.icon} size={18} />
                </span>
                <span className="settings-text">
                  <strong>{link.title}</strong>
                  <span>{link.text}</span>
                </span>
                <Icon name="chevronRight" size={17} className="settings-arrow" />
              </button>
            ))}
          </div>
        </Section>
        <Section title="Session">
          <div className="session-card">
            <span className="avatar avatar-soft">{initialsOf(user?.name)}</span>
            <div>
              <strong>{user?.name}</strong>
              <span>Administrator</span>
            </div>
          </div>
          <p className="info-hint">
            You are signed in as an administrator. Change your password from your profile.
            Signing out ends this session on the server too.
          </p>
          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={() => onNavigate?.("profile")}>
              View profile
            </button>
            <button type="button" className="btn-danger" onClick={onLogout}>
              Logout
            </button>
          </div>
        </Section>
      </div>
    </>
  );
}

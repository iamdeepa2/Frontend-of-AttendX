import toast from "react-hot-toast";
import { useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import DashboardLayout from "../../components/DashboardLayout";
import Icon from "../../components/Icon";
import { RateBars, TrendChart } from "../../components/Charts";
import { dailyTrend, ratesBy } from "../../lib/helpers";
import {
  PageHeader,
  StatCard,
  EmptyState,
  LoadingState,
} from "../../components/ui";
import { Section, Chip } from "../admin/adminShared";
import ChangePassword from "../../components/ChangePassword";
import EditContact from "../../components/EditContact";
import {
  AttendanceTable,
  NoticesPanel,
  ProfileCard,
} from "./portalShared";
import HomeworkPanel from "./HomeworkPanel";
import {
  formatDate,
  attendanceSummary,
  subjectPerformance,
  todayISO,
  newestFirst,
} from "./portalData";

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "classes", label: "My Classes", icon: "classroom" },
  { id: "mark", label: "Mark Attendance", icon: "clipboard" },
  { id: "history", label: "Attendance History", icon: "history" },
  { id: "assignments", label: "Assignments", icon: "clipboard" },
  { id: "notices", label: "Notices", icon: "megaphone" },
  { id: "profile", label: "Profile", icon: "userCircle" },
];

export default function TeacherPortal({ user, onLogout, onUserUpdate }) {
  const [activeNav, setActiveNav] = useState("dashboard");
  const rooms = useAsync(() => api.getTeacherClassrooms(user.id), [user.id]);
  const attendance = useAsync(() => api.getAttendance(), []);
  const notices = useAsync(() => api.getNotices(), []);

  const [selectedRoom, setSelectedRoom] = useState(null);
  const roomDetail = useAsync(
    () =>
      selectedRoom
        ? api.getTeacherClassroom(user.id, selectedRoom)
        : Promise.resolve(null),
    [selectedRoom, user.id]
  );

  const [markRoom, setMarkRoom] = useState("");
  const [markSubject, setMarkSubject] = useState("");
  const [markDate, setMarkDate] = useState(todayISO);
  const [statuses, setStatuses] = useState({});
  const [saving, setSaving] = useState(false);
  const markDetail = useAsync(
    () => (markRoom ? api.getTeacherClassroom(user.id, markRoom) : Promise.resolve(null)),
    [markRoom, user.id]
  );
  // Marks already saved for this class, subject and day: the sheet edits them.
  const existingMarks = useAsync(
    () =>
      markRoom && markSubject && markDate
        ? api.getAttendance({ classroom_id: markRoom, subject_id: markSubject, date: markDate })
        : Promise.resolve([]),
    [markRoom, markSubject, markDate]
  );
  const savedStatus = Object.fromEntries(
    (existingMarks.data || []).map(record => [record.student_id, record.present])
  );
  const statusOf = id => statuses[id] ?? savedStatus[id] ?? true;

  const [historyDate, setHistoryDate] = useState("");
  const [historyRoom, setHistoryRoom] = useState("");
  const [historySubject, setHistorySubject] = useState("");
  const historyDetail = useAsync(
    () =>
      historyRoom
        ? api.getTeacherClassroom(user.id, historyRoom)
        : Promise.resolve(null),
    [historyRoom, user.id]
  );
  const history = useAsync(
    () =>
      api.getAttendance({
        date: historyDate,
        classroom_id: historyRoom,
        subject_id: historySubject,
      }),
    [historyDate, historyRoom, historySubject]
  );

  const roomList = rooms.data?.classrooms || [];
  const records = attendance.data || [];
  const historyRecords = history.data || [];
  const summary = attendanceSummary(records);
  const historySummary = attendanceSummary(historyRecords);
  const historySubjects = historyRoom
    ? historyDetail.data?.subjects || []
    : subjectPerformance(records).map(subject => ({ id: subject.id, name: subject.name }));
  const activeItem = NAV.find(item => item.id === activeNav) || NAV[0];

  const navItems = NAV.map(item => ({
    ...item,
    active: item.id === activeNav,
    onSelect: () => {
      setActiveNav(item.id);
      if (item.id !== "classes") setSelectedRoom(null);
    },
  }));

  async function submitAttendance(event) {
    event.preventDefault();
    const students = markDetail.data?.students || [];
    if (!markRoom || !markSubject) {
      return toast.error("Choose a classroom and subject.");
    }
    if (!students.length) {
      return toast.error("No students are enrolled in this classroom.");
    }
    if (markDate > todayISO()) {
      return toast.error("Attendance cannot be recorded for a future date.");
    }
    setSaving(true);
    try {
      const res = await api.saveAttendance({
        classroom_id: Number(markRoom),
        subject_id: Number(markSubject),
        date: markDate,
        records: students.map(student => ({
          student_id: student.id,
          present: statusOf(student.id),
        })),
      });
      toast.success(
        res?.updated
          ? `Attendance updated for ${students.length} students.`
          : res?.message || `Attendance saved for ${students.length} students.`
      );
      setStatuses({});
      existingMarks.reload();
      attendance.reload();
      history.reload();
    } catch (err) {
      toast.error(err.message || "Could not save attendance.");
    } finally {
      setSaving(false);
    }
  }

  function openMark(roomId) {
    setMarkRoom(String(roomId));
    setMarkSubject("");
    setStatuses({});
    setActiveNav("mark");
  }

  function renderDashboard() {
    const recent = newestFirst(records).slice(0, 5);
    const uniqueStudents = new Set(records.map(record => record.student_id)).size;
    const subjects = subjectPerformance(records);

    return (
      <>
        <PageHeader
          title={`Welcome, ${user.name?.split(" ")[0] || "Teacher"}`}
          subtitle="Your classes, attendance and announcements at a glance."
        />
        <div className="stat-grid">
          <StatCard icon="classroom" label="My classes" value={roomList.length} />
          <StatCard
            icon="users"
            label="Students reached"
            value={uniqueStudents}
            tone="tone-blue"
          />
          <StatCard
            icon="book"
            label="Subjects taught"
            value={subjects.length}
            tone="tone-purple"
          />
          <StatCard
            icon="percent"
            label="Attendance rate"
            value={`${summary.percent}%`}
            meta={`${summary.present} present of ${summary.total}`}
            tone="tone-green"
          />
        </div>

        <div className="charts-grid">
          <Section title="My attendance trend">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading attendance..." />
            ) : (
              <TrendChart
                points={dailyTrend(records)}
                emptyText="Your daily attendance rate appears after you mark your first class."
              />
            )}
          </Section>
          <Section title="Attendance by class">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading attendance..." />
            ) : (
              <RateBars
                rows={ratesBy(records, "classroom_id", "classroom_name")}
                emptyText="Each class's attendance rate appears once you mark it."
              />
            )}
          </Section>
        </div>

        <div className="dashboard-columns">
          <Section title="Recent attendance">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading attendance..." />
            ) : (
              <AttendanceTable records={recent} showStudent />
            )}
          </Section>
          <div>
            <Section title="My classes">
              {rooms.loading && !rooms.data ? (
                <LoadingState label="Loading classes..." />
              ) : roomList.length ? (
                <div className="portal-chip-row">
                  {roomList.map(room => (
                    <Chip key={room.id} tone="tone-blue">
                      {room.name}
                    </Chip>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="classroom"
                  title="No classes assigned"
                  text="Ask the admin to assign you a subject in a classroom. It will appear here."
                />
              )}
            </Section>
            <div style={{ height: 16 }} />
            <Section title="Latest notices">
              {notices.loading && !notices.data ? (
                <LoadingState label="Loading notices..." />
              ) : notices.data?.length ? (
                <div className="portal-chip-row">
                  {notices.data.slice(0, 3).map(notice => (
                    <Chip key={notice.id}>{notice.title}</Chip>
                  ))}
                </div>
              ) : (
                <p className="panel-sub" style={{ margin: 0 }}>
                  No notices published yet.
                </p>
              )}
            </Section>
          </div>
        </div>
      </>
    );
  }

  function renderClasses() {
    const detail = roomDetail.data;

    return (
      <>
        <PageHeader
          title="My Classes"
          subtitle="Open a class to see its subjects and enrolled students."
        />
        {selectedRoom ? (
          <Section
            title="Class details"
            action={
              <div className="form-actions" style={{ margin: 0 }}>
                <button type="button" className="btn-sm" onClick={() => openMark(selectedRoom)}>
                  Mark attendance
                </button>
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => setSelectedRoom(null)}
                >
                  Back to classes
                </button>
              </div>
            }
          >
            {roomDetail.loading && !detail ? (
              <LoadingState label="Loading class..." />
            ) : detail ? (
              <>
                <div className="portal-detail-head">
                  <div>
                    <h4>{roomList.find(room => room.id === selectedRoom)?.name}</h4>
                    <p className="panel-sub" style={{ margin: "4px 0 0" }}>
                      {detail.students?.length || 0} students ·{" "}
                      {detail.subjects?.length || 0} subjects
                    </p>
                  </div>
                </div>
                <div className="portal-chip-row">
                  {(detail.subjects || []).map(subject => (
                    <Chip key={subject.id} tone="tone-purple">
                      {subject.name}
                    </Chip>
                  ))}
                </div>
                <div style={{ marginTop: 16 }}>
                  {(detail.students || []).map(student => (
                    <div className="portal-student-row" key={student.id}>
                      <span>{student.name}</span>
                      <span className="panel-sub">{student.email}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <EmptyState
                icon="classroom"
                title="Class unavailable"
                text="This class is no longer assigned to you."
              />
            )}
          </Section>
        ) : (
          <Section title="Assigned classes">
            {rooms.loading && !rooms.data ? (
              <LoadingState label="Loading classes..." />
            ) : roomList.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Classroom</th>
                      <th>Students</th>
                      <th>My subjects</th>
                      <th className="actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {roomList.map(room => (
                      <tr key={room.id}>
                        <td>
                          <strong>{room.name}</strong>
                        </td>
                        <td>{room.student_count ?? "—"}</td>
                        <td>{room.subject_count ?? "—"}</td>
                        <td className="actions">
                          <button
                            type="button"
                            className="btn-secondary btn-sm"
                            onClick={() => setSelectedRoom(room.id)}
                          >
                            Open
                          </button>
                          <button type="button" className="btn-sm" onClick={() => openMark(room.id)}>
                            Mark attendance
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                icon="classroom"
                title="No classes assigned"
                text="The admin will assign your classes and subjects."
              />
            )}
          </Section>
        )}
      </>
    );
  }

  function renderMark() {
    const detail = markDetail.data;
    const students = detail?.students || [];
    const subjects = detail?.subjects || [];
    const presentCount = students.filter(student => statusOf(student.id)).length;
    const alreadySaved = (existingMarks.data || []).length > 0;
    const sheetReady = markRoom && markSubject && students.length;

    function markAll(present) {
      setStatuses(Object.fromEntries(students.map(student => [student.id, present])));
    }

    return (
      <>
        <PageHeader
          title="Mark Attendance"
          subtitle="Choose a class, subject and date, mark each student, then save. Saving again for the same day updates it."
        />
        {!roomList.length && !rooms.loading ? (
          <Section title="Attendance sheet">
            <EmptyState
              icon="classroom"
              title="No classes assigned yet"
              text="Ask the admin to assign you a subject in a classroom. You can mark attendance once it appears here."
            />
          </Section>
        ) : (
          <Section title="Attendance sheet">
            <form className="form-box compact-form" onSubmit={submitAttendance}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="mark-classroom">Classroom</label>
                  <select
                    id="mark-classroom"
                    value={markRoom}
                    onChange={event => {
                      setMarkRoom(event.target.value);
                      setMarkSubject("");
                      setStatuses({});
                    }}
                  >
                    <option value="">Choose a classroom</option>
                    {roomList.map(room => (
                      <option key={room.id} value={room.id}>
                        {room.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="mark-subject">Subject</label>
                  <select
                    id="mark-subject"
                    value={markSubject}
                    onChange={event => {
                      setMarkSubject(event.target.value);
                      setStatuses({});
                    }}
                    disabled={!markRoom}
                  >
                    <option value="">Choose a subject</option>
                    {subjects.map(subject => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="mark-date">Date</label>
                  <input
                    id="mark-date"
                    type="date"
                    value={markDate}
                    max={todayISO()}
                    onChange={event => {
                      setMarkDate(event.target.value);
                      setStatuses({});
                    }}
                  />
                </div>
              </div>

              {sheetReady ? (
                <div className={`sheet-banner ${alreadySaved ? "saved" : ""}`} role="status">
                  <Icon name={alreadySaved ? "history" : "info"} size={16} />
                  <span>
                    {existingMarks.loading
                      ? "Checking for saved attendance..."
                      : alreadySaved
                        ? `Attendance was already saved for ${formatDate(markDate)}. Your changes will update it.`
                        : `New sheet for ${formatDate(markDate)}. Everyone starts as present.`}
                  </span>
                </div>
              ) : null}

              {markRoom && markDetail.loading && !detail ? (
                <LoadingState label="Loading students..." />
              ) : markDetail.error ? (
                <EmptyState icon="alert" title="Class unavailable" text={markDetail.error} />
              ) : students.length ? (
                <>
                  <div className="sheet-toolbar">
                    <span className="sheet-counts">
                      <Chip tone="tone-green">{presentCount} present</Chip>
                      <Chip tone="tone-red">{students.length - presentCount} absent</Chip>
                    </span>
                    <span className="sheet-bulk">
                      <button type="button" className="btn-secondary btn-sm" onClick={() => markAll(true)}>
                        All present
                      </button>
                      <button type="button" className="btn-secondary btn-sm" onClick={() => markAll(false)}>
                        All absent
                      </button>
                    </span>
                  </div>
                  <div className="sheet-list">
                    {students.map((student, index) => {
                      const present = statusOf(student.id);
                      return (
                        <div className={`sheet-row ${present ? "" : "is-absent"}`} key={student.id}>
                          <span className="sheet-index">{index + 1}</span>
                          <span className="sheet-name">{student.name}</span>
                          <div className="sheet-toggle" role="radiogroup" aria-label={`Status for ${student.name}`}>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={present}
                              className={present ? "on present" : ""}
                              onClick={() => setStatuses(current => ({ ...current, [student.id]: true }))}
                            >
                              Present
                            </button>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={!present}
                              className={!present ? "on absent" : ""}
                              onClick={() => setStatuses(current => ({ ...current, [student.id]: false }))}
                            >
                              Absent
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : markRoom ? (
                <EmptyState
                  icon="users"
                  title="No students"
                  text="This classroom has no enrolled students yet."
                />
              ) : (
                <p className="panel-sub">Choose a classroom to load its students.</p>
              )}

              <div className="form-actions">
                <button type="submit" disabled={saving || !sheetReady}>
                  {saving ? "Saving..." : alreadySaved ? "Update attendance" : "Save attendance"}
                </button>
              </div>
            </form>
          </Section>
        )}
      </>
    );
  }

  function renderHistory() {
    return (
      <>
        <PageHeader
          title="Attendance History"
          subtitle="Filter the attendance records you have submitted by date, class and subject."
        />
        <div className="stat-grid">
          <StatCard icon="clipboard" label="Records" value={historySummary.total} />
          <StatCard icon="checkCircle" label="Present" value={historySummary.present} tone="tone-green" />
          <StatCard icon="xCircle" label="Absent" value={historySummary.absent} tone="tone-red" />
          <StatCard icon="percent" label="Rate" value={`${historySummary.percent}%`} tone="tone-blue" />
        </div>
        <Section title="Records">
          <div className="field-row" style={{ marginBottom: 16 }}>
            <div className="field">
              <label htmlFor="history-date">Date</label>
              <input
                id="history-date"
                type="date"
                value={historyDate}
                onChange={event => setHistoryDate(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="history-classroom">Classroom</label>
              <select
                id="history-classroom"
                value={historyRoom}
                onChange={event => {
                  setHistoryRoom(event.target.value);
                  setHistorySubject("");
                }}
              >
                <option value="">All classrooms</option>
                {roomList.map(room => (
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
                value={historySubject}
                onChange={event => setHistorySubject(event.target.value)}
                disabled={!historySubjects.length}
              >
                <option value="">All subjects</option>
                {historySubjects.map(subject => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(historyDate || historyRoom || historySubject) && (
            <div className="form-actions" style={{ marginTop: 0, marginBottom: 16 }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setHistoryDate("");
                  setHistoryRoom("");
                  setHistorySubject("");
                }}
              >
                Clear filters
              </button>
            </div>
          )}
          {history.loading && !history.data ? (
            <LoadingState label="Loading attendance..." />
          ) : (
            <AttendanceTable records={historyRecords} showStudent />
          )}
        </Section>
      </>
    );
  }

  function renderPage() {
    if (activeNav === "classes") return renderClasses();
    if (activeNav === "mark") return renderMark();
    if (activeNav === "history") return renderHistory();
    if (activeNav === "assignments") {
      return (
        <>
          <PageHeader
            title="Assignments"
            subtitle="Create homework for your classes, review submissions, and give marks and feedback."
          />
          <HomeworkPanel role="teacher" user={user} />
        </>
      );
    }
    if (activeNav === "notices") {
      return (
        <>
          <PageHeader title="Notices" subtitle="Announcements from the college admin." />
          <NoticesPanel notices={notices.data} loading={notices.loading} />
        </>
      );
    }
    if (activeNav === "profile") {
      return (
        <>
          <PageHeader title="Profile" subtitle="Your teacher account details." />
          <ProfileCard user={user} />
          <div style={{ height: 16 }} />
          <EditContact user={user} onSaved={phone => onUserUpdate?.({ phone })} />
          <div style={{ height: 16 }} />
          <ChangePassword />
          <div style={{ height: 16 }} />
          <Section title="Teaching summary">
            <div className="portal-profile-grid">
              <div className="portal-profile-item">
                <span>Classes assigned</span>
                <strong>{roomList.length}</strong>
              </div>
              <div className="portal-profile-item">
                <span>Attendance records</span>
                <strong>{summary.total}</strong>
              </div>
              <div className="portal-profile-item">
                <span>Attendance rate</span>
                <strong>{summary.percent}%</strong>
              </div>
              <div className="portal-profile-item">
                <span>Last activity</span>
                <strong>{formatDate(newestFirst(records)[0]?.date) || "—"}</strong>
              </div>
            </div>
          </Section>
        </>
      );
    }
    return renderDashboard();
  }

  return (
    <DashboardLayout
      user={user}
      title={activeItem.label}
      navItems={navItems}
      onLogout={onLogout}
      onNavigate={setActiveNav}
      showSettings={false}
    >
      {renderPage()}
    </DashboardLayout>
  );
}

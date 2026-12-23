import { useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import DashboardLayout from "../../components/DashboardLayout";
import {
  PageHeader,
  StatCard,
  EmptyState,
  LoadingState,
} from "../../components/ui";
import { Section, Chip } from "../admin/adminShared";
import ChangePassword from "../../components/ChangePassword";
import Icon from "../../components/Icon";
import { AttendanceDonut, RateBars, TrendChart } from "../../components/Charts";
import { dailyTrend } from "../../lib/helpers";
import {
  AttendanceTable,
  NoticesPanel,
  ProfileCard,
  Progress,
} from "./portalShared";
import {
  formatDate,
  attendanceSummary,
  subjectPerformance,
  newestFirst,
} from "./portalData";

const REQUIRED_PERCENT = 75;

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  { id: "history", label: "My Attendance", icon: "history" },
  { id: "notices", label: "Notices", icon: "megaphone" },
  { id: "profile", label: "Profile", icon: "userCircle" },
];

export default function StudentPortal({ user, onLogout }) {
  const [activeNav, setActiveNav] = useState("dashboard");
  const dashboard = useAsync(() => api.getStudentDashboard(user.id), [user.id]);
  const notices = useAsync(() => api.getNotices(), []);

  const [historyDate, setHistoryDate] = useState("");
  const [historySubject, setHistorySubject] = useState("");
  const history = useAsync(
    () =>
      api.getAttendance({
        date: historyDate,
        subject_id: historySubject,
      }),
    [historyDate, historySubject]
  );

  const data = dashboard.data;
  const records = data?.records || [];
  const classrooms = data?.classrooms || [];
  const teachers = data?.teachers || [];
  const subjects = data?.subjects || [];
  const historyRecords = history.data || [];
  const summary = attendanceSummary(records);
  const performance = subjectPerformance(records);
  const historySummary = attendanceSummary(historyRecords);
  const historyPerformance = subjectPerformance(historyRecords);
  const activeItem = NAV.find(item => item.id === activeNav) || NAV[0];

  const navItems = NAV.map(item => ({
    ...item,
    active: item.id === activeNav,
    onSelect: () => setActiveNav(item.id),
  }));

  function renderDashboard() {
    const recent = newestFirst(records).slice(0, 5);
    const lowSubjects = performance.filter(subject => subject.percent < REQUIRED_PERCENT);

    return (
      <>
        <PageHeader
          title={`Welcome, ${user.name?.split(" ")[0] || "Student"}`}
          subtitle="Your attendance, subjects and announcements in one place."
        />
        <div className="stat-grid">
          <StatCard
            icon="percent"
            label="Overall attendance"
            value={`${summary.percent}%`}
            meta={`${summary.present} present of ${summary.total}`}
            tone="tone-green"
          />
          <StatCard
            icon="classroom"
            label="My classes"
            value={classrooms.length}
            tone="tone-blue"
          />
          <StatCard
            icon="book"
            label="Subjects"
            value={subjects.length}
            tone="tone-purple"
          />
          <StatCard
            icon="user"
            label="Teachers"
            value={teachers.length}
            tone="tone-orange"
          />
        </div>

        {summary.total > 0 && (summary.percent < REQUIRED_PERCENT || lowSubjects.length > 0) && (
          <div className="attention-banner" role="status">
            <Icon name="alert" size={18} />
            <div>
              <strong>
                {summary.percent < REQUIRED_PERCENT
                  ? `Your overall attendance is ${summary.percent}%, below the ${REQUIRED_PERCENT}% requirement.`
                  : `Some subjects are below ${REQUIRED_PERCENT}%.`}
              </strong>
              {lowSubjects.length > 0 && (
                <span>
                  Needs attention: {lowSubjects.map(subject => `${subject.name} (${subject.percent}%)`).join(", ")}
                </span>
              )}
            </div>
          </div>
        )}

        {dashboard.loading && !dashboard.data ? (
          <LoadingState label="Loading your dashboard..." />
        ) : dashboard.error ? (
          <EmptyState
            icon="alert"
            title="Could not load your dashboard"
            text={dashboard.error}
          />
        ) : (
          <>
          <div className="charts-grid">
            <Section title="My attendance trend">
              <TrendChart
                points={dailyTrend(records)}
                emptyText="Your daily attendance appears after your first recorded class."
              />
            </Section>
            <Section title="Present vs absent">
              {summary.total ? (
                <AttendanceDonut present={summary.present} absent={summary.absent} />
              ) : (
                <p className="chart-empty">No classes recorded yet.</p>
              )}
            </Section>
          </div>
          <div className="dashboard-columns">
            <Section title="Subject-wise attendance">
              <RateBars
                rows={performance.map(subject => ({ ...subject, rate: subject.percent }))}
                emptyText="Your subject-wise percentage will appear after your first class."
              />
            </Section>
            <div>
              <Section title="Recent attendance">
                <AttendanceTable records={recent} />
              </Section>
              <div style={{ height: 16 }} />
              <Section title="My classroom">
                {classrooms.length ? (
                  <div className="portal-chip-row">
                    {classrooms.map(room => (
                      <Chip key={room.id} tone="tone-blue">
                        {room.name}
                      </Chip>
                    ))}
                  </div>
                ) : (
                  <p className="panel-sub" style={{ margin: 0 }}>
                    You are not enrolled in a classroom yet.
                  </p>
                )}
              </Section>
            </div>
          </div>
          </>
        )}
      </>
    );
  }

  function renderHistory() {
    return (
      <>
        <PageHeader
          title="My Attendance"
          subtitle="Filter your attendance by date and subject, with subject-wise percentages."
        />
        <div className="stat-grid">
          <StatCard icon="clipboard" label="Classes" value={historySummary.total} />
          <StatCard icon="checkCircle" label="Present" value={historySummary.present} tone="tone-green" />
          <StatCard icon="xCircle" label="Absent" value={historySummary.absent} tone="tone-red" />
          <StatCard icon="percent" label="Attendance" value={`${historySummary.percent}%`} tone="tone-blue" />
        </div>
        {historyPerformance.length > 0 && (
          <Section title="Subject-wise attendance">
            {historyPerformance.map(subject => (
              <div className="portal-subject" key={subject.id}>
                <div className="portal-subject-head">
                  <strong>{subject.name}</strong>
                  <span>
                    {subject.present}/{subject.total} · {subject.percent}%
                  </span>
                </div>
                <Progress percent={subject.percent} />
              </div>
            ))}
          </Section>
        )}
        <Section title="Records">
          <div className="field-row" style={{ marginBottom: 16 }}>
            <div className="field">
              <label htmlFor="student-history-date">Date</label>
              <input
                id="student-history-date"
                type="date"
                value={historyDate}
                onChange={event => setHistoryDate(event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="student-history-subject">Subject</label>
              <select
                id="student-history-subject"
                value={historySubject}
                onChange={event => setHistorySubject(event.target.value)}
              >
                <option value="">All subjects</option>
                {subjects.map(subject => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {(historyDate || historySubject) && (
            <div className="form-actions" style={{ marginTop: 0, marginBottom: 16 }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setHistoryDate("");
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
            <AttendanceTable records={historyRecords} />
          )}
        </Section>
      </>
    );
  }

  function renderProfile() {
    return (
      <>
        <PageHeader title="Profile" subtitle="Your student account and classroom details." />
        <ProfileCard user={user} />
        <div style={{ height: 16 }} />
        <ChangePassword />
        <div style={{ height: 16 }} />
        <div className="dashboard-columns">
          <Section title="Classroom">
            {classrooms.length ? (
              <div className="portal-chip-row">
                {classrooms.map(room => (
                  <Chip key={room.id} tone="tone-blue">
                    {room.name}
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="panel-sub" style={{ margin: 0 }}>
                No classroom assigned yet.
              </p>
            )}
            <p className="panel-sub" style={{ marginTop: 12 }}>
              First recorded class: {formatDate(newestFirst(records).at(-1)?.date)}
            </p>
          </Section>
          <Section title="My teachers">
            {teachers.length ? (
              teachers.map(teacher => (
                <div className="portal-student-row" key={teacher.id}>
                  <div>
                    <strong>{teacher.name}</strong>
                    <div className="panel-sub" style={{ marginTop: 2 }}>
                      {(teacher.subjects || []).map(subject => subject.name).join(", ") || "—"}
                    </div>
                  </div>
                  <span className="panel-sub">{teacher.email}</span>
                </div>
              ))
            ) : (
              <p className="panel-sub" style={{ margin: 0 }}>
                No teachers assigned yet.
              </p>
            )}
          </Section>
        </div>
      </>
    );
  }

  function renderPage() {
    if (activeNav === "history") return renderHistory();
    if (activeNav === "notices") {
      return (
        <>
          <PageHeader title="Notices" subtitle="Announcements from the college admin." />
          <NoticesPanel notices={notices.data} loading={notices.loading} />
        </>
      );
    }
    if (activeNav === "profile") return renderProfile();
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

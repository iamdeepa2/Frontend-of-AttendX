import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import { formatDate } from "./adminUtils";

function AttendanceDonut({ present, absent }) {
  const total = present + absent;
  const rate = total ? Math.round((present / total) * 100) : 0;
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const presentLength = total ? (present / total) * circumference : 0;

  return (
    <div className="donut-wrap">
      <div className="donut-chart">
        <svg viewBox="0 0 128 128" role="img" aria-label={`${rate}% attendance`}>
          <circle className="donut-track" cx="64" cy="64" r={radius} />
          <circle
            className="donut-value"
            cx="64"
            cy="64"
            r={radius}
            strokeDasharray={`${presentLength} ${circumference - presentLength}`}
          />
        </svg>
        <div className="donut-center">
          <strong>{rate}%</strong>
          <span>Present</span>
        </div>
      </div>
      <ul className="donut-legend">
        <li>
          <span className="legend-dot present" />
          <span>Present</span>
          <strong>{present}</strong>
        </li>
        <li>
          <span className="legend-dot absent" />
          <span>Absent</span>
          <strong>{absent}</strong>
        </li>
      </ul>
    </div>
  );
}

export default function DashboardOverview({ data, loading = {}, onNavigate }) {
  const attendance = useAsync(() => api.getAttendance(), []);

  const students = data.students || [];
  const teachers = data.teachers || [];
  const subjects = data.subjects || [];
  const classrooms = data.classrooms || [];
  const records = attendance.data || [];
  const present = records.filter(record => record.present).length;
  const absent = records.length - present;
  const rate = records.length ? Math.round((present / records.length) * 100) : 0;
  const roomNames = Object.fromEntries(classrooms.map(room => [room.id, room.name]));

  const recent = [...records]
    .sort(
      (left, right) =>
        String(right.date || "").localeCompare(String(left.date || "")) ||
        (right.id || 0) - (left.id || 0)
    )
    .slice(0, 5);

  const attendanceMeta = attendance.loading && !attendance.data
    ? "Loading attendance..."
    : `${present} present · ${absent} absent`;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Welcome back to AttendX!" />

      <div className="stat-grid">
        <StatCard
          icon="users"
          label="Total Students"
          value={loading.students ? "—" : students.length}
          tone="tone-blue"
          meta={loading.students ? "Loading..." : "Across all classrooms"}
        />
        <StatCard
          icon="user"
          label="Total Teachers"
          value={loading.teachers ? "—" : teachers.length}
          tone="tone-green"
          meta={loading.teachers ? "Loading..." : "Teaching staff"}
        />
        <StatCard
          icon="percent"
          label="Overall Attendance"
          value={attendance.loading && !attendance.data ? "—" : `${rate}%`}
          tone="tone-purple"
          meta={attendanceMeta}
        />
        <StatCard
          icon="book"
          label="Total Subjects"
          value={loading.subjects ? "—" : subjects.length}
          tone="tone-orange"
          meta={loading.subjects ? "Loading..." : "In the catalogue"}
        />
      </div>

      <section className="overview-banner">
        <div className="banner-icon">
          <Icon name="graduationCap" size={26} />
        </div>
        <div className="banner-copy">
          <h3>Welcome to AttendX</h3>
          <p>Track students, teachers, classes and daily attendance from one simple dashboard.</p>
        </div>
        <button type="button" className="banner-btn" onClick={() => onNavigate?.("classes")}>
          View classes <Icon name="arrowRight" size={16} />
        </button>
      </section>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Recent Activity</h3>
              <p className="panel-sub">Latest attendance records</p>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => onNavigate?.("attendance-history")}
            >
              View all
            </button>
          </div>
          <div className="panel-body">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading recent activity..." />
            ) : attendance.error && !attendance.data ? (
              <EmptyState
                icon="alert"
                title="Could not load activity"
                text={attendance.error}
              />
            ) : recent.length ? (
              <ul className="activity-list">
                {recent.map(record => (
                  <li className="activity-item" key={record.id}>
                    <span className={`activity-icon ${record.present ? "present" : "absent"}`}>
                      <Icon name={record.present ? "checkCircle" : "xCircle"} size={18} />
                    </span>
                    <div className="activity-body">
                      <div className="activity-title">
                        {record.student_name} was marked {record.present ? "present" : "absent"}
                      </div>
                      <div className="activity-meta">
                        {record.subject_name}
                        {roomNames[record.classroom_id] ? ` · ${roomNames[record.classroom_id]}` : ""}
                        {record.date ? ` · ${formatDate(record.date)}` : ""}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon="activity"
                title="No activity yet"
                text="Attendance records will appear here once classes start marking attendance."
              />
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Attendance Overview</h3>
              <p className="panel-sub">Across all recorded sessions</p>
            </div>
          </div>
          <div className="panel-body">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading attendance..." />
            ) : records.length ? (
              <AttendanceDonut present={present} absent={absent} />
            ) : (
              <div className="donut-empty">
                <Icon name="chart" size={26} />
                <p>No attendance data</p>
                <span>The donut chart will appear once attendance is recorded.</span>
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="quick-actions">
        <div className="section-head">
          <h2>Quick Actions</h2>
        </div>
        <div className="quick-actions-grid">
          <button
            type="button"
            className="quick-action"
            onClick={() => onNavigate?.("class-attendance")}
          >
            <span className="qa-icon tone-blue">
              <Icon name="clipboard" size={20} />
            </span>
            <span className="qa-text">
              <strong>Mark Attendance</strong>
              <span>Open the class attendance register</span>
            </span>
            <Icon name="chevronRight" size={18} className="qa-arrow" />
          </button>
          <button
            type="button"
            className="quick-action"
            onClick={() => onNavigate?.("reports")}
          >
            <span className="qa-icon tone-purple">
              <Icon name="fileBarChart" size={20} />
            </span>
            <span className="qa-text">
              <strong>Generate Report</strong>
              <span>Create attendance and roster reports</span>
            </span>
            <Icon name="chevronRight" size={18} className="qa-arrow" />
          </button>
        </div>
      </section>
    </>
  );
}

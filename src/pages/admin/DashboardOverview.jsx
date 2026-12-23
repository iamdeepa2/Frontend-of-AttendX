import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import { formatDate } from "./adminUtils";
import { dailyTrend, ratesBy } from "../../lib/helpers";
import { AttendanceDonut, RateBars, TrendChart } from "../../components/Charts";

function SetupChecklist({ steps, onNavigate }) {
  const done = steps.filter(step => step.done).length;
  const next = steps.find(step => !step.done);
  return (
    <section className="panel setup-panel">
      <div className="panel-head">
        <div>
          <h3>Get AttendX ready</h3>
          <p className="panel-sub">
            {done} of {steps.length} steps done
            {next ? ` · next: ${next.title.toLowerCase()}` : ""}
          </p>
        </div>
        <div className="setup-meter" aria-hidden="true">
          <span style={{ width: `${(done / steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className="setup-steps">
        {steps.map((step, index) => (
          <li key={step.id} className={`setup-step ${step.done ? "done" : ""} ${step === next ? "next" : ""}`}>
            <span className="setup-num" aria-hidden="true">
              {step.done ? <Icon name="checkCircle" size={18} /> : index + 1}
            </span>
            <span className="setup-copy">
              <strong>{step.title}</strong>
              <span>{step.text}</span>
            </span>
            {step.go && (
              <button
                type="button"
                className={step === next ? "btn-sm" : "btn-secondary btn-sm"}
                onClick={() => onNavigate?.(step.go)}
              >
                {step.done ? "Review" : step.action}
              </button>
            )}
          </li>
        ))}
      </ol>
    </section>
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
  const assignmentCount = classrooms.reduce((sum, room) => sum + (room.assignment_count || 0), 0);
  const steps = [
    {
      id: "classes",
      title: "Create classrooms",
      text: "One per batch or section, e.g. BCA 2nd Semester.",
      done: classrooms.length > 0,
      go: "classes",
      action: "Add classroom",
    },
    {
      id: "subjects",
      title: "Add subjects to classrooms",
      text: "Open a classroom and add the subjects it studies.",
      done: classrooms.some(room => room.subject_count > 0),
      go: "classes",
      action: "Open classes",
    },
    {
      id: "teachers",
      title: "Add teachers",
      text: "Create teacher logins and add them to their classrooms.",
      done: classrooms.some(room => room.teacher_count > 0),
      go: "teachers",
      action: "Add teachers",
    },
    {
      id: "students",
      title: "Enrol students",
      text: "Create student logins and add them to a classroom.",
      done: classrooms.some(room => room.student_count > 0),
      go: "students",
      action: "Add students",
    },
    {
      id: "assign",
      title: "Assign teachers to subjects",
      text: "A teacher can only mark attendance for subjects assigned to them.",
      done: assignmentCount > 0,
      go: "teacher-assignment",
      action: "Assign",
    },
    {
      id: "attendance",
      title: "Teachers record attendance",
      text: "Teachers sign in to the Teacher portal and mark each class.",
      done: records.length > 0,
      go: "class-attendance",
      action: "View register",
    },
  ];
  const setupLoading = loading.classrooms || (attendance.loading && !attendance.data);
  const setupComplete = steps.every(step => step.done);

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

      {!setupLoading && !setupComplete && <SetupChecklist steps={steps} onNavigate={onNavigate} />}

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

      <div className="charts-grid">
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Attendance trend</h3>
              <p className="panel-sub">Daily attendance rate across all classrooms</p>
            </div>
          </div>
          <div className="panel-body">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading attendance..." />
            ) : (
              <TrendChart
                points={dailyTrend(records)}
                emptyText="The trend appears once teachers record attendance."
              />
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-head">
            <div>
              <h3>Present vs absent</h3>
              <p className="panel-sub">All attendance marks recorded so far</p>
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
                        {record.classroom_name || roomNames[record.classroom_id]
                          ? ` · ${record.classroom_name || roomNames[record.classroom_id]}`
                          : ""}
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
              <h3>Attendance by classroom</h3>
              <p className="panel-sub">Share of marks that were present, all time</p>
            </div>
            <button type="button" className="link-btn" onClick={() => onNavigate?.("attendance-reports")}>
              Reports
            </button>
          </div>
          <div className="panel-body">
            {attendance.loading && !attendance.data ? (
              <LoadingState label="Loading attendance..." />
            ) : (
              <RateBars
                rows={ratesBy(records, "classroom_id", "classroom_name")}
                emptyText="Classroom rates appear once teachers record attendance."
              />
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
              <strong>Today's Register</strong>
              <span>See which classes have taken attendance today</span>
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
              <span>Student-wise attendance with CSV export</span>
            </span>
            <Icon name="chevronRight" size={18} className="qa-arrow" />
          </button>
        </div>
      </section>
    </>
  );
}

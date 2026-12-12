import { EmptyState, LoadingState } from "../../components/ui";
import { Section, Chip } from "../admin/adminShared";
import { formatDate } from "./portalData";

function percentTone(percent) {
  if (percent >= 75) return "good";
  if (percent < 50) return "low";
  return "";
}

export function Progress({ percent }) {
  return (
    <div className={`portal-progress ${percentTone(percent)}`}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

export function StatusChip({ present }) {
  return (
    <Chip tone={present ? "tone-green" : "tone-red"}>
      {present ? "Present" : "Absent"}
    </Chip>
  );
}

export function AttendanceTable({ records = [], showStudent = false }) {
  if (!records.length) {
    return (
      <EmptyState
        icon="clipboard"
        title="No attendance records"
        text="Attendance recorded by your teachers will appear here."
      />
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            {showStudent && <th>Student</th>}
            <th>Roll no</th>
            <th>Subject</th>
            <th>Teacher</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {records.map(record => (
            <tr key={record.id}>
              <td>{formatDate(record.date)}</td>
              {showStudent && <td>{record.student_name || "—"}</td>}
              <td>{record.roll_no || "—"}</td>
              <td>{record.subject_name || "—"}</td>
              <td>{record.teacher_name || "—"}</td>
              <td>
                <StatusChip present={record.present} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function NoticeFeed({ notices, loading, emptyText }) {
  if (loading && !notices) {
    return <LoadingState label="Loading notices..." />;
  }

  if (!notices || !notices.length) {
    return (
      <EmptyState
        icon="megaphone"
        title="No notices yet"
        text={emptyText || "New announcements from your college will appear here."}
      />
    );
  }

  return (
    <div className="notice-feed">
      {notices.map(notice => (
        <article className="notice-card" key={notice.id}>
          <div className="notice-head">
            <h4>{notice.title}</h4>
            <Chip tone="tone-blue">{notice.audience}</Chip>
          </div>
          {notice.photo && (
            <a
              className="notice-photo"
              href={notice.photo}
              target="_blank"
              rel="noreferrer"
              title="Open attached photo"
            >
              <img src={notice.photo} alt="Notice attachment" loading="lazy" />
            </a>
          )}
          {notice.message && <p>{notice.message}</p>}
          <div className="notice-meta">
            <span>{formatDate(notice.date)}</span>
            {notice.photo && <span>Photo attached</span>}
          </div>
        </article>
      ))}
    </div>
  );
}

export function NoticesPanel({ notices, loading }) {
  return (
    <Section title="Notice board">
      <NoticeFeed notices={notices} loading={loading} />
    </Section>
  );
}

export function ProfileCard({ user }) {
  return (
    <Section title="My profile">
      <div className="portal-profile-grid">
        <div className="portal-profile-item">
          <span>Full name</span>
          <strong>{user?.name || "—"}</strong>
        </div>
        <div className="portal-profile-item">
          <span>Email</span>
          <strong>{user?.email || "—"}</strong>
        </div>
        <div className="portal-profile-item">
          <span>Phone</span>
          <strong>{user?.phone || "—"}</strong>
        </div>
        <div className="portal-profile-item">
          <span>Portal</span>
          <strong style={{ textTransform: "capitalize" }}>{user?.user_type || "—"}</strong>
        </div>
      </div>
    </Section>
  );
}

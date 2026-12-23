import { useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import { formatDate, percentOf, todayISO } from "../../lib/helpers";
import { Section, PersonCell, Chip } from "./adminShared";

/** Daily register: one classroom, one day, every student against every subject. */
export default function RegisterDashboard({ data }) {
  const classrooms = data.classrooms || [];
  const [selected, setSelected] = useState("");
  const [date, setDate] = useState(todayISO);
  const roomId = selected || (classrooms[0] ? String(classrooms[0].id) : "");

  const room = useAsync(
    () => (roomId ? api.getClassroom(roomId) : Promise.resolve(null)),
    [roomId]
  );
  const marks = useAsync(
    () => (roomId && date ? api.getAttendance({ classroom_id: roomId, date }) : Promise.resolve([])),
    [roomId, date]
  );

  const students = room.data?.students || [];
  const subjects = room.data?.subjects || [];
  const records = marks.data || [];
  const byCell = new Map(records.map(record => [`${record.student_id}:${record.subject_id}`, record]));
  const takenBy = new Map();
  records.forEach(record => {
    if (!takenBy.has(record.subject_id)) takenBy.set(record.subject_id, record.teacher_name || "—");
  });
  const present = records.filter(record => record.present).length;
  const loading = (room.loading && !room.data) || (marks.loading && !marks.data);

  return (
    <>
      <PageHeader
        title="Class Attendance"
        subtitle="The daily register for one classroom: which subjects have been taken and who was present."
      />
      <div className="stat-grid">
        <StatCard
          icon="book"
          label="Subjects taken"
          value={loading ? "—" : `${takenBy.size}/${subjects.length}`}
          tone="tone-blue"
          meta={formatDate(date)}
        />
        <StatCard icon="userCheck" label="Present marks" value={loading ? "—" : present} tone="tone-green" />
        <StatCard icon="alert" label="Absent marks" value={loading ? "—" : records.length - present} tone="tone-orange" />
        <StatCard
          icon="percent"
          label="Attendance rate"
          value={loading ? "—" : `${percentOf(present, records.length)}%`}
          tone="tone-purple"
        />
      </div>

      <Section title="Daily register">
        <div className="field-row" style={{ marginBottom: 16 }}>
          <div className="field">
            <label htmlFor="register-classroom">Classroom</label>
            <select
              id="register-classroom"
              value={roomId}
              onChange={event => setSelected(event.target.value)}
              disabled={!classrooms.length}
            >
              {!classrooms.length && <option value="">No classrooms yet</option>}
              {classrooms.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="register-date">Date</label>
            <input
              id="register-date"
              type="date"
              value={date}
              max={todayISO()}
              onChange={event => setDate(event.target.value)}
            />
          </div>
        </div>

        {!classrooms.length ? (
          <EmptyState icon="classroom" title="No classrooms yet" text="Create a classroom to start taking attendance." />
        ) : loading ? (
          <LoadingState label="Loading the register..." />
        ) : room.error || marks.error ? (
          <EmptyState icon="alert" title="Could not load the register" text={room.error || marks.error} />
        ) : !students.length || !subjects.length ? (
          <EmptyState
            icon="info"
            title={!students.length ? "No students enrolled" : "No subjects in this classroom"}
            text="Add them from Classes to build this classroom's register."
          />
        ) : (
          <div className="table-wrap">
            <table className="register-table">
              <thead>
                <tr>
                  <th>Student</th>
                  {subjects.map(subject => (
                    <th key={subject.id}>
                      <span className="register-subject">{subject.name}</span>
                      <span className={`register-taken ${takenBy.has(subject.id) ? "done" : ""}`}>
                        {takenBy.has(subject.id) ? `Taken · ${takenBy.get(subject.id)}` : "Not taken"}
                      </span>
                    </th>
                  ))}
                  <th>Day</th>
                </tr>
              </thead>
              <tbody>
                {students.map(student => {
                  const cells = subjects.map(subject => byCell.get(`${student.id}:${subject.id}`));
                  const marked = cells.filter(Boolean);
                  const here = marked.filter(cell => cell.present).length;
                  return (
                    <tr key={student.id}>
                      <td>
                        <PersonCell name={student.name} />
                      </td>
                      {cells.map((cell, index) => (
                        <td key={subjects[index].id}>
                          {cell ? (
                            <Chip tone={cell.present ? "tone-green" : "tone-red"}>
                              {cell.present ? "Present" : "Absent"}
                            </Chip>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </td>
                      ))}
                      <td>
                        {marked.length ? (
                          <strong>
                            {here}/{marked.length}
                          </strong>
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="info-hint" style={{ marginTop: 12 }}>
          Teachers mark attendance from their own portal for the subjects assigned to them. Use
          Teacher Assignment to give a subject a teacher.
        </p>
      </Section>
    </>
  );
}

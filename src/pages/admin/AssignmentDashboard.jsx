import toast from "react-hot-toast";
import { useMemo, useState } from "react";
import useAsync from "../../hooks/useAsync";
import { api } from "../../api/client";
import Icon from "../../components/Icon";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../../components/ui";
import { Section, Chip } from "./adminShared";

/**
 * Teacher assignment: which teacher teaches which subject in which classroom.
 * A teacher can only mark attendance for subjects assigned here.
 */
export default function AssignmentDashboard({ data, reload, onOpenClassroom }) {
  const classrooms = useMemo(() => data.classrooms || [], [data.classrooms]);
  const assignments = useAsync(() => api.getAssignments(), []);
  const [selected, setSelected] = useState("");
  const roomId = selected || (classrooms[0] ? String(classrooms[0].id) : "");
  const detail = useAsync(
    () => (roomId ? api.getClassroom(roomId) : Promise.resolve(null)),
    [roomId]
  );
  const [picks, setPicks] = useState({});
  const [busy, setBusy] = useState(false);

  const links = useMemo(() => assignments.data || [], [assignments.data]);

  const coverage = useMemo(() => {
    const covered = new Map();
    links.forEach(link => {
      const set = covered.get(link.classroom_id) || new Set();
      set.add(link.subject_id);
      covered.set(link.classroom_id, set);
    });
    return classrooms.map(room => {
      const done = covered.get(room.id)?.size || 0;
      const total = room.subject_count || 0;
      return { ...room, covered: Math.min(done, total), total };
    });
  }, [classrooms, links]);

  const totalSubjects = coverage.reduce((sum, room) => sum + room.total, 0);
  const totalCovered = coverage.reduce((sum, room) => sum + room.covered, 0);
  const teachersWithWork = new Set(links.map(link => link.teacher_id)).size;

  const room = detail.data;
  const subjects = room?.subjects || [];
  const teachers = room?.teachers || [];
  const teachersBySubject = new Map(subjects.map(subject => [subject.id, []]));
  teachers.forEach(teacher =>
    (teacher.subjects || []).forEach(subject => teachersBySubject.get(subject.id)?.push(teacher))
  );

  function refresh() {
    detail.reload();
    assignments.reload();
    reload?.classrooms?.();
    reload?.teachers?.();
  }

  async function assign(subject) {
    const teacherId = picks[subject.id];
    if (!teacherId) return;
    setBusy(true);
    try {
      const res = await api.assignSubjectToTeacher(room.id, Number(teacherId), subject.id);
      toast.success(res?.message || "Subject assigned.");
      setPicks(current => ({ ...current, [subject.id]: "" }));
      refresh();
    } catch (err) {
      toast.error(err.message || "Could not assign the subject.");
    } finally {
      setBusy(false);
    }
  }

  async function unassign(subject, teacher) {
    if (!window.confirm(`Stop ${teacher.name} teaching ${subject.name} in ${room.name}? Attendance already recorded is kept.`)) {
      return;
    }
    setBusy(true);
    try {
      const res = await api.removeSubjectFromTeacher(room.id, teacher.id, subject.id);
      toast.success(res?.message || "Assignment removed.");
      refresh();
    } catch (err) {
      toast.error(err.message || "Could not remove the assignment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Teacher Assignment"
        subtitle="Decide who teaches each subject in each classroom. Teachers can only mark attendance for the subjects assigned to them here."
      />
      <div className="stat-grid">
        <StatCard icon="layers" label="Assignments" value={links.length} tone="tone-blue" />
        <StatCard
          icon="checkCircle"
          label="Subjects covered"
          value={`${totalCovered}/${totalSubjects}`}
          tone="tone-green"
        />
        <StatCard
          icon="alert"
          label="Subjects without a teacher"
          value={totalSubjects - totalCovered}
          tone="tone-amber"
          meta="Attendance cannot be marked"
        />
        <StatCard icon="user" label="Teachers assigned" value={teachersWithWork} tone="tone-purple" />
      </div>

      {!classrooms.length ? (
        <Section title="Assignments">
          <EmptyState
            icon="classroom"
            title="No classrooms yet"
            text="Create a classroom and add its subjects and teachers first, then come back to assign them."
          />
        </Section>
      ) : (
        <div className="assign-layout">
          <Section title="Classrooms">
            <ul className="assign-rooms">
              {coverage.map(item => {
                const complete = item.total > 0 && item.covered === item.total;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`assign-room ${String(item.id) === roomId ? "active" : ""}`}
                      onClick={() => setSelected(String(item.id))}
                      aria-pressed={String(item.id) === roomId}
                    >
                      <span className="assign-room-name">{item.name}</span>
                      <Chip tone={complete ? "tone-green" : item.total ? "tone-amber" : "tone-slate"}>
                        {item.total ? `${item.covered}/${item.total}` : "No subjects"}
                      </Chip>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section
            title={room ? `Subjects in ${room.name}` : "Subjects"}
            action={
              room && onOpenClassroom ? (
                <button type="button" className="btn-secondary btn-sm" onClick={() => onOpenClassroom(room.id)}>
                  Manage classroom
                </button>
              ) : null
            }
          >
            {detail.loading && !room ? (
              <LoadingState label="Loading classroom..." />
            ) : detail.error ? (
              <EmptyState icon="alert" title="Could not load the classroom" text={detail.error} />
            ) : !subjects.length || !teachers.length ? (
              <EmptyState
                icon="info"
                title={!subjects.length ? "No subjects in this classroom" : "No teachers in this classroom"}
                text={`Open "Manage classroom" to add ${!subjects.length ? "subjects" : "teachers"} to ${room?.name}, then assign them here.`}
              />
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Subject</th>
                      <th>Taught by</th>
                      <th>Assign a teacher</th>
                    </tr>
                  </thead>
                  <tbody>
                    {subjects.map(subject => {
                      const assigned = teachersBySubject.get(subject.id) || [];
                      const free = teachers.filter(teacher => !assigned.some(t => t.id === teacher.id));
                      return (
                        <tr key={subject.id}>
                          <td>
                            <strong>{subject.name}</strong>
                          </td>
                          <td>
                            {assigned.length ? (
                              <ul className="subject-chips">
                                {assigned.map(teacher => (
                                  <li key={teacher.id}>
                                    <span>{teacher.name}</span>
                                    <button
                                      type="button"
                                      className="chip-remove"
                                      title={`Stop ${teacher.name} teaching ${subject.name}`}
                                      aria-label={`Remove ${teacher.name} from ${subject.name}`}
                                      disabled={busy}
                                      onClick={() => unassign(subject, teacher)}
                                    >
                                      &times;
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <Chip tone="tone-amber">
                                <Icon name="alert" size={13} /> No teacher
                              </Chip>
                            )}
                          </td>
                          <td>
                            {free.length ? (
                              <div className="inline-add">
                                <select
                                  aria-label={`Teacher for ${subject.name}`}
                                  value={picks[subject.id] || ""}
                                  onChange={event =>
                                    setPicks(current => ({ ...current, [subject.id]: event.target.value }))
                                  }
                                >
                                  <option value="">Choose teacher</option>
                                  {free.map(teacher => (
                                    <option key={teacher.id} value={teacher.id}>
                                      {teacher.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  className="btn-sm"
                                  disabled={busy || !picks[subject.id]}
                                  onClick={() => assign(subject)}
                                >
                                  Assign
                                </button>
                              </div>
                            ) : (
                              <span className="info-hint">Every teacher in this class is assigned.</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>
      )}
    </>
  );
}

import toast from "react-hot-toast";
import { useState } from "react";
import useAsync from "../hooks/useAsync";
import { api } from "../api/client";
import DashboardLayout from "../components/DashboardLayout";
import ClassroomDetails from "./ClassroomDetails";
import ModuleDashboard from "./admin/ModuleDashboards";
import { PageHeader, StatCard, EmptyState, LoadingState } from "../components/ui";

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "dashboard" },
  {
    type: "group",
    id: "people",
    label: "People",
    children: [
      { id: "students", label: "Students", icon: "users" },
      { id: "teachers", label: "Teachers", icon: "user" },
    ],
  },
  {
    type: "group",
    id: "attendance",
    label: "Attendance",
    children: [
      { id: "class-attendance", label: "Class Attendance", icon: "clipboard" },
      { id: "attendance-history", label: "Attendance History", icon: "history" },
    ],
  },
  {
    type: "group",
    id: "academic",
    label: "Academic",
    children: [
      { id: "classes", label: "Classes", icon: "classroom" },
      { id: "subjects", label: "Subjects", icon: "book" },
      { id: "teacher-assignment", label: "Teacher Assignment", icon: "userCheck" },
      { id: "homework", label: "Homework Assignments", icon: "clipboard" },
    ],
  },
  {
    type: "group",
    id: "communication",
    label: "Communication",
    children: [{ id: "notices", label: "Notices", icon: "megaphone" }],
  },
  {
    type: "group",
    id: "reports",
    label: "Reports",
    children: [
      { id: "attendance-reports", label: "Attendance Reports", icon: "fileBarChart" },
      { id: "reports", label: "Report Generator", icon: "chart" },
    ],
  },
  {
    type: "group",
    id: "admin",
    label: "Admin",
    children: [
      { id: "profile", label: "Profile", icon: "userCircle" },
      { id: "settings", label: "Settings", icon: "settings" },
    ],
  },
];

const FLAT_NAV = NAV.flatMap(item => (item.type === "group" ? item.children : [item]));

export default function AdminDashboard({ user, onLogout, onUserUpdate }) {
  const cls = useAsync(() => api.getClassrooms(), []);
  const students = useAsync(() => api.getStudents(), []);
  const teachers = useAsync(() => api.getTeachers(), []);
  const subjects = useAsync(() => api.getSubjects(), []);

  const [editing, setEditing] = useState(null);
  const [viewId, setViewId] = useState(null);
  const [activeNav, setActiveNav] = useState("dashboard");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const isEdit = editing !== null && editing !== "new";

  const count = d => (Array.isArray(d) ? d.length : null);

  function openAdd() {
    setEditing("new");
    setName("");
    setError("");
  }

  function openEdit(classroom) {
    setEditing(classroom.id);
    setName(classroom.name || "");
    setError("");
  }

  function closeForm() {
    setEditing(null);
    setName("");
    setError("");
  }

  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return setError("Enter a classroom name.");
    setSaving(true);
    try {
      if (isEdit) await api.updateClassroom({ id: editing, name: name.trim() });
      else await api.createClassroom(name.trim());
      await cls.reload();
      toast.success(isEdit ? "Classroom updated." : "Classroom created.");
      closeForm();
    } catch (err) {
      toast.error(err.message || "Failed to save.");
    } finally {
      setSaving(false);
    }
  }

  async function del(classroom) {
    const warn = `Delete ${classroom.name}? Its student, teacher and subject assignments are removed, but the students, teachers, subjects and attendance records are kept.`;
    if (!window.confirm(warn)) return;
    try {
      await api.deleteClassroom(classroom.id);
      toast.success("Classroom deleted.");
      cls.reload();
      students.reload();
      teachers.reload();
      if (viewId === classroom.id) setViewId(null);
      setError("");
    } catch (err) {
      toast.error(err.message || "Failed to delete.");
    }
  }

  if (viewId !== null) {
    return (
      <ClassroomDetails
        classroomId={viewId}
        user={user}
        onLogout={onLogout}
        onBack={() => setViewId(null)}
        onChanged={() => {
          cls.reload();
          students.reload();
          teachers.reload();
          subjects.reload();
        }}
      />
    );
  }

  const rows = cls.data || [];
  const activeItem = FLAT_NAV.find(n => n.id === activeNav) || FLAT_NAV[0];
  const navItems = NAV.map(item => {
    if (item.type === "group") {
      return {
        ...item,
        children: item.children.map(child => ({
          ...child,
          active: child.id === activeNav,
          onSelect: () => setActiveNav(child.id),
        })),
      };
    }
    return {
      ...item,
      active: item.id === activeNav,
      onSelect: () => setActiveNav(item.id),
    };
  });

  return (
    <DashboardLayout
      user={user}
      title={activeItem.label}
      breadcrumb={`Admin / ${activeItem.label}`}
      navItems={navItems}
      onLogout={onLogout}
      onNavigate={setActiveNav}
    >
      {activeNav === "classes" ? (
        <>
          <PageHeader
            title="Classes"
            subtitle="Manage classrooms and their students, teachers and subjects."
          />

          <div className="stat-grid">
            <StatCard icon="users" label="Students" value={count(students.data) ?? "—"} tone="tone-blue" />
            <StatCard icon="user" label="Teachers" value={count(teachers.data) ?? "—"} tone="tone-green" />
            <StatCard icon="book" label="Subjects" value={count(subjects.data) ?? "—"} tone="tone-purple" />
            <StatCard icon="classroom" label="Classrooms" value={count(cls.data) ?? "—"} tone="tone-orange" />
          </div>

          <section className="admin-section" id="classrooms">
            <div className="panel">
              <div className="panel-head">
                <div>
                  <h3>Classrooms</h3>
                  <p className="panel-sub">Open a classroom to manage its members.</p>
                </div>
                <button type="button" onClick={openAdd}>
                  <span aria-hidden="true">+</span> Add classroom
                </button>
              </div>

              <div className="panel-body">
                {editing !== null && (
                  <form className="form-box" onSubmit={submit}>
                    <h3>{isEdit ? "Edit" : "Add"} classroom</h3>
                    <div className="field">
                      <label htmlFor="classroom-name">Name</label>
                      <input
                        id="classroom-name"
                        placeholder="e.g. BCA 2nd Semester"
                        value={name}
                        onChange={e => setName(e.target.value)}
                      />
                    </div>
                    {error && <p className="error-text">{error}</p>}
                    <div className="form-actions">
                      <button type="submit" disabled={saving}>
                        {saving ? "Saving..." : "Save"}
                      </button>
                      <button type="button" className="btn-secondary" onClick={closeForm}>
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {cls.loading && !cls.data ? (
                  <LoadingState label="Loading classrooms..." />
                ) : rows.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Classroom</th>
                          <th>Students</th>
                          <th>Teachers</th>
                          <th>Subjects</th>
                          <th>Teacher assignments</th>
                          <th className="actions">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map(row => (
                          <tr key={row.id}>
                            <td>
                              <button className="link-btn" onClick={() => setViewId(row.id)}>
                                {row.name}
                              </button>
                            </td>
                            <td>{row.student_count ?? 0}</td>
                            <td>{row.teacher_count ?? 0}</td>
                            <td>{row.subject_count ?? 0}</td>
                            <td>
                              <button
                                type="button"
                                className="link-btn"
                                onClick={() => setActiveNav("teacher-assignment")}
                                title="Open Teacher Assignment"
                              >
                                {row.assignment_count ?? 0}
                              </button>
                            </td>
                            <td className="actions">
                              <button type="button" className="btn-secondary btn-sm" onClick={() => openEdit(row)}>
                                Edit
                              </button>
                              <button type="button" className="btn-danger btn-sm" onClick={() => del(row)}>
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyState
                    title="No classrooms yet"
                    text='Use "Add classroom" to create your first classroom and start assigning students, teachers and subjects.'
                    action={
                      <button type="button" onClick={openAdd}>
                        Add classroom
                      </button>
                    }
                  />
                )}

                {error && editing === null && (
                  <p className="error-text" style={{ marginTop: 12 }}>
                    {error}
                  </p>
                )}
              </div>
            </div>
          </section>
        </>
      ) : (
        <ModuleDashboard
          id={activeNav}
          data={{
            classrooms: cls.data || [],
            students: students.data || [],
            teachers: teachers.data || [],
            subjects: subjects.data || [],
          }}
          loading={{
            classrooms: cls.loading,
            students: students.loading,
            teachers: teachers.loading,
            subjects: subjects.loading,
          }}
          reload={{
            classrooms: cls.reload,
            students: students.reload,
            teachers: teachers.reload,
            subjects: subjects.reload,
          }}
          user={user}
          onLogout={onLogout}
          onNavigate={setActiveNav}
          onOpenClassroom={setViewId}
          onUserUpdate={onUserUpdate}
        />
      )}
    </DashboardLayout>
  );
}

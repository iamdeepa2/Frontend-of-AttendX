const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

const TOKEN_KEY = "attendx_token";

/** Fired on window when the server rejects the stored token (expired or revoked). */
export const SESSION_EXPIRED_EVENT = "attendx:session-expired";

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable; the session simply will not persist
  }
}

async function req(path, { method = "GET", body } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers["Content-Type"] = "application/json";

  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Could not reach the server. Check your connection.");
  }
  const data = await res.json().catch(() => null);
  if (res.status === 401 && token && path !== "/login/") {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.detail = data || {};
    throw err;
  }
  return data;
}

const resource = (path) => ({
  list: () => req(path),
  create: (body) => req(path, { method: "POST", body }),
  update: (body) => req(path, { method: "PUT", body }),
  remove: (id) => req(path, { method: "DELETE", body: { id } }),
});

const students = resource("/students/");
const teachers = resource("/teachers/");
const subjects = resource("/subjects/");
const classrooms = resource("/classrooms/");

const membership = (group, idKey) => {
  const path = (classroomId) => `/classrooms/${classroomId}/${group}/`;
  const send = (classroomId, objectId, method) =>
    req(path(classroomId), { method, body: { [idKey]: objectId } });

  return {
    list: (classroomId) => req(path(classroomId)),
    add: (classroomId, objectId) => send(classroomId, objectId, "POST"),
    remove: (classroomId, objectId) => send(classroomId, objectId, "DELETE"),
  };
};

const classroomStudents = membership("students", "student_id");
const classroomTeachers = membership("teachers", "teacher_id");
const classroomSubjects = membership("subjects", "subject_id");

const teachingPath = (classroomId, teacherId) =>
  `/classrooms/${classroomId}/teachers/${teacherId}/subjects/`;

const teaching = {
  list: (classroomId, teacherId) => req(teachingPath(classroomId, teacherId)),
  add: (classroomId, teacherId, subjectId) =>
    req(teachingPath(classroomId, teacherId), { method: "POST", body: { subject_id: subjectId } }),
  remove: (classroomId, teacherId, subjectId) =>
    req(teachingPath(classroomId, teacherId), { method: "DELETE", body: { subject_id: subjectId } }),
};

export const api = {
  login: (body) => req("/login/", { method: "POST", body }),
  me: () => req("/me/"),
  logout: () => req("/logout/", { method: "POST", body: {} }),
  changePassword: (currentPassword, newPassword) =>
    req("/me/password/", {
      method: "POST",
      body: { current_password: currentPassword, new_password: newPassword },
    }),
  updateContact: (phone) =>
    req("/me/contact/", {
      method: "PUT",
      body: { phone },
    }),

  getAttendance: (params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "")
    ).toString();
    return req(`/attendance/${query ? `?${query}` : ""}`);
  },
  /** Save a whole sheet: { classroom_id, subject_id, date, records: [{ student_id, present }] }. */
  saveAttendance: (body) => req("/attendance/", { method: "POST", body }),

  getStudentDashboard: (id) => req(`/students/${id}/dashboard/`),

  getTeacherClassrooms: (id) => req(`/teachers/${id}/classrooms/`),
  getTeacherClassroom: (teacherId, classroomId) =>
    req(`/teachers/${teacherId}/classrooms/${classroomId}/`),

  getNotices: () => req("/notices/"),
  createNotice: (body) => req("/notices/", { method: "POST", body }),
  updateNotice: (id, body) => req(`/notices/${id}/`, { method: "PUT", body }),
  deleteNotice: (id) => req(`/notices/${id}/`, { method: "DELETE" }),

  getHomeworkClassroom: (classroomId, teacherId) =>
    teacherId
      ? req(`/teachers/${teacherId}/classrooms/${classroomId}/`)
      : req(`/classrooms/${classroomId}/`),
  getHomework: () => req("/homework/"),
  getHomeworkDetail: (id) => req(`/homework/${id}/`),
  createHomework: (body) => req("/homework/", { method: "POST", body }),
  updateHomework: (id, body) => req(`/homework/${id}/`, { method: "PUT", body }),
  deleteHomework: (id) => req(`/homework/${id}/`, { method: "DELETE" }),
  submitHomework: (id, body) =>
    req(`/homework/${id}/submissions/`, { method: "POST", body }),
  reviewHomework: (id, body) => req(`/homework/${id}/review/`, { method: "POST", body }),

  getStudents: students.list,
  createStudent: students.create,
  updateStudent: students.update,
  deleteStudent: students.remove,

  getTeachers: teachers.list,
  createTeacher: teachers.create,
  updateTeacher: teachers.update,
  deleteTeacher: teachers.remove,

  getSubjects: subjects.list,
  createSubject: (bodyOrName, classroomId) => {
    if (bodyOrName && typeof bodyOrName === "object") return subjects.create(bodyOrName);
    return subjects.create(classroomId ? { name: bodyOrName, classroom_id: classroomId } : { name: bodyOrName });
  },
  updateSubject: subjects.update,
  deleteSubject: subjects.remove,
  removeSubjectAssignment: (classroomId, subjectId) => classroomSubjects.remove(classroomId, subjectId),

  getClassrooms: classrooms.list,
  createClassroom: (name) => classrooms.create({ name }),
  updateClassroom: classrooms.update,
  deleteClassroom: classrooms.remove,
  getClassroom: (id) => req(`/classrooms/${id}/`),

  getClassroomStudents: (id) => classroomStudents.list(id),
  addStudentToClassroom: (id, studentId) => classroomStudents.add(id, studentId),
  removeStudentFromClassroom: (id, studentId) => classroomStudents.remove(id, studentId),

  getClassroomTeachers: (id) => classroomTeachers.list(id),
  addTeacherToClassroom: (id, teacherId) => classroomTeachers.add(id, teacherId),
  removeTeacherFromClassroom: (id, teacherId) => classroomTeachers.remove(id, teacherId),

  getClassroomSubjects: (id) => classroomSubjects.list(id),
  addSubjectToClassroom: (id, subjectId) => classroomSubjects.add(id, subjectId),
  removeSubjectFromClassroom: (id, subjectId) => classroomSubjects.remove(id, subjectId),

  getAssignments: () => req("/assignments/"),
  getTeacherSubjects: teaching.list,
  assignSubjectToTeacher: teaching.add,
  removeSubjectFromTeacher: teaching.remove,
};

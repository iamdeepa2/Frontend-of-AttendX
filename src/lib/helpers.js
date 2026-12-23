export function initialsOf(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Today's date as YYYY-MM-DD in the user's own timezone (not UTC). */
export function todayISO() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

export function percentOf(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

/** Tone for an attendance percentage: 75%+ is healthy, under 50% is at risk. */
export function rateTone(rate) {
  if (rate >= 75) return "tone-green";
  if (rate >= 50) return "tone-amber";
  return "tone-red";
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Download rows as a CSV file. `columns` is [{ key, label }]. */
export function downloadCSV(filename, columns, rows) {
  const lines = [
    columns.map(column => csvCell(column.label)).join(","),
    ...rows.map(row => columns.map(column => csvCell(row[column.key])).join(",")),
  ];
  const blob = new Blob([`\ufeff${lines.join("\n")}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** Group attendance records per student with present/absent totals and a rate. */
export function studentSummary(records = []) {
  const byStudent = new Map();
  records.forEach(record => {
    const entry = byStudent.get(record.student_id) || {
      id: record.student_id,
      name: record.student_name,
      classrooms: new Set(),
      total: 0,
      present: 0,
    };
    entry.total += 1;
    if (record.present) entry.present += 1;
    if (record.classroom_name) entry.classrooms.add(record.classroom_name);
    byStudent.set(record.student_id, entry);
  });
  return [...byStudent.values()]
    .map(entry => ({
      ...entry,
      classrooms: [...entry.classrooms].sort().join(", "),
      absent: entry.total - entry.present,
      rate: percentOf(entry.present, entry.total),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Daily attendance rate for the most recent `limit` dates that have records, oldest first. */
export function dailyTrend(records = [], limit = 14) {
  const byDate = new Map();
  records.forEach(record => {
    const key = String(record.date);
    const entry = byDate.get(key) || { date: key, total: 0, present: 0 };
    entry.total += 1;
    if (record.present) entry.present += 1;
    byDate.set(key, entry);
  });
  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-limit)
    .map(entry => ({ ...entry, rate: percentOf(entry.present, entry.total) }));
}

/** Attendance rate grouped by a record field, e.g. classroom or subject. */
export function ratesBy(records = [], idKey, nameKey, fallbackName = "Unassigned") {
  const groups = new Map();
  records.forEach(record => {
    const id = record[idKey] ?? "none";
    const entry = groups.get(id) || { id, name: record[nameKey] || fallbackName, total: 0, present: 0 };
    entry.total += 1;
    if (record.present) entry.present += 1;
    groups.set(id, entry);
  });
  return [...groups.values()]
    .map(entry => ({ ...entry, rate: percentOf(entry.present, entry.total) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

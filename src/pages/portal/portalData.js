import { percentOf } from "../../lib/helpers";

export { todayISO, formatDate } from "../../lib/helpers";

export function attendanceSummary(records = []) {
  const total = records.length;
  const present = records.filter(record => record.present).length;
  return {
    total,
    present,
    absent: total - present,
    percent: percentOf(present, total),
  };
}

export function subjectPerformance(records = []) {
  const bySubject = new Map();
  records.forEach(record => {
    const key = record.subject_id ?? record.subject_name;
    const entry = bySubject.get(key) || {
      id: key,
      name: record.subject_name,
      total: 0,
      present: 0,
    };
    entry.total += 1;
    if (record.present) entry.present += 1;
    bySubject.set(key, entry);
  });
  return [...bySubject.values()]
    .map(entry => ({ ...entry, percent: percentOf(entry.present, entry.total) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function newestFirst(records = []) {
  return [...records].sort(
    (a, b) => (b.date || "").localeCompare(a.date || "") || b.id - a.id
  );
}

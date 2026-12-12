export const todayISO = () => new Date().toISOString().slice(0, 10);

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
}

export function attendanceSummary(records = []) {
  const total = records.length;
  const present = records.filter(record => record.present).length;
  return {
    total,
    present,
    absent: total - present,
    percent: total ? Math.round((present / total) * 100) : 0,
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
    .map(entry => ({
      ...entry,
      percent: entry.total ? Math.round((entry.present / entry.total) * 100) : 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

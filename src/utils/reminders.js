const dayOf = (v) => {
  const s = String(v ?? '');
  const d = new Date(s.length === 10 ? `${s}T00:00` : s);
  return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

// Whole days from today to the reminder's day: 0 = today, 1 = tomorrow, -2 = two days ago. null when it has no valid date.
export function daysUntil(reminder, now = new Date()) {
  const due = dayOf(reminder.due);
  if (!due) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86_400_000);
}

// Reminders still open that are overdue, due today or due tomorrow, the most overdue first.
export function dueReminders(items, now = new Date()) {
  return items
    .filter((r) => r.status !== 'Done' && daysUntil(r, now) !== null && daysUntil(r, now) <= 1)
    .sort((a, b) => daysUntil(a, now) - daysUntil(b, now));
}

export function dueLabel(r, now = new Date()) {
  const n = daysUntil(r, now);
  return n < 0 ? `Overdue by ${-n} day${n === -1 ? '' : 's'}` : n === 0 ? 'Due today' : 'Due tomorrow';
}

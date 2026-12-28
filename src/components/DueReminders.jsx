import { useEffect, useState } from 'react';
import { recordsApi } from '../api/records.js';
import { dueReminders, dueLabel } from '../utils/reminders.js';

const KEY = 'useful:reminders';
const SHOWN = 'remindersShown'; // "reminder id + day" pairs already notified, so a reminder pops up once a day

// A banner at the top of the app for reminders that are due tomorrow, today or overdue (Useful > Reminders), and
// a notification for each one when the person allowed notifications. The app has to be open: there is no server push.
export default function DueReminders() {
  const [due, setDue] = useState([]);
  const [permission, setPermission] = useState(() => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission));

  useEffect(() => {
    let live = true;
    const load = () => recordsApi.list(KEY).then((items) => live && setDue(dueReminders(items))).catch(() => {});
    load();
    window.addEventListener('offline:synced', load);
    document.addEventListener('visibilitychange', load);
    return () => { live = false; window.removeEventListener('offline:synced', load); document.removeEventListener('visibilitychange', load); };
  }, []);

  useEffect(() => {
    if (permission !== 'granted' || !due.length) return;
    const today = new Date().toDateString();
    let done = [];
    try { done = JSON.parse(localStorage.getItem(SHOWN)) || []; } catch { /* start fresh */ }
    const fresh = due.filter((r) => !done.includes(`${r.id}|${today}`));
    fresh.forEach((r) => new Notification(r.provider, { body: dueLabel(r), tag: `reminder-${r.id}` }));
    if (fresh.length) localStorage.setItem(SHOWN, JSON.stringify([...done.filter((d) => d.endsWith(`|${today}`)), ...fresh.map((r) => `${r.id}|${today}`)]));
  }, [due, permission]);

  if (!due.length) return null;
  return (
    <section className="due-banner" role="status" aria-label="Reminders">
      <b>⏰ {due.length} reminder{due.length === 1 ? '' : 's'} due</b>
      <ul>{due.slice(0, 5).map((r) => <li key={r.id}><span>{r.provider}</span> <small>{dueLabel(r)}</small></li>)}</ul>
      {due.length > 5 && <small>and {due.length - 5} more in Useful › Reminders</small>}
      {permission === 'default' && <button type="button" className="btn" onClick={() => Notification.requestPermission().then(setPermission)}>🔔 Turn on notifications</button>}
    </section>
  );
}

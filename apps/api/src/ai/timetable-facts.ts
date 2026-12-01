// Turns timetable rows into short plain lines the assistant can quote. No imports on purpose, so it can be tested on its own.
export type ClassFactRow = { programme: string; code: string; day: string; startHour: number; endHour: number; venue: string | null; elearning: boolean };
export type ExamFactRow = { code: string; date: Date | string; startMin: number; endMin: number; venues: string[] };

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const hh = (n: number) => `${String(n).padStart(2, '0')}:00`;
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function classFacts(label: string, rows: ClassFactRow[]): string[] {
  if (!rows.length) return [];
  const byCode = new Map<string, Map<string, { r: ClassFactRow; programmes: Set<string> }>>();
  for (const r of rows) {
    const key = `${r.day}|${r.startHour}|${r.endHour}|${r.venue ?? ''}|${r.elearning}`;
    const sessions = byCode.get(r.code) ?? new Map();
    const s = sessions.get(key) ?? { r, programmes: new Set<string>() };
    if (r.programme) s.programmes.add(r.programme);
    sessions.set(key, s);
    byCode.set(r.code, sessions);
  }
  const out = [`CLASS TIMETABLE (${label}). Times are 24-hour:`];
  for (const [code, sessions] of [...byCode].sort((a, b) => a[0].localeCompare(b[0]))) {
    const list = [...sessions.values()]
      .sort((a, b) => DAYS.indexOf(a.r.day) - DAYS.indexOf(b.r.day) || a.r.startHour - b.r.startHour)
      .slice(0, 6)
      .map(({ r, programmes }) => {
        const where = r.elearning ? 'online (e-learning)' : r.venue ? `in ${r.venue}` : 'venue not listed';
        const progs = [...programmes];
        return `${r.day} ${hh(r.startHour)}-${hh(r.endHour)} ${where}${progs.length ? ` [${progs.slice(0, 2).join(' / ')}${progs.length > 2 ? ' and others' : ''}]` : ''}`;
      });
    out.push(`- ${code}: ${list.join('; ')}`);
  }
  return out;
}

export function examFacts(label: string, rows: ExamFactRow[]): string[] {
  if (!rows.length) return [];
  const byCode = new Map<string, ExamFactRow[]>();
  for (const r of rows) byCode.set(r.code, [...(byCode.get(r.code) ?? []), r]);
  const out = [`EXAM TIMETABLE (${label}). Times are 24-hour:`];
  for (const [code, list] of [...byCode].sort((a, b) => a[0].localeCompare(b[0]))) {
    const lines = list
      .sort((a, b) => +new Date(a.date) - +new Date(b.date) || a.startMin - b.startMin)
      .slice(0, 4)
      .map(r => `${new Date(r.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })} ${hm(r.startMin)}-${hm(r.endMin)}${r.venues.length ? ` in ${r.venues.join(', ')}` : ''}`);
    out.push(`- ${code}: ${lines.join('; ')}`);
  }
  return out;
}

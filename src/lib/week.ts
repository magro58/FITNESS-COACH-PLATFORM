// Monday 00:00 UTC of the week containing `date` — the canonical `weekOf`
// key for WeeklyCheckIn, so a student can submit (and later re-submit) at
// most one check-in per calendar week regardless of local time zone.
export function startOfWeekUTC(date: Date = new Date()): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diffToMonday);
  return d;
}

// The academy's clock: timetable times like "09:00" mean 09:00 in this zone
// (Egypt has summer time again since 2023, so the offset isn't fixed).
export const TIME_ZONE = process.env.APP_TIMEZONE || "Africa/Cairo";

// minutes the zone is ahead of UTC at a given instant, e.g. 120 or 180 for Cairo
function offsetMinutes(date, timeZone = TIME_ZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return Math.round((asUtc - date.getTime()) / 60000);
}

// the instant of a wall-clock time in the zone: zonedDate(2026, 10, 8, "09:00")
export function zonedDate(year, monthIndex, day, hhmm, timeZone = TIME_ZONE) {
  const [h, m] = hhmm.split(":").map(Number);
  const guess = Date.UTC(year, monthIndex, day, h, m);
  // two passes settle the right offset around summer-time changes
  let instant = guess - offsetMinutes(new Date(guess), timeZone) * 60000;
  instant = guess - offsetMinutes(new Date(instant), timeZone) * 60000;
  return new Date(instant);
}

// { year, monthIndex, day, dayOfWeek } of an instant, seen in the zone
export function zonedDay(date, timeZone = TIME_ZONE) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
      .formatToParts(date)
      .map((p) => [p.type, p.value])
  );
  const dayOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  return { year: Number(parts.year), monthIndex: Number(parts.month) - 1, day: Number(parts.day), dayOfWeek };
}

// the 7 days (Sunday first, as the Egyptian school week) of the week containing `date`
export function weekDays(date = new Date(), timeZone = TIME_ZONE) {
  const { year, monthIndex, day, dayOfWeek } = zonedDay(date, timeZone);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(year, monthIndex, day - dayOfWeek + i));
    return { year: d.getUTCFullYear(), monthIndex: d.getUTCMonth(), day: d.getUTCDate(), dayOfWeek: i };
  });
}

export const minutesOf = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

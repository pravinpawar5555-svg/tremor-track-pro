import type { DaySubmission } from "./execution-field";
import { leaveOn, type Leave, type WorkloadSettings } from "./workload";

export const DAILY_REMINDER_HOUR = 17;
export function indiaClock(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value || "";
  return { date: `${part("year")}-${part("month")}-${part("day")}`, hour: Number(part("hour")) };
}
export function dailyUpdateState(
  id: string,
  date: string,
  submissions: DaySubmission[],
  leaves: Leave[],
  settings: WorkloadSettings,
  now: Date,
) {
  if (submissions.some((s) => s.engineer_id === id && s.work_date === date)) return "submitted";
  if (
    settings.holidays.includes(date) ||
    settings.nonWorkingDays.includes(new Date(date + "T12:00:00Z").getUTCDay()) ||
    leaveOn(leaves, id, date)
  )
    return "not-required";
  const clock = indiaClock(now);
  if (date > clock.date) return "future";
  return date < clock.date || clock.hour >= DAILY_REMINDER_HOUR ? "pending" : "due-later";
}
export function reminderWhatsApp(
  mobile: string,
  name: string,
  date: string,
  origin: string,
  engineer: string,
) {
  let phone = mobile.replace(/\D/g, "");
  if (phone.length === 10) phone = "91" + phone;
  if (phone.length < 11 || phone.length > 15) return null;
  const link = `${origin}/execution?tab=daily&date=${date}&engineer=${encodeURIComponent(engineer)}&action=review`;
  const text = `Hi ${name}, please add and submit your daily work update for ${date} on the portal: ${link}`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

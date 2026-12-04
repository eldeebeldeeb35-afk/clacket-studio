// Booking rules for Clacket studio, shared by the booking page and the admin page.
// The studio has ONE screen (smart board) and THREE cameras. Every booking takes
// one camera; screen filming and outside filming also take the screen.
// Hours are "studio hours": 8 = 8 AM ... 24 = midnight, 25 = 1 AM, 26 = 2 AM (next day).

export type ServiceId = "screen" | "ad" | "outside" | "clinic";
export type AudienceId = "teachers" | "doctors" | "creators";
export type Status = "pending" | "approved" | "rejected" | "cancelled";

export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 26;
export const CAPACITY = { screen: 1, cams: 3 } as const;
export const HOLD_HOURS = 24; // a request waiting for approval keeps its slot this long
export const CANCEL_LIMIT_HOURS = 24; // customers cancel from the site up to this long before

export const USAGE: Record<ServiceId, { screen: number; cams: number }> = {
  screen: { screen: 1, cams: 1 },
  outside: { screen: 1, cams: 1 },
  ad: { screen: 0, cams: 1 },
  clinic: { screen: 0, cams: 1 },
};

export const SERVICES: Record<ServiceId, { name: string; short: string; atStudio: boolean }> = {
  screen: { name: "تصوير شاشة", short: "شرح على السبورة الذكية", atStudio: true },
  ad: { name: "تصوير إعلان", short: "إعلان جوّه الاستوديو", atStudio: true },
  outside: { name: "تصوير برّه الاستوديو", short: "الفريق بيروح لمكانك", atStudio: false },
  clinic: { name: "تصوير عيادة", short: "الفريق بيصوّر في عيادتك", atStudio: false },
};

export const AUDIENCES: Record<AudienceId, { name: string; one: string; services: ServiceId[] }> = {
  teachers: { name: "المدرسين", one: "مدرّس", services: ["screen", "ad", "outside"] },
  doctors: { name: "الأطباء", one: "دكتور", services: ["clinic", "ad"] },
  creators: { name: "صنّاع المحتوى", one: "صانع محتوى", services: ["ad"] },
};

export const STATUS_NAME: Record<Status, string> = {
  pending: "مستني موافقة الاستوديو",
  approved: "متأكد",
  rejected: "مرفوض",
  cancelled: "اتلغى",
};

/** The public part of a booking: no names or phones, safe to show to everyone. */
export interface Slot {
  id: string;
  date: string; // studio day, YYYY-MM-DD
  start: number;
  end: number;
  service: ServiceId;
  status: Status;
  expiresAt: number; // ms; a pending request stops holding its slot after this
}

export function isActive(s: Slot, now: number): boolean {
  if (s.status === "approved") return true;
  return s.status === "pending" && s.expiresAt > now;
}

/** Screen and camera use in one hour, from the active slots of that day. */
export function usageAt(slots: Slot[], hour: number, now: number, skipId?: string) {
  let screen = 0, cams = 0;
  for (const s of slots) {
    if (s.id === skipId || !isActive(s, now)) continue;
    if (s.start <= hour && hour < s.end) {
      screen += USAGE[s.service].screen;
      cams += USAGE[s.service].cams;
    }
  }
  return { screen, cams };
}

export function hourFree(slots: Slot[], hour: number, service: ServiceId, now: number, skipId?: string): boolean {
  const u = usageAt(slots, hour, now, skipId);
  const need = USAGE[service];
  return u.screen + need.screen <= CAPACITY.screen && u.cams + need.cams <= CAPACITY.cams;
}

/** Why a range cannot be booked, or null when it can. */
export function rangeProblem(
  slots: Slot[], service: ServiceId, start: number, end: number, now: number, skipId?: string,
): string | null {
  if (!Number.isInteger(start) || !Number.isInteger(end)) return "الحجز بالساعة الكاملة بس.";
  if (start < OPEN_HOUR || end > CLOSE_HOUR) return "الاستوديو شغّال من ٨ الصبح لـ٢ بالليل.";
  if (end - start < 1) return "أقل حجز ساعة.";
  for (let h = start; h < end; h++) {
    if (!hourFree(slots, h, service, now, skipId)) {
      const u = usageAt(slots, h, now, skipId);
      const why = USAGE[service].screen && u.screen >= CAPACITY.screen
        ? "الشاشة محجوزة"
        : "الـ٣ كاميرات محجوزين";
      return `الساعة ${hourLabel(h)}: ${why}.`;
    }
  }
  return null;
}

const AR = "٠١٢٣٤٥٦٧٨٩";
export const ar = (n: number | string) => String(n).replace(/[0-9]/g, (d) => AR[+d]);

/** 8 → "٨ الصبح", 13 → "١ الضهر", 20 → "٨ بالليل", 25 → "١ بالليل" */
export function hourLabel(h: number): string {
  const hh = h % 24;
  const twelve = hh % 12 === 0 ? 12 : hh % 12;
  let part: string;
  if (hh >= 5 && hh < 12) part = "الصبح";
  else if (hh >= 12 && hh < 15) part = "الضهر";
  else if (hh >= 15 && hh < 18) part = "العصر";
  else part = "بالليل";
  return `${ar(twelve)} ${part}`;
}

export function rangeLabel(start: number, end: number) {
  return `من ${hourLabel(start)} لـ${hourLabel(end)}`;
}

/** Cairo's offset from UTC in hours on a given day (2 in winter, 3 in summer time). */
export function cairoOffset(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const noon = new Date(Date.UTC(y, m - 1, d, 12));
  const name = new Intl.DateTimeFormat("en-US", { timeZone: "Africa/Cairo", timeZoneName: "shortOffset" })
    .formatToParts(noon).find((p) => p.type === "timeZoneName")?.value ?? "GMT+2";
  const n = Number(name.replace("GMT", "") || 0);
  return Number.isFinite(n) ? n : 2;
}

/**
 * The moment a studio hour starts, in Cairo time whatever the visitor's own clock
 * says (hours past 24 roll into the next day). firestore.rules checks a booking's
 * startAt against the same calculation.
 */
export function hourDate(date: string, hour: number): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hour) - cairoOffset(date) * 3600_000);
}

export function canCustomerCancel(status: Status, date: string, start: number, now: number): boolean {
  if (status === "pending") return true;
  if (status !== "approved") return false;
  return hourDate(date, start).getTime() - now > CANCEL_LIMIT_HOURS * 3600_000;
}

export function todayStr(d = new Date()): string {
  // before the 2 AM close we are still in yesterday's studio day
  const t = new Date(d.getTime());
  if (t.getHours() < 2) t.setDate(t.getDate() - 1);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

export function addDays(date: string, n: number): string {
  const d = hourDate(date, 12);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const DAYS = ["الحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
export function dayLabel(date: string): string {
  const d = hourDate(date, 12);
  return `${DAYS[d.getDay()]} ${ar(d.getDate())} ${MONTHS[d.getMonth()]}`;
}

/** Normalise an Egyptian mobile number to 01XXXXXXXXX, or null. */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/[٠-٩]/g, (c) => String(AR.indexOf(c))).replace(/\D/g, "");
  const local = digits.startsWith("20") && digits.length === 12 ? "0" + digits.slice(2) : digits;
  return /^01[0125]\d{8}$/.test(local) ? local : null;
}

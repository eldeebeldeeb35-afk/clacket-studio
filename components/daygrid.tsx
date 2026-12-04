"use client";
import { CAPACITY, CLOSE_HOUR, OPEN_HOUR, USAGE, ar, hourFree, hourLabel, usageAt, type ServiceId, type Slot } from "@/lib/rules";

const HOURS = Array.from({ length: CLOSE_HOUR - OPEN_HOUR }, (_, i) => OPEN_HOUR + i);

/** Read-only view of one day: is the screen free, how many cameras are left, hour by hour. */
export function DayStrip({ slots, now, dark = false }: { slots: Slot[]; now: number; dark?: boolean }) {
  return (
    <div className="overflow-x-auto -mx-4 px-4 pb-2">
      <table className="border-separate border-spacing-x-1 border-spacing-y-1.5 text-sm min-w-max">
        <thead>
          <tr>
            <th className="sticky right-0 z-10 text-start font-normal pe-3" style={{ background: "inherit" }} />
            {HOURS.map((h) => <th key={h} scope="col" className={`font-normal whitespace-nowrap px-1 ${dark ? "text-chalk-dim" : "text-mute"}`}>{hourLabel(h)}</th>)}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="text-start font-bold pe-3 whitespace-nowrap">الشاشة</th>
            {HOURS.map((h) => {
              const busy = usageAt(slots, h, now).screen >= CAPACITY.screen;
              return <td key={h} className={`h-9 min-w-16 rounded-md text-center ${busy ? "bg-rec/85 text-white" : dark ? "bg-chalk/15" : "bg-ok/15 text-ok"}`}>{busy ? "محجوزة" : "فاضية"}</td>;
            })}
          </tr>
          <tr>
            <th scope="row" className="text-start font-bold pe-3 whitespace-nowrap">الكاميرات</th>
            {HOURS.map((h) => {
              const left = CAPACITY.cams - usageAt(slots, h, now).cams;
              return (
                <td key={h} className={`h-9 rounded-md text-center ${left === 0 ? "bg-rec/85 text-white" : dark ? "bg-chalk/15" : "bg-card border border-line"}`}>
                  <span className="sr-only">فاضي {ar(left)} من ٣</span>
                  <span aria-hidden="true" className="tracking-widest"><span className="text-tape">{"●".repeat(left)}</span><span className="opacity-30">{"●".repeat(CAPACITY.cams - left)}</span></span>
                </td>
              );
            })}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Hour picker for one service: tap the first hour, then the last hour. */
export function HourPicker({ slots, service, now, start, end, onChange, minHour }: {
  slots: Slot[]; service: ServiceId; now: number; start: number | null; end: number | null;
  onChange: (start: number | null, end: number | null) => void; minHour: number;
}) {
  const free = (h: number) => h >= minHour && hourFree(slots, h, service, now);
  function tap(h: number) {
    if (!free(h)) return;
    if (start === null || end === null || (end - start > 1) || h < start) { onChange(h, h + 1); return; }
    if (h === start) { onChange(null, null); return; }
    // extend from start to h, only if every hour in between is free
    for (let x = start; x <= h; x++) if (!free(x)) { onChange(h, h + 1); return; }
    onChange(start, h + 1);
  }
  return (
    <div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="group" aria-label="الساعات">
        {HOURS.map((h) => {
          const ok = free(h);
          const sel = start !== null && end !== null && h >= start && h < end;
          const reason = h < minHour ? "عدّت" : USAGE[service].screen && usageAt(slots, h, now).screen >= CAPACITY.screen ? "الشاشة محجوزة" : "مفيش كاميرا";
          return (
            <button key={h} type="button" onClick={() => tap(h)} disabled={!ok} aria-pressed={sel}
              className={`rounded-lg border-2 py-2.5 px-1 text-center leading-tight transition-colors
                ${sel ? "bg-tape text-tape-ink border-tape" : ok ? "bg-card border-line hover:border-tape" : "bg-paper border-transparent text-mute/60 cursor-not-allowed"}`}>
              <span className="block font-bold">{hourLabel(h)}</span>
              <span className="block text-xs mt-0.5">{sel ? "اخترتها" : ok ? "فاضية" : reason}</span>
            </button>
          );
        })}
      </div>
      <p className="text-mute text-sm mt-3">دوس على أول ساعة، وبعدين على آخر ساعة لو عايز أكتر من ساعة.</p>
    </div>
  );
}

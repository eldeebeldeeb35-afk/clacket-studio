"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Timestamp, collection, doc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  AUDIENCES, CLOSE_HOUR, HOLD_HOURS, OPEN_HOUR, SERVICES, addDays, ar, dayLabel, hourDate, rangeLabel, rangeProblem, todayStr,
  type AudienceId, type ServiceId, type Slot,
} from "@/lib/rules";
import { useAuth } from "./auth";
import { money, useLocations, useSettings, useSlots } from "./data";
import { HourPicker } from "./daygrid";

const KEY = "clacket-draft";
interface Draft { audience: AudienceId | ""; service: ServiceId | ""; date: string; start: number | null; end: number | null; location: string; address: string; notes: string }

function Step({ n, title, children, done }: { n: string; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <section className="border-t-2 border-ink pt-5 mt-8 first:mt-0">
      <h2 className="text-2xl flex items-center gap-3">
        <span className={`inline-grid place-items-center w-9 h-9 rounded-full text-lg ${done ? "bg-ink text-chalk" : "bg-tape text-tape-ink"}`}>{n}</span>{title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Chip({ on, children, onClick }: { on: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={`rounded-xl border-2 px-4 py-2.5 text-start ${on ? "bg-ink text-chalk border-ink" : "bg-card border-line hover:border-ink"}`}>{children}</button>
  );
}

export function BookPage() {
  const { ready, user, profile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const settings = useSettings();
  const locations = useLocations();
  const [now, setNow] = useState(() => Date.now());
  const [today, setToday] = useState("");
  const [d, setD] = useState<Draft>({ audience: "", service: "", date: "", start: null, end: null, location: "", address: "", notes: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);

  useEffect(() => {
    const t = todayStr(); setToday(t);
    const saved = sessionStorage.getItem(KEY);
    if (saved) { try { setD(JSON.parse(saved)); } catch { /* ignore */ } sessionStorage.removeItem(KEY); return; }
    const a = params.get("audience") as AudienceId | null;
    const s = params.get("service") as ServiceId | null;
    setD((x) => ({ ...x, date: t, audience: a && AUDIENCES[a] ? a : x.audience, service: s && SERVICES[s] ? s : x.service }));
    const iv = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(iv);
  }, [params]);

  useEffect(() => {
    if (!d.audience && profile?.audience) setD((x) => ({ ...x, audience: profile.audience as AudienceId }));
  }, [profile, d.audience]);

  // a service from the link with no audience: pick the first audience that has it
  useEffect(() => {
    if (d.service && !d.audience) {
      const a = (Object.keys(AUDIENCES) as AudienceId[]).find((k) => AUDIENCES[k].services.includes(d.service as ServiceId));
      if (a) setD((x) => ({ ...x, audience: a }));
    }
  }, [d.service, d.audience]);

  const slots = useSlots(d.date || null);
  const days = useMemo(() => (today ? Array.from({ length: 14 }, (_, i) => addDays(today, i)) : []), [today]);
  const minHour = useMemo(() => {
    if (!d.date) return OPEN_HOUR;
    for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) if (hourDate(d.date, h).getTime() > now) return h;
    return CLOSE_HOUR;
  }, [d.date, now]);

  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const svc = d.service ? SERVICES[d.service] : null;
  const hours = d.start !== null && d.end !== null ? d.end - d.start : 0;
  const price = d.service ? settings.prices[d.service] : undefined;
  const ready4 = !!(d.audience && d.service && d.date && hours > 0 && (svc?.atStudio || d.address.trim().length > 3));

  async function submit() {
    setErr("");
    if (!user || !profile) {
      sessionStorage.setItem(KEY, JSON.stringify(d));
      router.push(`/account/?next=${encodeURIComponent("/book/")}`);
      return;
    }
    if (!ready4 || d.start === null || d.end === null || !d.service || !d.audience) return;
    setBusy(true);
    try {
      // check again against the latest bookings, right before saving
      const snap = await getDocs(query(collection(db, "slots"), where("date", "==", d.date)));
      const fresh: Slot[] = snap.docs.map((x) => ({ id: x.id, ...(x.data() as Omit<Slot, "id" | "expiresAt">), expiresAt: x.data().expiresAt?.toMillis?.() ?? 0 }));
      const problem = rangeProblem(fresh, d.service, d.start, d.end, Date.now());
      if (problem) { setErr(`الميعاد ده اتحجز دلوقتي. ${problem} اختار ساعة تانية.`); set({ start: null, end: null }); return; }
      if (hourDate(d.date, d.start).getTime() <= Date.now()) { setErr("الساعة دي عدّت. اختار ساعة تانية."); return; }

      const ref = doc(collection(db, "bookings"));
      const expiresAt = Timestamp.fromMillis(Date.now() + HOLD_HOURS * 3600_000);
      const loc = locations?.find((l) => l.id === d.location);
      const b = writeBatch(db);
      b.set(ref, {
        uid: user.uid, name: profile.name, phone: profile.phone, audience: d.audience, service: d.service,
        date: d.date, start: d.start, end: d.end, startAt: Timestamp.fromDate(hourDate(d.date, d.start)),
        location: svc?.atStudio ? d.location : "", locationName: svc?.atStudio && loc ? loc.name : "",
        address: svc?.atStudio ? "" : d.address.trim().slice(0, 300), notes: d.notes.trim().slice(0, 1500),
        price: price ? price * (d.end - d.start) : null, status: "pending", adminNote: "",
        createdAt: serverTimestamp(), expiresAt,
      });
      b.set(doc(db, "slots", ref.id), {
        date: d.date, start: d.start, end: d.end, service: d.service, status: "pending", expiresAt,
        location: svc?.atStudio ? d.location : "",
      });
      await b.commit();
      setDoneId(ref.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      console.error(e);
      setErr("الحجز متسجلش. اتأكد من الإنترنت وجرّب تاني.");
    } finally { setBusy(false); }
  }

  if (doneId && d.service && d.start !== null && d.end !== null) {
    return (
      <div className="max-w-xl">
        <div className="stripes-thin h-3 rounded-t-lg" aria-hidden="true" />
        <div className="bg-card border border-line rounded-b-xl p-6">
          <h1 className="text-4xl">طلبك وصل</h1>
          <p className="mt-3 text-lg">{SERVICES[d.service].name}، {dayLabel(d.date)}، {rangeLabel(d.start, d.end)}.</p>
          <p className="mt-3">الميعاد محجوزلك دلوقتي، والاستوديو هيراجع الطلب ويأكده. هتلاقي الرد في «حجوزاتي»، وبعد التأكيد هتلاقي طرق الدفع هناك.</p>
          <div className="flex flex-wrap gap-3 mt-6">
            <Link href="/my/" className="btn btn-ink">حجوزاتي</Link>
            <button className="btn btn-ghost" onClick={() => { setDoneId(null); set({ start: null, end: null, notes: "" }); }}>احجز ميعاد تاني</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-10 items-start">
      <div className="min-w-0">
        <h1 className="text-4xl md:text-5xl">احجز ميعاد</h1>
        <p className="text-mute mt-1 mb-8">الحجز بالساعة، من ٨ الصبح لـ٢ بالليل. كل طلب بيتأكد من الاستوديو.</p>

        <Step n="١" title="إنت مين؟" done={!!d.audience}>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(AUDIENCES) as AudienceId[]).map((a) => (
              <Chip key={a} on={d.audience === a} onClick={() => set({ audience: a, service: AUDIENCES[a].services.includes(d.service as ServiceId) ? d.service : "", start: null, end: null })}>{AUDIENCES[a].one}</Chip>
            ))}
          </div>
        </Step>

        {d.audience && (
          <Step n="٢" title="عايز تصوّر إيه؟" done={!!d.service}>
            <div className="grid sm:grid-cols-2 gap-2">
              {AUDIENCES[d.audience].services.map((s) => (
                <Chip key={s} on={d.service === s} onClick={() => set({ service: s, start: null, end: null })}>
                  <span className="block font-bold">{SERVICES[s].name}</span>
                  <span className="block text-sm opacity-80">{SERVICES[s].short}{settings.prices[s] ? `، ${money(settings.prices[s])} للساعة` : ""}</span>
                </Chip>
              ))}
            </div>
          </Step>
        )}

        {d.service && (
          <Step n="٣" title="اليوم" done={!!d.date}>
            <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4">
              {days.map((day, i) => (
                <Chip key={day} on={d.date === day} onClick={() => set({ date: day, start: null, end: null })}>
                  <span className="block text-sm opacity-80 whitespace-nowrap">{i === 0 ? "النهارده" : i === 1 ? "بكرة" : dayLabel(day).split(" ")[0]}</span>
                  <span className="block font-bold whitespace-nowrap">{dayLabel(day).split(" ").slice(1).join(" ")}</span>
                </Chip>
              ))}
            </div>
            <label className="text-sm text-mute mt-3 flex items-center gap-2">
              يوم أبعد؟
              <input type="date" className="field !w-auto !py-1.5" min={today} max={today ? addDays(today, 90) : undefined}
                value={d.date} onChange={(e) => e.target.value && set({ date: e.target.value, start: null, end: null })} />
            </label>
          </Step>
        )}

        {d.service && d.date && (
          <Step n="٤" title={`الساعات يوم ${dayLabel(d.date)}`} done={hours > 0}>
            {slots === null ? <p className="text-mute">بنجيب المواعيد…</p>
              : minHour >= CLOSE_HOUR ? <p className="text-mute">اليوم ده خلص. اختار يوم تاني.</p>
              : <HourPicker slots={slots} service={d.service} now={now} start={d.start} end={d.end} minHour={minHour}
                  onChange={(start, end) => set({ start, end })} />}
          </Step>
        )}

        {d.service && hours > 0 && (
          <Step n="٥" title="تفاصيل" done={ready4}>
            {svc?.atStudio ? (
              d.service === "ad" && (
                <div>
                  <p className="label">اللوكيشن (اختياري)</p>
                  {locations && locations.length ? (
                    <div className="flex flex-wrap gap-2">
                      <Chip on={!d.location} onClick={() => set({ location: "" })}>لسه مقرّرتش</Chip>
                      {locations.map((l) => <Chip key={l.id} on={d.location === l.id} onClick={() => set({ location: l.id })}>{l.name}</Chip>)}
                    </div>
                  ) : <p className="text-mute text-sm">صور اللوكيشنات هتنزل قريب. تقدر تختار مع الاستوديو بعد التأكيد.</p>}
                </div>
              )
            ) : (
              <div>
                <label className="label" htmlFor="addr">{d.service === "clinic" ? "عنوان العيادة" : "عنوان مكان التصوير"}</label>
                <input id="addr" className="field" value={d.address} maxLength={300} onChange={(e) => set({ address: e.target.value })} placeholder="المدينة، الشارع، علامة مميزة" />
              </div>
            )}
            <div className="mt-4">
              <label className="label" htmlFor="notes">ملاحظات للاستوديو (اختياري)</label>
              <textarea id="notes" className="field min-h-24" maxLength={1500} value={d.notes} onChange={(e) => set({ notes: e.target.value })}
                placeholder="مثلاً: هصوّر ٤ حصص، أو محتاج خلفية بيضا" />
            </div>
          </Step>
        )}
      </div>

      {/* summary, like a call sheet */}
      <aside className="lg:sticky lg:top-24 bg-card border border-line rounded-xl overflow-hidden">
        <div className="stripes-thin h-3" aria-hidden="true" />
        <div className="p-5">
          <h2 className="text-2xl">ملخص الحجز</h2>
          <dl className="mt-3 space-y-2 text-[0.95rem]">
            <div className="flex justify-between gap-3"><dt className="text-mute">الخدمة</dt><dd className="font-bold text-start">{svc?.name ?? "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-mute">اليوم</dt><dd className="font-bold">{d.date ? dayLabel(d.date) : "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-mute">الوقت</dt><dd className="font-bold">{hours ? rangeLabel(d.start!, d.end!) : "—"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-mute">المدة</dt><dd className="font-bold">{hours ? (hours === 1 ? "ساعة" : hours === 2 ? "ساعتين" : `${ar(hours)} ساعات`) : "—"}</dd></div>
            {price && hours > 0 && <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="text-mute">الحساب التقريبي</dt><dd className="font-bold">{money(price * hours)}</dd></div>}
          </dl>
          <p className="text-mute text-sm mt-3">الدفع في الاستوديو. الاستوديو بيأكّد الحجز والسعر.</p>
          {err && <p role="alert" className="text-rec font-bold mt-3">{err}</p>}
          <button className="btn btn-tape w-full mt-4" disabled={!ready4 || busy || !ready} onClick={submit}>
            {busy ? "بنسجّل…" : user && profile ? "ابعت طلب الحجز" : "سجّل دخول وابعت الطلب"}
          </button>
        </div>
      </aside>
    </div>
  );
}

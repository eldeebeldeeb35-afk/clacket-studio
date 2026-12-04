"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Timestamp, addDoc, collection, deleteDoc, doc, getDocs, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import {
  AUDIENCES, CLOSE_HOUR, OPEN_HOUR, SERVICES, STATUS_NAME, addDays, dayLabel, hourDate, hourLabel, isActive, rangeLabel, rangeProblem,
  todayStr, type ServiceId, type Slot,
} from "@/lib/rules";
import { useAuth } from "./auth";
import { EMPTY_SETTINGS, money, useLocations, usePhotos, type PublicSettings } from "./data";
import { DayStrip } from "./daygrid";
import { STATUS_STYLE, type Booking } from "./my";

type Tab = "requests" | "schedule" | "settings" | "locations" | "customers";
const TABS: { id: Tab; label: string }[] = [
  { id: "requests", label: "الطلبات" },
  { id: "schedule", label: "الجدول" },
  { id: "settings", label: "الأسعار والدفع" },
  { id: "locations", label: "اللوكيشنات" },
  { id: "customers", label: "العملاء" },
];

const toSlots = (list: Booking[]): Slot[] => list.map((b) => ({
  id: b.id, date: b.date, start: b.start, end: b.end, service: b.service, status: b.status, expiresAt: b.expiresAt?.toMillis() ?? 0,
}));

function useBookings(fromDate: string) {
  const [list, setList] = useState<Booking[] | null>(null);
  useEffect(() => {
    if (!fromDate) return;
    return onSnapshot(query(collection(db, "bookings"), where("date", ">=", fromDate)),
      (s) => setList(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, "id">) }))
        .sort((a, b) => (a.date + String(a.start).padStart(2, "0")).localeCompare(b.date + String(b.start).padStart(2, "0")))),
      (e) => { console.error(e); setList([]); });
  }, [fromDate]);
  return list;
}

async function setStatus(b: Booking, status: "approved" | "rejected" | "cancelled", adminNote: string) {
  const w = writeBatch(db);
  w.update(doc(db, "bookings", b.id), { status, adminNote, decidedAt: serverTimestamp() });
  w.update(doc(db, "slots", b.id), { status });
  await w.commit();
}

function BookingRow({ b, all, now }: { b: Booking; all: Booking[]; now: number }) {
  const [note, setNote] = useState(b.adminNote || "");
  const [busy, setBusy] = useState(false);
  const sameDay = toSlots(all.filter((x) => x.date === b.date));
  const approvedOnly = sameDay.filter((s) => s.status === "approved");
  const hardClash = rangeProblem(approvedOnly, b.service, b.start, b.end, now, b.id);
  const softClash = !hardClash && rangeProblem(sameDay, b.service, b.start, b.end, now, b.id);
  const expired = b.status === "pending" && (b.expiresAt?.toMillis() ?? 0) < now;

  async function act(status: "approved" | "rejected" | "cancelled") {
    if (status === "approved" && hardClash) return;
    if (status === "approved" && softClash && !confirm(`فيه طلب تاني مستني على نفس الوقت (${softClash}). توافق على ده برضه؟`)) return;
    if (status !== "approved" && !confirm(status === "rejected" ? "ترفض الطلب ده؟" : "تلغي الحجز ده؟")) return;
    setBusy(true);
    try { await setStatus(b, status, note.trim()); } catch (e) { console.error(e); alert("محصلش. جرّب تاني."); } finally { setBusy(false); }
  }

  return (
    <li className="bg-card border border-line rounded-xl p-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="font-display text-2xl">{SERVICES[b.service].name}</p>
          <p className="font-bold">{dayLabel(b.date)}، {rangeLabel(b.start, b.end)}</p>
          <p className="mt-1">{b.name} — <a className="underline" dir="ltr" href={`tel:${b.phone}`}>{b.phone}</a>
            {b.audience && AUDIENCES[b.audience as keyof typeof AUDIENCES] ? <span className="text-mute"> ({AUDIENCES[b.audience as keyof typeof AUDIENCES].one})</span> : null}</p>
          {b.locationName && <p className="text-sm text-mute">اللوكيشن: {b.locationName}</p>}
          {b.address && <p className="text-sm text-mute">العنوان: {b.address}</p>}
          {b.notes && <p className="text-sm mt-1 border-s-4 border-line ps-3 whitespace-pre-line">{b.notes}</p>}
          {b.price ? <p className="text-sm text-mute mt-1">الحساب التقريبي: {money(b.price)}</p> : null}
        </div>
        <span className={`self-start rounded-full px-3 py-1 text-sm font-bold ${STATUS_STYLE[b.status]}`}>{STATUS_NAME[b.status]}</span>
      </div>
      {b.status === "pending" && hardClash && <p className="mt-3 text-rec font-bold">مينفعش توافق: {hardClash} (فيه حجز متأكد في نفس الوقت)</p>}
      {b.status === "pending" && softClash && <p className="mt-3 text-tape bg-tape/10 border border-tape/40 rounded-lg px-3 py-1.5">تنبيه: {softClash} فيه طلب تاني مستني على نفس الوقت.</p>}
      {expired && <p className="mt-3 text-sm text-rec">عدّى عليه ٢٤ ساعة من غير رد، فالميعاد مبقاش ماسكه. لو وافقت دلوقتي اتأكد إن مفيش تعارض.</p>}
      {(b.status === "pending" || b.status === "approved") && (
        <div className="mt-4 flex flex-wrap gap-2 items-end">
          <label className="flex-1 min-w-56"><span className="label text-sm">رسالة للعميل (اختياري)</span>
            <input className="field !py-2" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثلاً: هات الفلاشة معاك" /></label>
          {b.status === "pending" && <button className="btn btn-ink" disabled={busy || !!hardClash} onClick={() => act("approved")}>وافق</button>}
          {b.status === "pending" && <button className="btn btn-ghost" disabled={busy} onClick={() => act("rejected")}>ارفض</button>}
          {b.status === "approved" && <button className="btn btn-ghost" disabled={busy} onClick={() => act("cancelled")}>الغِي الحجز</button>}
        </div>
      )}
    </li>
  );
}

function Requests({ list, now }: { list: Booking[]; now: number }) {
  const pending = list.filter((b) => b.status === "pending");
  const approved = list.filter((b) => b.status === "approved" && hourDate(b.date, b.end).getTime() > now);
  return (
    <div>
      <h2 className="text-3xl">مستنية موافقتك ({pending.length.toLocaleString("ar-EG")})</h2>
      {pending.length ? <ul className="mt-4 grid gap-4">{pending.map((b) => <BookingRow key={b.id} b={b} all={list} now={now} />)}</ul>
        : <p className="text-mute mt-3">مفيش طلبات جديدة.</p>}
      <h2 className="text-3xl mt-12">الحجوزات المتأكدة الجاية</h2>
      {approved.length ? <ul className="mt-4 grid gap-4">{approved.map((b) => <BookingRow key={b.id} b={b} all={list} now={now} />)}</ul>
        : <p className="text-mute mt-3">مفيش حجوزات متأكدة جاية.</p>}
    </div>
  );
}

function Schedule({ list, now, today }: { list: Booking[]; now: number; today: string }) {
  const [date, setDate] = useState(today);
  const day = list.filter((b) => b.date === date);
  const active = toSlots(day).filter((s) => isActive(s, now));
  // phone booking form
  const [f, setF] = useState({ service: "screen" as ServiceId, start: 14, end: 16, name: "", phone: "", notes: "" });
  const [msg, setMsg] = useState("");
  async function addPhoneBooking(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const problem = rangeProblem(toSlots(day), f.service, f.start, f.end, Date.now());
    if (problem && !confirm(`${problem} تضيفه برضه؟`)) return;
    const ref = doc(collection(db, "bookings"));
    const far = Timestamp.fromMillis(hourDate(date, f.end).getTime());
    const w = writeBatch(db);
    w.set(ref, { uid: "admin", name: f.name.trim() || "حجز بالتليفون", phone: f.phone.trim(), audience: "", service: f.service, date, start: f.start, end: f.end,
      startAt: Timestamp.fromDate(hourDate(date, f.start)), location: "", locationName: "", address: "", notes: f.notes.trim(), price: null,
      status: "approved", adminNote: "", createdAt: serverTimestamp(), expiresAt: far });
    w.set(doc(db, "slots", ref.id), { date, start: f.start, end: f.end, service: f.service, status: "approved", expiresAt: far, location: "" });
    try { await w.commit(); setMsg("اتضاف واتقفل الوقت ده."); setF({ ...f, name: "", phone: "", notes: "" }); }
    catch (e2) { console.error(e2); setMsg("محصلش. جرّب تاني."); }
  }
  const hours = Array.from({ length: CLOSE_HOUR - OPEN_HOUR + 1 }, (_, i) => OPEN_HOUR + i);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-ghost !min-h-10" onClick={() => setDate(addDays(date, -1))}>اليوم اللي قبله</button>
        <input type="date" className="field !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="btn btn-ghost !min-h-10" onClick={() => setDate(addDays(date, 1))}>اليوم اللي بعده</button>
        <span className="font-display text-2xl ms-2">{dayLabel(date)}</span>
      </div>
      <div className="mt-4 bg-card border border-line rounded-xl p-4"><DayStrip slots={active} now={now} /></div>
      <ul className="mt-4 grid gap-2">
        {day.filter((b) => b.status !== "rejected" && b.status !== "cancelled").map((b) => (
          <li key={b.id} className="flex flex-wrap gap-x-4 gap-y-1 bg-card border border-line rounded-lg px-4 py-2.5">
            <span className="font-bold">{rangeLabel(b.start, b.end)}</span><span>{SERVICES[b.service].name}</span>
            <span>{b.name} <span dir="ltr" className="text-mute">{b.phone}</span></span>
            <span className={`ms-auto rounded-full px-2.5 text-sm ${STATUS_STYLE[b.status]}`}>{STATUS_NAME[b.status]}</span>
          </li>
        ))}
        {!day.some((b) => b.status === "pending" || b.status === "approved") && <li className="text-mute">مفيش حجوزات اليوم ده.</li>}
      </ul>

      <form onSubmit={addPhoneBooking} className="mt-10 bg-card border border-line rounded-xl p-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <h3 className="text-2xl sm:col-span-2 lg:col-span-3">ضيف حجز اتفقت عليه بالتليفون ({dayLabel(date)})</h3>
        <label><span className="label">الخدمة</span>
          <select className="field" value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceId })}>
            {(Object.keys(SERVICES) as ServiceId[]).map((s) => <option key={s} value={s}>{SERVICES[s].name}</option>)}
          </select></label>
        <label><span className="label">من</span>
          <select className="field" value={f.start} onChange={(e) => setF({ ...f, start: +e.target.value, end: Math.max(f.end, +e.target.value + 1) })}>
            {hours.slice(0, -1).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select></label>
        <label><span className="label">لـ</span>
          <select className="field" value={f.end} onChange={(e) => setF({ ...f, end: +e.target.value })}>
            {hours.filter((h) => h > f.start).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
          </select></label>
        <label><span className="label">اسم العميل</span><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
        <label><span className="label">موبايله</span><input className="field" dir="ltr" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
        <label><span className="label">ملاحظات</span><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></label>
        <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-4">
          <button className="btn btn-ink">ضيف الحجز</button>{msg && <p role="status">{msg}</p>}
        </div>
      </form>
    </div>
  );
}

function SettingsTab() {
  const [pub, setPub] = useState<PublicSettings>(EMPTY_SETTINGS);
  const [pay, setPay] = useState({ instapay: "", vodafone: "", note: "" });
  const [msg, setMsg] = useState("");
  useEffect(() => onSnapshot(doc(db, "settings", "public"), (s) => s.exists() && setPub({ ...EMPTY_SETTINGS, ...(s.data() as Partial<PublicSettings>) })), []);
  useEffect(() => onSnapshot(doc(db, "settings", "payment"), (s) => s.exists() && setPay({ instapay: "", vodafone: "", note: "", ...(s.data() as object) })), []);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    try {
      await setDoc(doc(db, "settings", "public"), pub);
      await setDoc(doc(db, "settings", "payment"), pay);
      setMsg("اتحفظ. الموقع اتحدّث على طول.");
    } catch (e2) { console.error(e2); setMsg("محصلش حفظ. جرّب تاني."); }
  }
  const t = (k: keyof PublicSettings) => ({ value: pub[k] as string, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setPub({ ...pub, [k]: e.target.value }) });
  return (
    <form onSubmit={save} className="grid gap-8 max-w-3xl">
      <fieldset className="grid sm:grid-cols-2 gap-4">
        <legend className="text-2xl mb-2">سعر الساعة (جنيه)</legend>
        {(Object.keys(SERVICES) as ServiceId[]).map((s) => (
          <label key={s}><span className="label">{SERVICES[s].name}</span>
            <input className="field" type="number" min={0} inputMode="numeric" value={pub.prices[s] ?? ""}
              onChange={(e) => setPub({ ...pub, prices: { ...pub.prices, [s]: e.target.value ? Math.max(0, Math.round(+e.target.value)) : undefined } })} placeholder="لسه متحددش" /></label>
        ))}
      </fieldset>
      <label><span className="label">العروض والباقات (بتظهر في صفحة الخدمات)</span>
        <textarea className="field min-h-28" {...t("packages")} placeholder={"مثلاً:\nباقة ١٠ ساعات شاشة بـ ... جنيه\nباقة الترم ..."} /></label>
      <label><span className="label">المعدات (بتظهر في صفحة الخدمات)</span>
        <textarea className="field min-h-20" {...t("equipment")} placeholder="نوع الشاشة والكاميرات والمايكات والإضاءة" /></label>
      <fieldset className="grid sm:grid-cols-2 gap-4">
        <legend className="text-2xl mb-2">طرق الدفع (بتظهر للعميل بعد ما توافق)</legend>
        <label><span className="label">لينك إنستاباي</span><input className="field" dir="ltr" value={pay.instapay} onChange={(e) => setPay({ ...pay, instapay: e.target.value.trim() })} placeholder="https://ipn.eg/..." /></label>
        <label><span className="label">رقم فودافون كاش</span><input className="field" dir="ltr" value={pay.vodafone} onChange={(e) => setPay({ ...pay, vodafone: e.target.value })} placeholder="010..." /></label>
        <label className="sm:col-span-2"><span className="label">ملاحظة عن الدفع (اختياري)</span><input className="field" value={pay.note} onChange={(e) => setPay({ ...pay, note: e.target.value })} placeholder="مثلاً: ابعت صورة التحويل على واتساب" /></label>
      </fieldset>
      <fieldset className="grid sm:grid-cols-2 gap-4">
        <legend className="text-2xl mb-2">التواصل</legend>
        <label><span className="label">رقم واتساب</span><input className="field" dir="ltr" {...t("whatsapp")} placeholder="010..." /></label>
        <label><span className="label">رقم التليفون</span><input className="field" dir="ltr" {...t("phone")} /></label>
        <label><span className="label">العنوان</span><input className="field" {...t("address")} /></label>
        <label><span className="label">لينك المكان على خرايط جوجل</span><input className="field" dir="ltr" {...t("mapsUrl")} /></label>
      </fieldset>
      <div className="flex items-center gap-4"><button className="btn btn-tape">احفظ</button>{msg && <p role="status">{msg}</p>}</div>
    </form>
  );
}

/** Shrink a photo in the browser so it fits in one free-plan database document. */
async function compress(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  for (const [max, q] of [[1600, 0.82], [1280, 0.75], [1024, 0.7], [800, 0.65]] as const) {
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/webp", q);
    const data = url.startsWith("data:image/webp") ? url : c.toDataURL("image/jpeg", q);
    if (data.length < 850_000) return data;
  }
  throw new Error("too big");
}

function LocationsTab() {
  const locs = useLocations();
  const photos = usePhotos();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    await addDoc(collection(db, "locations"), { name: name.trim(), desc: "", order: (locs?.length ?? 0) + 1 });
    setName("");
  }
  async function upload(locId: string, files: FileList | null) {
    if (!files?.length) return;
    setBusy(locId);
    let order = photos.filter((p) => p.locationId === locId).length;
    for (const f of Array.from(files)) {
      try { await addDoc(collection(db, "photos"), { locationId: locId, data: await compress(f), order: ++order }); }
      catch (e) { console.error(e); alert(`الصورة ${f.name} متضافتش.`); }
    }
    setBusy("");
  }
  async function removeLoc(id: string) {
    if (!confirm("تمسح اللوكيشن ده وكل صوره؟")) return;
    for (const p of photos.filter((x) => x.locationId === id)) await deleteDoc(doc(db, "photos", p.id));
    await deleteDoc(doc(db, "locations", id));
  }
  return (
    <div>
      <form onSubmit={add} className="flex flex-wrap gap-2 items-end max-w-xl">
        <label className="flex-1"><span className="label">لوكيشن جديد</span><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: الركن الخشب" /></label>
        <button className="btn btn-ink">ضيف</button>
      </form>
      {!locs?.length && <p className="text-mute mt-4">مفيش لوكيشنات لسه. ضيف اسم كل لوكيشن، وبعدين ارفع صوره.</p>}
      <ul className="mt-6 grid gap-4">
        {(locs ?? []).map((l) => (
          <li key={l.id} className="bg-card border border-line rounded-xl p-4">
            <div className="grid md:grid-cols-[1fr_6rem_auto] gap-3 items-end">
              <label><span className="label text-sm">الاسم</span>
                <input className="field !py-2" defaultValue={l.name} onBlur={(e) => e.target.value.trim() && e.target.value !== l.name && updateDoc(doc(db, "locations", l.id), { name: e.target.value.trim() })} /></label>
              <label><span className="label text-sm">الترتيب</span>
                <input className="field !py-2" type="number" defaultValue={l.order} onBlur={(e) => +e.target.value !== l.order && updateDoc(doc(db, "locations", l.id), { order: +e.target.value })} /></label>
              <button className="btn btn-ghost !min-h-10 text-rec" onClick={() => removeLoc(l.id)}>امسح</button>
              <label className="md:col-span-3"><span className="label text-sm">وصف قصير (اختياري)</span>
                <input className="field !py-2" defaultValue={l.desc} onBlur={(e) => e.target.value !== l.desc && updateDoc(doc(db, "locations", l.id), { desc: e.target.value.trim() })} /></label>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 items-center">
              {photos.filter((p) => p.locationId === l.id).map((p) => (
                <div key={p.id} className="relative">
                  <img src={p.data} alt="" className="h-24 w-32 object-cover rounded-lg" />
                  <button className="absolute top-1 left-1 bg-black/70 text-chalk rounded px-1.5 text-xs" onClick={() => confirm("تمسح الصورة دي؟") && deleteDoc(doc(db, "photos", p.id))}>امسح</button>
                </div>
              ))}
              <label className="btn btn-tape !min-h-10 cursor-pointer">
                {busy === l.id ? "بنرفع…" : "ارفع صور"}
                <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => upload(l.id, e.target.files)} disabled={busy === l.id} />
              </label>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Customers() {
  const { isOwner, user: me } = useAuth();
  const [users, setUsers] = useState<{ id: string; name: string; phone: string; audience?: string; email?: string }[] | null>(null);
  const [admins, setAdmins] = useState<Set<string>>(new Set());
  useEffect(() => onSnapshot(query(collection(db, "users"), orderBy("createdAt", "desc")),
    (s) => setUsers(s.docs.map((d) => ({ id: d.id, ...(d.data() as { name: string; phone: string }) }))), () => setUsers([])), []);
  useEffect(() => onSnapshot(collection(db, "admins"), (s) => setAdmins(new Set(s.docs.map((d) => d.id))), () => {}), []);
  async function toggle(id: string, name: string) {
    if (admins.has(id)) { if (confirm(`تشيل صلاحية الأدمن من ${name}؟`)) await deleteDoc(doc(db, "admins", id)); }
    else if (confirm(`تخلي ${name} أدمن؟ هيقدر يوافق على الحجوزات ويغيّر الأسعار.`)) await setDoc(doc(db, "admins", id), { name: name.slice(0, 80) });
  }
  if (!users) return <p className="text-mute">بنجيب العملاء…</p>;
  return (
    <div className="overflow-x-auto">
      <p className="text-mute mb-3">{users.length.toLocaleString("ar-EG")} عميل</p>
      <table className="w-full text-start min-w-[36rem]">
        <thead><tr className="text-mute text-sm text-start"><th className="text-start py-2">الاسم</th><th className="text-start">الموبايل</th><th className="text-start">مين</th><th /></tr></thead>
        <tbody className="divide-y divide-line">
          {users.map((u) => (
            <tr key={u.id}>
              <td className="py-2.5 font-bold">{u.name}</td>
              <td><a dir="ltr" className="underline" href={`tel:${u.phone}`}>{u.phone}</a></td>
              <td>{u.audience && AUDIENCES[u.audience as keyof typeof AUDIENCES]?.one}</td>
              <td className="text-end">
                {isOwner && u.id !== me?.uid
                  ? <button className="text-sm underline" onClick={() => toggle(u.id, u.name)}>{admins.has(u.id) ? "شيل الأدمن" : "خليه أدمن"}</button>
                  : admins.has(u.id) && <span className="text-sm text-mute">أدمن</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminPage() {
  const { ready, user, isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>("requests");
  const [now, setNow] = useState(() => Date.now());
  const [today, setToday] = useState("");
  useEffect(() => { setToday(todayStr()); const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  const from = useMemo(() => (today ? addDays(today, -7) : ""), [today]);
  const list = useBookings(isAdmin ? from : "");
  const pendingCount = (list ?? []).filter((b) => b.status === "pending").length;

  if (!ready) return <p className="text-mute">لحظة…</p>;
  if (!user) return (<div><h1 className="text-4xl">لوحة الاستوديو</h1><p className="mt-2">ادخل بحساب جوجل بتاع الاستوديو.</p><Link href="/account/?next=/admin/" className="btn btn-ink mt-4">ادخل</Link></div>);
  if (!isAdmin) return (<div><h1 className="text-4xl">لوحة الاستوديو</h1><p className="mt-2">الحساب ده مش أدمن.</p></div>);

  return (
    <div>
      <h1 className="text-4xl md:text-5xl">لوحة الاستوديو</h1>
      <div role="tablist" className="mt-6 flex gap-1 overflow-x-auto border-b-2 border-tape/60">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 rounded-t-lg whitespace-nowrap font-bold ${tab === t.id ? "bg-tape text-tape-ink" : "hover:bg-card"}`}>
            {t.label}{t.id === "requests" && pendingCount > 0 && <span className="ms-2 rounded-full bg-tape text-tape-ink px-2 text-sm">{pendingCount.toLocaleString("ar-EG")}</span>}
          </button>
        ))}
      </div>
      <div className="mt-8">
        {tab === "requests" && (list ? <Requests list={list} now={now} /> : <p className="text-mute">بنجيب الطلبات…</p>)}
        {tab === "schedule" && (list ? <Schedule list={list} now={now} today={today} /> : <p className="text-mute">بنجيب الجدول…</p>)}
        {tab === "settings" && <SettingsTab />}
        {tab === "locations" && <LocationsTab />}
        {tab === "customers" && <Customers />}
      </div>
    </div>
  );
}

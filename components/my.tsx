"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { SERVICES, STATUS_NAME, canCustomerCancel, dayLabel, hourDate, rangeLabel, type ServiceId, type Status } from "@/lib/rules";
import { useAuth } from "./auth";
import { money, useSettings, waLink } from "./data";

export interface Booking {
  id: string; uid: string; name: string; phone: string; audience: string; service: ServiceId;
  date: string; start: number; end: number; location: string; locationName: string; address: string; notes: string;
  price: number | null; status: Status; adminNote: string; createdAt?: { toMillis(): number }; expiresAt?: { toMillis(): number };
}

export const STATUS_STYLE: Record<Status, string> = {
  pending: "bg-tape text-tape-ink",
  approved: "bg-ok text-white",
  rejected: "bg-rec text-white",
  cancelled: "bg-line text-ink",
};

function usePayment(enabled: boolean) {
  const [p, setP] = useState<{ instapay?: string; vodafone?: string; note?: string }>({});
  useEffect(() => { if (enabled) return onSnapshot(doc(db, "settings", "payment"), (s) => setP(s.data() ?? {}), () => {}); }, [enabled]);
  return p;
}

export function MyBookings() {
  const { ready, user } = useAuth();
  const settings = useSettings();
  const [list, setList] = useState<Booking[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState("");
  const pay = usePayment(!!user);

  useEffect(() => {
    if (!user) return;
    const iv = setInterval(() => setNow(Date.now()), 60_000);
    const stop = onSnapshot(query(collection(db, "bookings"), where("uid", "==", user.uid)),
      (s) => setList(s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Booking, "id">) }))
        .sort((a, b) => (b.date + String(b.start).padStart(2, "0")).localeCompare(a.date + String(a.start).padStart(2, "0")))),
      () => setList([]));
    return () => { stop(); clearInterval(iv); };
  }, [user]);

  async function cancel(b: Booking) {
    if (!confirm(`متأكد إنك عايز تلغي ${SERVICES[b.service].name} يوم ${dayLabel(b.date)}؟`)) return;
    setBusy(b.id);
    try {
      const w = writeBatch(db);
      w.update(doc(db, "bookings", b.id), { status: "cancelled", cancelledAt: serverTimestamp() });
      w.update(doc(db, "slots", b.id), { status: "cancelled" });
      await w.commit();
    } catch { alert("الإلغاء متمّش. لو فاضل أقل من ٢٤ ساعة على الميعاد، كلّم الاستوديو."); }
    finally { setBusy(""); }
  }

  if (!ready) return <p className="text-mute">لحظة…</p>;
  if (!user) return (
    <div className="max-w-md">
      <h1 className="text-4xl">حجوزاتي</h1>
      <p className="mt-2">ادخل على حسابك عشان تشوف حجوزاتك.</p>
      <Link href="/account/?next=/my/" className="btn btn-ink mt-5">ادخل</Link>
    </div>
  );

  const upcoming = (list ?? []).filter((b) => (b.status === "pending" || b.status === "approved") && hourDate(b.date, b.end).getTime() > now);
  const past = (list ?? []).filter((b) => !upcoming.includes(b));

  const card = (b: Booking) => {
    const expired = b.status === "pending" && (b.expiresAt?.toMillis() ?? 0) < now;
    const canCancel = canCustomerCancel(b.status, b.date, b.start, now);
    return (
      <li key={b.id} className="bg-card border border-line rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-2xl">{SERVICES[b.service].name}</h3>
            <p className="font-bold mt-1">{dayLabel(b.date)}، {rangeLabel(b.start, b.end)}</p>
            {b.locationName && <p className="text-mute text-sm">اللوكيشن: {b.locationName}</p>}
            {b.address && <p className="text-mute text-sm">العنوان: {b.address}</p>}
            {b.price ? <p className="text-mute text-sm">الحساب التقريبي: {money(b.price)}</p> : null}
          </div>
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${STATUS_STYLE[b.status]}`}>{STATUS_NAME[b.status]}</span>
        </div>
        {b.adminNote && <p className="mt-3 border-s-4 border-tape ps-3">رسالة الاستوديو: {b.adminNote}</p>}
        {expired && <p className="mt-3 text-rec text-sm">الاستوديو لسه مردّش، والميعاد ممكن يتحجز لحد تاني. كلّم الاستوديو عشان تتأكد.</p>}
        {b.status === "approved" && (
          <div className="mt-4 rounded-lg bg-paper p-4">
            <p className="font-bold">الدفع في الاستوديو، أو قبلها بأي طريقة من دول:</p>
            <ul className="mt-2 space-y-1">
              {pay.instapay && <li>إنستاباي: <a className="underline font-bold" href={pay.instapay} target="_blank" rel="noopener">ادفع بإنستاباي</a></li>}
              {pay.vodafone && <li>فودافون كاش: <span className="font-bold" dir="ltr">{pay.vodafone}</span></li>}
              {!pay.instapay && !pay.vodafone && <li className="text-mute">كاش في الاستوديو.</li>}
            </ul>
            {pay.note && <p className="text-sm text-mute mt-2">{pay.note}</p>}
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-3 items-center">
          {canCancel && <button className="btn btn-ghost !min-h-10" disabled={busy === b.id} onClick={() => cancel(b)}>الغِي الحجز</button>}
          {b.status === "approved" && !canCancel && (
            <p className="text-sm text-mute">فاضل أقل من ٢٤ ساعة. للإلغاء {settings.whatsapp
              ? <a className="underline" href={waLink(settings.whatsapp, `عايز ألغي حجز ${SERVICES[b.service].name} يوم ${dayLabel(b.date)}`)} target="_blank" rel="noopener">كلّم الاستوديو</a>
              : "كلّم الاستوديو في التليفون"}.</p>
          )}
        </div>
      </li>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl md:text-5xl">حجوزاتي</h1>
        <div className="flex gap-3"><Link href="/account/" className="btn btn-ghost !min-h-10">بياناتي</Link><Link href="/book/" className="btn btn-tape !min-h-10">احجز ميعاد</Link></div>
      </div>
      {list === null ? <p className="text-mute mt-6">بنجيب حجوزاتك…</p>
        : !list.length ? (
          <div className="mt-8 rounded-xl border-2 border-dashed border-line p-10 text-center">
            <p className="text-lg">مفيش حجوزات لسه.</p>
            <Link href="/book/" className="btn btn-ink mt-4">احجز أول ميعاد</Link>
          </div>
        ) : (
          <>
            {upcoming.length > 0 && <ul className="mt-6 grid gap-4 max-w-3xl">{upcoming.map(card)}</ul>}
            {past.length > 0 && (<><h2 className="text-2xl mt-10 text-mute">حجوزات قديمة أو ملغية</h2><ul className="mt-4 grid gap-4 max-w-3xl opacity-80">{past.map(card)}</ul></>)}
          </>
        )}
    </div>
  );
}

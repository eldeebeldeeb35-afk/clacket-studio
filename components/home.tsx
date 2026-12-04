"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AUDIENCES, SERVICES, dayLabel, todayStr, type AudienceId } from "@/lib/rules";
import { audienceCopy, faq, hero, steps } from "@/content/copy";
import { useLocations, usePhotos, useSlots } from "./data";
import { DayStrip } from "./daygrid";
import { LocationTile } from "./locations";
import { BASE } from "./shell";

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(t); }, []);
  return now;
}

export function HeroSlate() {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(todayStr()), []);
  return (
    <section className="mx-auto max-w-6xl px-4 pt-8 md:pt-12">
      <div className="relative">
        {/* the clapper stick, hinged at the right (start) edge in RTL */}
        <div className="clap-stick stripes h-12 md:h-16 rounded-t-xl border-4 border-ink" aria-hidden="true" />
        <div className="stripes h-6 md:h-8 border-x-4 border-ink" aria-hidden="true" />
        <div className="stage text-chalk rounded-b-xl border-4 border-t-0 border-ink px-5 md:px-10 pt-8 md:pt-10 pb-6">
          <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
            <h1 className="text-[2.6rem] leading-[1.15] md:text-7xl md:leading-[1.1] max-w-[14ch] order-1">{hero.title}</h1>
            <img src={`${BASE}/brand/logo-white.png`} alt="Studio Klakit" width={987} height={539}
              className="w-56 md:w-80 h-auto order-2 md:-mt-2 drop-shadow-[0_6px_24px_rgb(0_0_0/.6)]" />
          </div>
          <p className="flex items-center gap-2 text-chalk-dim text-sm mt-4">
            <span className="rec-dot inline-block w-2.5 h-2.5 rounded-full bg-rec" aria-hidden="true" />
            استوديو كلاكت، شغّال النهارده
          </p>
          <p className="text-chalk/85 text-lg md:text-xl mt-5 max-w-[52ch]">{hero.sub}</p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Link href="/book/" className="btn btn-tape text-lg">احجز ميعاد</Link>
            <Link href="/services/" className="btn btn-ghost text-chalk text-lg">شوف الخدمات والعروض</Link>
          </div>

          {/* slate fields, like the boxes written in chalk on a real clapperboard */}
          <dl className="mt-10 grid grid-cols-2 md:grid-cols-4 border-t slate-cell text-sm">
            <div className="py-3 pe-4 border-b md:border-b-0 border-e slate-cell"><dt className="text-chalk-dim">النهارده</dt><dd className="text-base font-bold mt-0.5">{today ? dayLabel(today) : "…"}</dd></div>
            <div className="py-3 px-4 border-b md:border-b-0 md:border-e slate-cell"><dt className="text-chalk-dim">المواعيد</dt><dd className="text-base font-bold mt-0.5">٨ الصبح لـ٢ بالليل</dd></div>
            <div className="py-3 pe-4 md:px-4 border-e slate-cell"><dt className="text-chalk-dim">الكاميرات</dt><dd className="text-base font-bold mt-0.5">٣ في نفس الوقت</dd></div>
            <div className="py-3 px-4"><dt className="text-chalk-dim">الدفع</dt><dd className="text-base font-bold mt-0.5">في الاستوديو</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}

export function WhoAreYou() {
  return (
    <section className="mx-auto max-w-6xl px-4 mt-16" aria-labelledby="who">
      <h2 id="who" className="text-3xl md:text-4xl">إنت مين؟</h2>
      <div className="mt-6 divide-y divide-line border-y border-line">
        {(Object.keys(AUDIENCES) as AudienceId[]).map((a) => (
          <Link key={a} href={`/for/${a}/`} className="group grid md:grid-cols-[12rem_1fr_auto] gap-x-8 gap-y-2 py-7 items-start hover:bg-card/70 -mx-4 px-4 rounded-lg">
            <span className="font-display text-3xl md:text-4xl group-hover:underline decoration-tape decoration-4 underline-offset-8">{AUDIENCES[a].name}</span>
            <span>
              <span className="block font-bold text-lg">{audienceCopy[a].title}</span>
              <span className="block text-mute mt-1 max-w-[60ch]">{audienceCopy[a].body}</span>
            </span>
            <span className="flex flex-wrap gap-2 md:justify-end md:max-w-64">
              {AUDIENCES[a].services.map((s) => <span key={s} className="rounded-full border border-ink/25 px-3 py-0.5 text-sm whitespace-nowrap">{SERVICES[s].name}</span>)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function TodayInStudio() {
  const now = useNow();
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(todayStr()), []);
  const slots = useSlots(today);
  return (
    <section className="mx-auto max-w-6xl px-4 mt-16" aria-labelledby="today">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="today" className="text-3xl md:text-4xl">النهارده في الاستوديو</h2>
          <p className="text-mute mt-1">الشاشة واحدة والكاميرات ٣. الأحمر محجوز، والنقط الغامقة كاميرات فاضية.</p>
        </div>
        <Link href="/book/" className="btn btn-ink">اختار ميعادك</Link>
      </div>
      <div className="mt-5 bg-card rounded-xl border border-line p-4">
        {slots ? <DayStrip slots={slots} now={now} /> : <p className="text-mute py-6 text-center">بنجيب مواعيد النهارده…</p>}
      </div>
    </section>
  );
}

export function LocationsPreview() {
  const locs = useLocations();
  const photos = usePhotos();
  const shown = (locs ?? []).slice(0, 6);
  return (
    <section className="mx-auto max-w-6xl px-4 mt-16" aria-labelledby="locs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="locs" className="text-3xl md:text-4xl">اللوكيشنات</h2>
          <p className="text-mute mt-1">حوالي ١٢ لوكيشن جوّه الاستوديو، تختار منهم وإنت بتحجز الإعلان.</p>
        </div>
        <Link href="/locations/" className="underline underline-offset-4">كل اللوكيشنات</Link>
      </div>
      {shown.length ? (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 gap-3">
          {shown.map((l) => <LocationTile key={l.id} loc={l} photo={photos.find((p) => p.locationId === l.id)} />)}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 md:grid-cols-3 gap-3" aria-label="صور اللوكيشنات لسه هتنزل">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] rounded-xl border-2 border-dashed border-line grid place-items-center text-mute text-sm text-center p-3">
              {i === 0 ? "صور اللوكيشنات هتنزل هنا قريب" : ""}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function HowToBook() {
  return (
    <section className="mx-auto max-w-6xl px-4 mt-16" aria-labelledby="how">
      <h2 id="how" className="text-3xl md:text-4xl">إزاي تحجز</h2>
      <ol className="mt-6 grid md:grid-cols-3 gap-6">
        {steps.map((s, i) => (
          <li key={i} className="border-t-4 border-ink pt-4">
            <span className="font-display text-5xl text-tape [-webkit-text-stroke:1.5px_var(--color-ink)]">{["١", "٢", "٣"][i]}</span>
            <h3 className="text-2xl mt-1">{s.title}</h3>
            <p className="text-mute mt-1">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Faq() {
  return (
    <section className="mx-auto max-w-3xl px-4 mt-16" aria-labelledby="faq">
      <h2 id="faq" className="text-3xl md:text-4xl">أسئلة بتتسأل كتير</h2>
      <div className="mt-6 divide-y divide-line border-y border-line">
        {faq.map((f) => (
          <details key={f.q} className="group py-4">
            <summary className="cursor-pointer list-none flex justify-between gap-4 font-bold text-lg">
              {f.q}<span aria-hidden="true" className="transition-transform group-open:rotate-45 text-2xl leading-none">+</span>
            </summary>
            <p className="text-mute mt-2 max-w-[65ch]">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

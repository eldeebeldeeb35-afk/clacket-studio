"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "./auth";
import { useSettings, waLink } from "./data";

export function Mark({ className = "" }: { className?: string }) {
  // a tiny clapperboard: striped stick on a dark board
  return (
    <svg viewBox="0 0 32 28" className={className} aria-hidden="true">
      <rect x="2" y="10" width="28" height="16" rx="2" fill="currentColor" />
      <g transform="rotate(-12 2 9)">
        <rect x="2" y="3" width="28" height="6" rx="1.5" fill="currentColor" />
        <path d="M7 3l-3 6M13 3l-3 6M19 3l-3 6M25 3l-3 6" stroke="#f4c430" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const LINKS = [
  { href: "/services/", label: "الخدمات والأسعار" },
  { href: "/locations/", label: "اللوكيشنات" },
  { href: "/my/", label: "حجوزاتي" },
];

export function Nav() {
  const { user, isAdmin, ready } = useAuth();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = isAdmin ? [...LINKS, { href: "/admin/", label: "لوحة الاستوديو" }] : LINKS;
  return (
    <header className="bg-paper/95 backdrop-blur border-b border-line sticky top-0 z-30">
      <div className="mx-auto max-w-6xl px-4 h-16 flex items-center gap-6">
        <Link href="/" className="flex items-center shrink-0" onClick={() => setOpen(false)} aria-label="استوديو كلاكت، الرئيسية">
          <img src={`${BASE}/brand/logo-gold.png`} alt="Studio Klakit" className="h-12 w-auto" width={987} height={539} />
        </Link>
        <nav className="hidden md:flex items-center gap-5 text-[0.95rem]">
          {links.map((l) => (
            <Link key={l.href} href={l.href}
              className={`hover:text-ink ${path?.startsWith(l.href) ? "text-tape font-bold" : "text-mute"}`}>{l.label}</Link>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-3">
          {ready && (user
            ? <button className="hidden md:inline text-mute hover:text-ink text-sm" onClick={() => signOut(auth)}>خروج</button>
            : <Link href="/account/" className="hidden md:inline text-mute hover:text-ink text-sm">دخول</Link>)}
          <Link href="/book/" className="btn btn-tape !min-h-10 !px-4 text-sm">احجز ميعاد</Link>
          <button className="md:hidden p-2 -me-2" aria-label="القايمة" aria-expanded={open} onClick={() => setOpen(!open)}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" /></svg>
          </button>
        </div>
      </div>
      {open && (
        <nav className="md:hidden border-t border-line px-4 py-3 flex flex-col gap-1 bg-paper">
          {links.map((l) => <Link key={l.href} href={l.href} className="py-2" onClick={() => setOpen(false)}>{l.label}</Link>)}
          {user
            ? <button className="py-2 text-start text-mute" onClick={() => { signOut(auth); setOpen(false); }}>خروج</button>
            : <Link href="/account/" className="py-2" onClick={() => setOpen(false)}>دخول / حساب جديد</Link>}
        </nav>
      )}
    </header>
  );
}

export function Footer() {
  const s = useSettings();
  return (
    <footer className="mt-20 bg-slate text-chalk">
      <div className="stripes-thin h-3" aria-hidden="true" />
      <div className="mx-auto max-w-6xl px-4 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <img src={`${BASE}/brand/logo-white.png`} alt="Studio Klakit" className="h-20 w-auto" width={987} height={539} />
          <p className="font-display text-2xl mt-2">استوديو كلاكت</p>
          <p className="text-chalk-dim mt-3 text-sm">مفتوح كل يوم من ٨ الصبح لـ٢ بالليل.</p>
        </div>
        <div className="text-sm space-y-1.5">
          {s.address && <p>{s.address}</p>}
          {s.mapsUrl && <a className="underline" href={s.mapsUrl} target="_blank" rel="noopener">افتح المكان على الخريطة</a>}
          {s.phone && <p>تليفون: <a href={`tel:${s.phone}`} dir="ltr">{s.phone}</a></p>}
        </div>
        <div className="flex md:justify-end items-start gap-3">
          {s.whatsapp && <a className="btn btn-tape" href={waLink(s.whatsapp, "أهلاً، عندي سؤال عن الحجز في استوديو كلاكت")} target="_blank" rel="noopener">كلّمنا واتساب</a>}
          <Link className="btn btn-ghost text-chalk" href="/book/">احجز ميعاد</Link>
        </div>
      </div>
    </footer>
  );
}

"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  GoogleAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signOut,
} from "firebase/auth";
import { doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { auth, db, phoneEmail } from "@/lib/firebase";
import { AUDIENCES, normalizePhone, type AudienceId } from "@/lib/rules";
import { useAuth } from "./auth";
import { useSettings, waLink } from "./data";

const ERR: Record<string, string> = {
  "auth/invalid-credential": "رقم الموبايل أو كلمة السر غلط.",
  "auth/wrong-password": "كلمة السر غلط.",
  "auth/user-not-found": "مفيش حساب بالرقم ده. اعمل حساب جديد.",
  "auth/email-already-in-use": "فيه حساب بالرقم ده قبل كده. ادخل بيه بدل ما تعمل جديد.",
  "auth/weak-password": "كلمة السر لازم تبقى ٦ حروف أو أرقام على الأقل.",
  "auth/too-many-requests": "محاولات كتير ورا بعض. استنى شوية وجرّب تاني.",
  "auth/popup-closed-by-user": "اتقفلت نافذة جوجل قبل ما تختار حسابك.",
  "auth/network-request-failed": "مفيش إنترنت. اتأكد من الاتصال وجرّب تاني.",
};
const msg = (e: unknown) => ERR[(e as { code?: string })?.code ?? ""] ?? "حصلت مشكلة. جرّب تاني.";

function AudiencePick({ value, onChange }: { value: string; onChange: (v: AudienceId) => void }) {
  return (
    <fieldset>
      <legend className="label">إنت مين؟</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(AUDIENCES) as AudienceId[]).map((a) => (
          <label key={a} className={`cursor-pointer rounded-full border-2 px-4 py-1.5 ${value === a ? "bg-tape text-tape-ink border-tape" : "border-line bg-card"}`}>
            <input type="radio" name="aud" className="sr-only" checked={value === a} onChange={() => onChange(a)} />{AUDIENCES[a].one}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AccountPage() {
  const { ready, user, profile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/my/";
  const settings = useSettings();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [phone, setPhone] = useState("");
  const [pw, setPw] = useState("");
  const [name, setName] = useState("");
  const [aud, setAud] = useState<AudienceId | "">("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (profile) { setName(profile.name); setPhone(profile.phone); setAud((profile.audience as AudienceId) || ""); }
  }, [profile]);

  useEffect(() => {
    if (ready && user && profile && params.get("next")) router.replace(next);
  }, [ready, user, profile, next, params, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const p = normalizePhone(phone);
    if (!p) { setErr("اكتب رقم موبايل مصري صح، زي ٠١٠١٢٣٤٥٦٧٨."); return; }
    if (mode === "signup" && name.trim().length < 2) { setErr("اكتب اسمك."); return; }
    setBusy(true);
    try {
      if (mode === "login") {
        await signInWithEmailAndPassword(auth, phoneEmail(p), pw);
      } else {
        const cred = await createUserWithEmailAndPassword(auth, phoneEmail(p), pw);
        await setDoc(doc(db, "users", cred.user.uid), { name: name.trim(), phone: p, audience: aud, email: "", createdAt: serverTimestamp() });
      }
      router.replace(next);
    } catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  }

  async function google() {
    setErr(""); setBusy(true);
    try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    const p = normalizePhone(phone);
    if (name.trim().length < 2) { setErr("اكتب اسمك."); return; }
    if (!p) { setErr("اكتب رقم موبايل مصري صح، زي ٠١٠١٢٣٤٥٦٧٨."); return; }
    if (!user) return;
    setBusy(true);
    try {
      if (profile) await updateDoc(doc(db, "users", user.uid), { name: name.trim(), phone: p, audience: aud });
      else await setDoc(doc(db, "users", user.uid), { name: name.trim(), phone: p, audience: aud, email: user.email ?? "", createdAt: serverTimestamp() });
      router.replace(next);
    } catch (e) { setErr(msg(e)); } finally { setBusy(false); }
  }

  if (!ready) return <p className="text-mute">لحظة…</p>;

  // signed in: complete or edit the profile (Google accounts need a phone number)
  if (user) {
    return (
      <form onSubmit={saveProfile} className="space-y-5 max-w-md">
        <h1 className="text-4xl">{profile ? "بياناتك" : "خطوة أخيرة"}</h1>
        {!profile && <p className="text-mute">اكتب اسمك ورقم موبايلك عشان الاستوديو يقدر يكلمك بخصوص الحجز.</p>}
        <div><label className="label" htmlFor="n">الاسم</label><input id="n" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></div>
        <div><label className="label" htmlFor="p">رقم الموبايل</label><input id="p" className="field" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="01xxxxxxxxx" /></div>
        <AudiencePick value={aud} onChange={setAud} />
        {err && <p role="alert" className="text-rec font-bold">{err}</p>}
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-ink" disabled={busy}>{profile ? "احفظ" : "احفظ وكمّل"}</button>
          <button type="button" className="btn btn-ghost" onClick={() => signOut(auth)}>خروج</button>
        </div>
      </form>
    );
  }

  return (
    <div className="max-w-md">
      <h1 className="text-4xl">{mode === "login" ? "ادخل على حسابك" : "اعمل حساب جديد"}</h1>
      <p className="text-mute mt-1">لازم حساب عشان تحجز وتتابع حجوزاتك.</p>

      <button type="button" onClick={google} disabled={busy} className="btn btn-ghost w-full mt-6 bg-card">
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z"/></svg>
        كمّل بحساب جوجل
      </button>

      <div className="flex items-center gap-3 my-6 text-mute text-sm"><span className="h-px flex-1 bg-line" />أو برقم الموبايل<span className="h-px flex-1 bg-line" /></div>

      <form onSubmit={submit} className="space-y-4">
        {mode === "signup" && (
          <div><label className="label" htmlFor="n">الاسم</label><input id="n" className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></div>
        )}
        <div><label className="label" htmlFor="p">رقم الموبايل</label><input id="p" className="field" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="01xxxxxxxxx" required /></div>
        <div><label className="label" htmlFor="pw">كلمة السر</label><input id="pw" type="password" className="field" dir="ltr" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={6} required /></div>
        {mode === "signup" && <AudiencePick value={aud} onChange={setAud} />}
        {err && <p role="alert" className="text-rec font-bold">{err}</p>}
        <button className="btn btn-ink w-full" disabled={busy}>{mode === "login" ? "ادخل" : "اعمل الحساب"}</button>
      </form>

      <p className="mt-5 text-center">
        {mode === "login"
          ? <>أول مرة؟ <button className="underline font-bold" onClick={() => { setMode("signup"); setErr(""); }}>اعمل حساب جديد</button></>
          : <>عندك حساب؟ <button className="underline font-bold" onClick={() => { setMode("login"); setErr(""); }}>ادخل</button></>}
      </p>
      {mode === "login" && (
        <p className="mt-3 text-center text-sm text-mute">
          نسيت كلمة السر؟ {settings.whatsapp
            ? <a className="underline" href={waLink(settings.whatsapp, "نسيت كلمة السر بتاعة حسابي على موقع كلاكت")} target="_blank" rel="noopener">كلّم الاستوديو على واتساب</a>
            : "كلّم الاستوديو."}
        </p>
      )}
    </div>
  );
}

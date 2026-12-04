"use client";
import Link from "next/link";
import { AUDIENCES, SERVICES, type AudienceId, type ServiceId } from "@/lib/rules";
import { serviceCopy } from "@/content/copy";
import { money, useSettings } from "./data";

export function ServiceList({ only, audience }: { only?: ServiceId[]; audience?: AudienceId }) {
  const s = useSettings();
  const ids = only ?? (Object.keys(SERVICES) as ServiceId[]);
  return (
    <div className="divide-y divide-line border-y border-line">
      {ids.map((id) => {
        const who = (Object.keys(AUDIENCES) as AudienceId[]).filter((a) => AUDIENCES[a].services.includes(id));
        const price = s.prices[id];
        return (
          <article key={id} className="py-7 grid md:grid-cols-[1fr_14rem] gap-4">
            <div>
              <h3 className="text-3xl">{SERVICES[id].name}</h3>
              <p className="mt-2 max-w-[62ch]">{serviceCopy[id]}</p>
              {!audience && <p className="text-mute text-sm mt-2">لـ{who.map((a) => AUDIENCES[a].name).join(" و")}</p>}
            </div>
            <div className="md:text-start flex md:flex-col gap-3 md:gap-2 items-center md:items-stretch">
              <p className="text-xl font-bold">{price ? <>{money(price)} <span className="text-mute text-base font-normal">للساعة</span></> : <span className="text-mute text-base font-normal">السعر هيتحدد قريب</span>}</p>
              <Link href={`/book/?service=${id}${audience ? `&audience=${audience}` : ""}`} className="btn btn-ink">احجز {SERVICES[id].name}</Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function Packages() {
  const s = useSettings();
  if (!s.packages.trim()) return null;
  return (
    <section className="mt-12 rounded-xl bg-slate text-chalk p-6 md:p-8">
      <h2 className="text-3xl">العروض والباقات</h2>
      <p className="mt-3 whitespace-pre-line max-w-[65ch]">{s.packages}</p>
    </section>
  );
}

export function Equipment() {
  const s = useSettings();
  return (
    <section className="mt-12">
      <h2 className="text-3xl">المعدات</h2>
      <p className="mt-2 whitespace-pre-line max-w-[65ch]">{s.equipment.trim() || "سبورة ذكية واحدة، و٣ كاميرات، وفريق يقدر يصوّر ٣ حاجات في نفس الوقت."}</p>
    </section>
  );
}

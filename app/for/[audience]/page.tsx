import Link from "next/link";
import { notFound } from "next/navigation";
import { AUDIENCES, type AudienceId } from "@/lib/rules";
import { audienceCopy } from "@/content/copy";
import { ServiceList } from "@/components/services";

export function generateStaticParams() {
  return (Object.keys(AUDIENCES) as AudienceId[]).map((audience) => ({ audience }));
}

export async function generateMetadata({ params }: { params: Promise<{ audience: string }> }) {
  const { audience } = await params;
  const a = AUDIENCES[audience as AudienceId];
  return { title: a ? `${a.name} | استوديو كلاكت` : "استوديو كلاكت" };
}

export default async function AudiencePage({ params }: { params: Promise<{ audience: string }> }) {
  const { audience } = await params;
  const id = audience as AudienceId;
  const a = AUDIENCES[id];
  if (!a) notFound();
  const c = audienceCopy[id];
  return (
    <section className="mx-auto max-w-5xl px-4 pt-10">
      <p className="text-mute">استوديو كلاكت لـ{a.name}</p>
      <h1 className="text-4xl md:text-6xl mt-1 max-w-[18ch]">{c.title}</h1>
      <p className="text-lg mt-4 max-w-[60ch]">{c.body}</p>
      <div className="flex flex-wrap gap-3 mt-6">
        <Link href={`/book/?audience=${id}`} className="btn btn-tape">احجز ميعاد</Link>
        <Link href="/locations/" className="btn btn-ghost">شوف اللوكيشنات</Link>
      </div>
      <h2 className="text-3xl mt-14">الخدمات لـ{a.name}</h2>
      <div className="mt-4"><ServiceList only={a.services} audience={id} /></div>
    </section>
  );
}

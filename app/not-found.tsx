import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl px-4 pt-20 text-center">
      <h1 className="text-5xl">الصفحة دي مش موجودة</h1>
      <Link href="/" className="btn btn-ink mt-6">ارجع للرئيسية</Link>
    </section>
  );
}

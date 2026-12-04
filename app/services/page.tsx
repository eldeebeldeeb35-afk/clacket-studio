import { Equipment, Packages, ServiceList } from "@/components/services";

export const metadata = { title: "الخدمات والأسعار | استوديو كلاكت" };

export default function ServicesPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 pt-10">
      <h1 className="text-4xl md:text-5xl">الخدمات والعروض</h1>
      <p className="text-mute mt-2 max-w-[60ch]">الحجز بالساعة، من ٨ الصبح لـ٢ بالليل كل يوم. الأسعار للساعة، والدفع في الاستوديو.</p>
      <div className="mt-8"><ServiceList /></div>
      <Packages />
      <Equipment />
    </section>
  );
}

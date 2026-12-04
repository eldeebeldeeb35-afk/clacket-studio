import { LocationsGallery } from "@/components/locations";

export const metadata = { title: "اللوكيشنات | استوديو كلاكت" };

export default function LocationsPage() {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-10">
      <h1 className="text-4xl md:text-5xl">اللوكيشنات</h1>
      <p className="text-mute mt-2 max-w-[60ch]">أركان وخلفيات جوّه الاستوديو. اختار اللي يناسب إعلانك وإنت بتحجز، وينفع أكتر من حد يصوّر في نفس اللوكيشن.</p>
      <LocationsGallery />
    </section>
  );
}

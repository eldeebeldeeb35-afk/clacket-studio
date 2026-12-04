import { AdminPage } from "@/components/admin";

export const metadata = { title: "لوحة الاستوديو | استوديو كلاكت", robots: { index: false } };

export default function Page() {
  return <section className="mx-auto max-w-6xl px-4 pt-10"><AdminPage /></section>;
}

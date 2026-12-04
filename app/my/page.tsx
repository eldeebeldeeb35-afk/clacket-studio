import { MyBookings } from "@/components/my";

export const metadata = { title: "حجوزاتي | استوديو كلاكت" };

export default function Page() {
  return <section className="mx-auto max-w-6xl px-4 pt-10"><MyBookings /></section>;
}

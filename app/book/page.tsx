import { Suspense } from "react";
import { BookPage } from "@/components/book";

export const metadata = { title: "احجز ميعاد | استوديو كلاكت" };

export default function Page() {
  return <section className="mx-auto max-w-6xl px-4 pt-10"><Suspense><BookPage /></Suspense></section>;
}

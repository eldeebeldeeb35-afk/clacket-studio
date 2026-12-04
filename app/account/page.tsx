import { Suspense } from "react";
import { AccountPage } from "@/components/account";

export const metadata = { title: "حسابك | استوديو كلاكت" };

export default function Page() {
  return <section className="mx-auto max-w-6xl px-4 pt-10"><Suspense><AccountPage /></Suspense></section>;
}

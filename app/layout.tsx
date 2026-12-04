import type { Metadata, Viewport } from "next";
import { Noto_Kufi_Arabic, Reem_Kufi } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth";
import { Nav, Footer } from "@/components/shell";

// Kufic faces shared with the owner's other sites
const reem = Reem_Kufi({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-reem", display: "swap" });
const notoKufi = Noto_Kufi_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-noto-kufi", display: "swap" });

export const viewport: Viewport = { themeColor: "#0d0b09", width: "device-width", initialScale: 1 };

export const metadata: Metadata = {
  title: "استوديو كلاكت Studio Klakit | احجز ساعة تصوير",
  description: "احجز ساعة تصوير في استوديو كلاكت: تصوير شاشة للمدرسين، إعلانات، تصوير عيادات وتصوير برّه الاستوديو. كل يوم من ٨ الصبح لـ٢ بالليل.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${reem.variable} ${notoKufi.variable}`}>
      <body className="min-h-screen flex flex-col">
        <AuthProvider>
          <Nav />
          <main className="flex-1">{children}</main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}

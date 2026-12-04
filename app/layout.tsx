import type { Metadata } from "next";
import { Lalezar, IBM_Plex_Sans_Arabic } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/auth";
import { Nav, Footer } from "@/components/shell";

const lalezar = Lalezar({ subsets: ["arabic", "latin"], weight: "400", variable: "--font-lalezar" });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "700"], variable: "--font-plex" });

export const metadata: Metadata = {
  title: "استوديو كلاكت Studio Klakit | احجز ساعة تصوير",
  description: "احجز ساعة تصوير في استوديو كلاكت: تصوير شاشة للمدرسين، إعلانات، تصوير عيادات وتصوير برّه الاستوديو. كل يوم من ٨ الصبح لـ٢ بالليل.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={`${lalezar.variable} ${plex.variable}`}>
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

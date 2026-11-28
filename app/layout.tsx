import type { Metadata, Viewport } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";

const sarabun = Sarabun({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-sarabun",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ติว ก.พ. ภาค ก.",
  description: "แบบฝึกหัดและข้อสอบ ก.พ. ภาค ก. ย้อนหลังพร้อมเฉลย",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "ติว ก.พ.", statusBarStyle: "default" },
  icons: { icon: "/icon-192.png", apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#7c4dff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className={sarabun.variable}>
      <body>
        <div id="app" className="mx-auto max-w-6xl px-3.5 pt-3.5 pb-10">
          {children}
        </div>
      </body>
    </html>
  );
}

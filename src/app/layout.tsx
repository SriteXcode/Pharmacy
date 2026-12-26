import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";
import { SessionRefresher } from "@/components/SessionRefresher";

export const metadata: Metadata = {
  title: "UP FSDA Pharmacy Compliance Platform | Circular FSDA/OC/2026-27/3208",
  description:
    "Independent public websites, weekly medicine stock updates, hospital PTR/PTC/MRP disclosure, and counter QR standees for UP pharmacies.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <body
        className="min-h-full bg-white font-sans text-slate-900"
        suppressHydrationWarning
      >
        <ToastProvider>
          <SessionRefresher />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import {
  JetBrains_Mono,
  Noto_Sans_Devanagari,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";
import { SessionRefresher } from "@/components/SessionRefresher";
import { RouteTransitionLoader } from "@/components/RouteTransitionLoader";

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const devanagariSans = Noto_Sans_Devanagari({
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-devanagari",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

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
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`h-full antialiased ${jakartaSans.variable} ${devanagariSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-white font-sans text-slate-900"
        suppressHydrationWarning
      >
        <ToastProvider>
          <SessionRefresher />
          <RouteTransitionLoader />
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}

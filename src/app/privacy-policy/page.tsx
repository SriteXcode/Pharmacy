import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy | DigitalPharmacy",
  description:
    "How DigitalPharmacy collects, displays, protects, and manages pharmacy compliance records and account data.",
};

const BRAND_NAME = process.env.NEXT_PUBLIC_BRAND_NAME || "DigitalPharmacy";

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#143310] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to {BRAND_NAME}
          </Link>
          <div className="flex items-center gap-4 text-xs font-bold">
            <Link
              href="/refund-policy"
              className="text-slate-600 hover:text-[#15803D]"
            >
              Refund &amp; Cancellation Policy
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-xs font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
            <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Privacy Policy — {BRAND_NAME}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Last updated: December 30, 2026
          </p>

          <div className="mt-6 space-y-6 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                1. Public Compliance Information vs. Private Account Data
              </h2>
              <p>
                {BRAND_NAME} provides UP FSDA compliance websites for retail
                medical stores and hospital pharmacies. Information entered for
                public statutory disclosure—including store name, licensed
                address, Form 20/21/20B/21B drug licence details, UPPC
                registered pharmacist details, and weekly medicine availability—is
                intentionally published without visitor login as mandated by UP
                FSDA Circular No. FSDA/OC/2026-27/3208.
              </p>
              <p>
                Private administrative data—including dashboard login emails,
                password hashes, email OTP tokens, staff account permissions,
                activity audit logs, and reminder preferences—is strictly
                protected and never exposed on public store pages.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                2. How We Use Information
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  Operating independent pharmacy subdomains, custom domains, and
                  billing counter QR standees.
                </li>
                <li>
                  Sending registration welcome credentials emails, email OTP
                  verification codes for password changes, and automated weekly
                  stock update reminders (Web Push, Email, or WhatsApp Cloud API).
                </li>
                <li>
                  Moderating visitor reviews submitted on pharmacy or platform
                  pages and maintaining store change logs for store owners.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                3. Security &amp; Data Protection
              </h2>
              <p>
                All traffic is served over HTTPS. Passwords are hashed using
                bcrypt, authentication uses HttpOnly signed session cookies with
                refresh token rotation, and password-change OTPs are HMAC-hashed
                with automatic 10-minute expiration and rate limiting. We never
                sell or rent store or visitor data to third-party advertisers.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                4. Third-Party Infrastructure
              </h2>
              <p>
                We rely strictly on essential infrastructure services: MongoDB
                database hosting, Cloudinary for store logos and compliance PDF/image
                storage, SMTP providers for transactional emails, optional Upstash
                Redis for rate limiting/caching, and Meta WhatsApp Cloud API when
                enabled for reminders.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                5. Account &amp; Data Deletion Requests
              </h2>
              <p>
                Pharmacy owners may export stock data, deactivate staff users, or
                request account/subscription cancellation anytime. For privacy
                questions or data deletion requests, contact us at{" "}
                <a
                  href="mailto:riteshg0fficial@gmail.com"
                  className="font-bold text-[#15803D] underline"
                >
                  riteshg0fficial@gmail.com
                </a>{" "}
                or WhatsApp/Call <strong>+91 8299821825</strong>.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

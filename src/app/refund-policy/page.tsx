import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, RefreshCw } from "lucide-react";

export const metadata: Metadata = {
  title: "Refund & Anytime Cancellation Policy | DigitalPharmacy",
  description:
    "DigitalPharmacy anytime cancellation policy, zero lock-in terms, and 7-day refund eligibility.",
};

const BRAND_NAME = process.env.NEXT_PUBLIC_BRAND_NAME || "DigitalPharmacy";

export default function RefundPolicyPage() {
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
              href="/privacy-policy"
              className="text-slate-600 hover:text-[#15803D]"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-xs font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
            <RefreshCw className="h-3.5 w-3.5" /> Refund &amp; Cancellation Policy
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
            Anytime Cancellation &amp; Refund Policy
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Last updated: December 30, 2026
          </p>

          <div className="mt-5 rounded-2xl border border-[#BBF7D0] bg-[#F7FEE7] p-4">
            <div className="flex items-start gap-2.5 text-xs font-bold text-[#143310] sm:text-sm">
              <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#15803D]" />
              <div>
                <p>Anytime Cancellation Available — Zero Lock-In</p>
                <p className="mt-0.5 text-xs font-medium text-[#183B12]">
                  Cancel your monthly subscription anytime with no cancellation
                  fee or penalty. Your pharmacy website remains active until the
                  end of your paid billing cycle.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-6 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                1. Anytime Cancellation
              </h2>
              <p>
                All {BRAND_NAME} monthly plans operate with{" "}
                <strong>anytime cancellation</strong> and zero long-term
                contracts. You may request cancellation before your next monthly
                renewal date via WhatsApp (<strong>+91 8299821825</strong>) or
                email (
                <a
                  href="mailto:riteshg0fficial@gmail.com"
                  className="font-bold text-[#15803D] underline"
                >
                  riteshg0fficial@gmail.com
                </a>
                ). No future charges will be billed after cancellation, and
                your portal stays live through the end of the current paid month.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                2. Conditional Refund Policy (Upon Approval)
              </h2>
              <ul className="list-disc space-y-1.5 pl-5">
                <li>
                  <strong>Refund Only When Accepted:</strong> Subscription refunds
                  are reviewed on a case-by-case basis and processed{" "}
                  <strong>
                    only if the refund request is verified and accepted
                  </strong>{" "}
                  by our billing team (such as duplicate payments or verified
                  failure to provision the committed UP FSDA portal).
                </li>
                <li>
                  <strong>Setup Charges Non-Refundable:</strong> Any one-time
                  setup, onboarding, configuration, custom domain setup, or
                  Physical QR Kit printing/dispatch charge is{" "}
                  <strong>strictly non-refundable</strong>.
                </li>
              </ul>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                3. Physical QR Kit &amp; Custom Domains
              </h2>
              <p>
                Printable counter QR standees are included digitally with active
                plans. Any Physical Counter QR Kit printing/courier fee and any
                onboarding setup charges are non-refundable, while monthly
                software subscription cancellation remains available anytime prior
                to the next billing date.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-extrabold text-slate-900">
                4. Refund Processing Timeline
              </h2>
              <p>
                Once a refund request is reviewed and accepted, it is initiated
                within 48 hours and credited to your original payment method
                (UPI, card, or bank transfer) within{" "}
                <strong>5–7 business days</strong>. To request cancellation or a
                refund review, message <strong>+91 8299821825</strong> or write
                to{" "}
                <a
                  href="mailto:riteshg0fficial@gmail.com"
                  className="font-bold text-[#15803D] underline"
                >
                  riteshg0fficial@gmail.com
                </a>{" "}
                with your store name and registered email.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

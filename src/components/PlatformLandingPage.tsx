"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  CalendarCheck2,
  Check,
  ChevronDown,
  Crown,
  ExternalLink,
  FileCheck2,
  FileText,
  Globe,
  Languages,
  Loader2,
  LockOpen,
  Mail,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  UserCheck,
  X,
} from "lucide-react";
import { UP_DISTRICTS } from "@/lib/up-districts";
import {
  formatInr,
  PLAN_FEATURE_META,
  type PlanDTO,
  type PlanTierKey,
} from "@/lib/plans";
import { useToast } from "@/components/ToastProvider";
import { ScrollReveal } from "@/components/ScrollReveal";
import {
  OFFICIAL_ORDER_PDF_URL,
  toViewableDocumentUrl,
} from "@/lib/media-url";

interface PlatformLandingPageProps {
  plans: PlanDTO[];
  retailDemoSlug: string;
  hospitalDemoSlug: string;
}

const BRAND_NAME = process.env.NEXT_PUBLIC_BRAND_NAME || "DigitalPharmacy";
const SUPPORT_PHONE_DISPLAY = "+91 8299821825";
const SUPPORT_WHATSAPP = (
  process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "918299821825"
).replace(/[^0-9]/g, "");
const SUPPORT_EMAIL =
  process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "riteshg0fficial@gmail.com";

const MANDATORY_RULES = [
  {
    num: "01",
    title: "Zero-Login Open Public Website",
    titleHi: "बिना लॉगिन/OTP वाली पब्लिक वेबसाइट",
    desc: "Accessible instantly by patients and Drug Inspectors across all 75 UP districts with zero login or OTP barrier.",
    tone: "bg-[#EEF5FF] text-[#1D4ED8]",
  },
  {
    num: "02",
    title: "Drug Licence & Premises Display",
    titleHi: "वैध ड्रग लाइसेंस व प्रतिष्ठान विवरण",
    desc: "Clearly shows firm name, Form 20 / 21 / 20B / 21B licence numbers, validity dates, proprietor, and licensed address.",
    tone: "bg-[#FEF4E4] text-[#B45309]",
  },
  {
    num: "03",
    title: "UPPC Registered Pharmacist",
    titleHi: "UPPC पंजीकृत फार्मासिस्ट विवरण व फ़ोटो",
    desc: "Displays appointed pharmacist's full name, qualification, UPPC registration number, duty timings, and clear photo.",
    tone: "bg-[#EAF8EE] text-[#15803D]",
  },
  {
    num: "04",
    title: "Weekly Stock Update (Every 7 Days)",
    titleHi: "हर 7 दिन में दवा स्टॉक अपडेट",
    desc: "Publish available medicine stock with last-updated timestamp plus automated Phone Push, Email & WhatsApp alerts.",
    tone: "bg-[#EFEFFE] text-[#4338CA]",
  },
  {
    num: "05",
    title: "Billing Counter URL & Scannable QR",
    titleHi: "बिलिंग काउंटर पर वेबसाइट लिंक व QR स्टैंडी",
    desc: "Print-ready A4/A5 QR standee and PNG download ready to place on your billing counter for instant scanning.",
    tone: "bg-[#FCECF3] text-[#BE185D]",
  },
  {
    num: "06",
    title: "Hospital Pricing (PTR / PTC / MRP)",
    titleHi: "हॉस्पिटल फार्मेसी हेतु PTR, PTC व MRP",
    desc: "Hospital & indoor pharmacies publish Manufacturer, Brand, Generic Salt, PTR (Retailer), PTC (Consumer), and MRP.",
    tone: "bg-[#FDEEE7] text-[#C2410C]",
  },
];

const REVIEWS = [
  {
    name: "Rajeev Kumar Sharma",
    store: "Sharma Medical Store, Lucknow",
    type: "Retail Basic → Retail Pro",
    quote:
      "During our district Drug Inspector visit, scanning our billing counter QR immediately opened our Form 20/21, pharmacist UPPC card, and updated stock. Setup took less than a day.",
  },
  {
    name: "Anil Kumar Verma",
    store: "Arogya Medical & Hospital Pharmacy, Azamgarh",
    type: "Hospital Compliance Pro",
    quote:
      "Hospital PTR, PTC, and MRP columns work smoothly alongside our multi-shift pharmacist credentials. The Excel upload saves us hours every week.",
  },
  {
    name: "Dr. Pradeep Tiwari",
    store: "Sanjeevani Care Pharmacy, Varanasi",
    type: "Retail Pro",
    quote:
      "We connected our own custom domain and added our billing staff with stock-only access while keeping licences protected. Weekly WhatsApp reminders ensure we never miss the 7-day window.",
  },
];

const FAQS = [
  {
    q: "Is a public website mandatory for every medical store in UP?",
    a: "Yes. Under UP FSDA Circular No. FSDA/OC/2026-27/3208 (effective Nov 1, 2026), all licensed retail medical stores and hospital-attached pharmacies across all 75 UP districts must maintain a no-login public webpage, weekly stock updates (every 7 days), and a billing counter QR standee.",
  },
  {
    q: "How do I get a trial subdomain preview for my store?",
    a: "Trial subdomains are private and provided only on request after contacting our team. Submit the Request Preview form below or message us on WhatsApp (+91 8299821825) — we will prepare your live trial subdomain and share the link directly with you.",
  },
  {
    q: "What is the difference between a subdomain and a custom domain?",
    a: "A subdomain (included on all plans) gives your store an independent address like yourstore.fsdacomply.in. On Retail Pro and Hospital Compliance Pro, we can also connect your own custom domain like www.yourstore.in with automatic HTTPS SSL.",
  },
  {
    q: "Can I update medicine stock from my phone or existing billing software?",
    a: "Yes! You can edit stock quantities directly from your mobile browser or export an Excel (.xlsx) sheet from your billing software and bulk upload it in seconds. Retail Pro & Hospital Pro also allow custom columns like Batch No., Expiry, Rack, and HSN.",
  },
  {
    q: "What features are locked on Retail Basic, and how do I upgrade?",
    a: "Retail Basic covers all core FSDA rules (open site, licences, pharmacist, weekly stock, QR standee, free push & email reminders). Pro features — Custom Domain, Document Vault, Custom Medicine Columns, Team Staff Access, WhatsApp Alerts, and Hospital PTR/PTC Mode — unlock instantly once you upgrade through our support team.",
  },
];

export function PlatformLandingPage({
  plans,
  retailDemoSlug,
  hospitalDemoSlug,
}: PlatformLandingPageProps) {
  const toast = useToast();
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [orderPdfOpen, setOrderPdfOpen] = useState(false);
  const [loggedInTarget, setLoggedInTarget] = useState<{
    href: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        const u = data.user as { role?: string; pharmacyId?: string | null };
        if (u.role === "superadmin") {
          setLoggedInTarget({ href: "/admin", label: "Dashboard" });
        } else if (u.pharmacyId) {
          setLoggedInTarget({ href: "/dashboard", label: "Dashboard" });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [submittedLead, setSubmittedLead] = useState<{
    storeName: string;
    whatsappUrl: string;
  } | null>(null);

  const [leadForm, setLeadForm] = useState({
    storeName: "",
    storeType: "retail" as "retail" | "hospital",
    district: "Lucknow",
    contactName: "",
    phone: "",
    email: "",
    plan: (plans[1]?.tier || "retail_pro") as PlanTierKey,
    requestType: "preview" as "preview" | "onboarding",
    notes: "",
  });

  const lowestPrice = Math.min(...plans.map((p) => p.priceInr));

  const selectPlanAndScroll = (tier: PlanTierKey) => {
    setLeadForm((prev) => ({
      ...prev,
      plan: tier,
      storeType: tier === "hospital_pro" ? "hospital" : prev.storeType,
    }));
    document
      .getElementById("request-preview")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(leadForm),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit your request.");
        return;
      }
      const chosenPlan = plans.find((p) => p.tier === leadForm.plan);
      const waText = `Hi ${BRAND_NAME}, I submitted a ${
        leadForm.requestType === "preview"
          ? "Trial Subdomain Preview"
          : "24-Hr Onboarding"
      } request.\nStore: ${leadForm.storeName} (${leadForm.storeType.toUpperCase()})\nDistrict: ${leadForm.district}\nPlan: ${chosenPlan?.name || leadForm.plan} (${formatInr(chosenPlan?.priceInr || 1999)})\nContact: ${leadForm.contactName} (${leadForm.phone})`;
      const whatsappUrl = `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
        waText
      )}`;
      setSubmittedLead({ storeName: leadForm.storeName, whatsappUrl });
      toast.success("Request submitted! Our team will contact you shortly.");
      setLeadForm({
        storeName: "",
        storeType: "retail",
        district: "Lucknow",
        contactName: "",
        phone: "",
        email: "",
        plan: leadForm.plan,
        requestType: "preview",
        notes: "",
      });
    } catch {
      toast.error("Network error while submitting request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* TOP NAVIGATION */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#9AE655] text-[#0E280A] shadow-xs">
              <div className="flex h-6 w-6 items-center justify-center rounded-md border-2 border-[#0E280A]">
                <Plus className="h-4 w-4 stroke-[3]" />
              </div>
            </div>
            <div>
              <p className="text-base font-black tracking-tight text-slate-900">
                {BRAND_NAME}
              </p>
              <p className="text-[11px] font-semibold text-slate-500">
                UP FSDA Circular 3208 Portal
              </p>
            </div>
          </Link>

          <nav className="hidden items-center gap-5 text-xs font-bold text-slate-600 md:flex">
            <a href="#rules" className="hover:text-slate-950">
              7 Mandatory Rules
            </a>
            <a href="#demos" className="hover:text-slate-950">
              Live Demos
            </a>
            <a href="#plans" className="hover:text-slate-950">
              Plans &amp; Pricing
            </a>
            <a href="#reviews" className="hover:text-slate-950">
              Reviews
            </a>
            <a href="#faq" className="hover:text-slate-950">
              FAQ
            </a>
            <a href="#contact" className="hover:text-slate-950">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === "en" ? "hi" : "en")}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <Languages className="h-3.5 w-3.5 text-[#143310]" />
              {lang === "en" ? "हिन्दी" : "English"}
            </button>
            <Link
              href={loggedInTarget ? loggedInTarget.href : "/login"}
              className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              {loggedInTarget ? loggedInTarget.label : "Admin Login"}
            </Link>
            <a
              href="#request-preview"
              className="inline-flex items-center gap-1 rounded-full bg-[#143310] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1e4a18]"
            >
              Request Preview
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1220px] space-y-14 px-4 py-6 sm:px-6">
        {/* HERO BANNER */}
        <section className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#A7EC68] via-[#97E452] to-[#84D83B] p-6 shadow-sm sm:p-10">
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-white/15" />
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/15" />

          <div className="relative grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#143310]/10 px-3.5 py-1.5 text-xs font-bold text-[#143310]">
                <ShieldCheck className="h-3.5 w-3.5" />
                UP FSDA Circular FSDA/OC/2026-27/3208 • All 75 Districts
              </span>

              <h1 className="mt-4 text-3xl font-black tracking-tight text-[#0D2709] sm:text-5xl">
                {lang === "en"
                  ? "Make Your Pharmacy UP FSDA Compliant in 24 Hours"
                  : "24 घंटे में अपनी फार्मेसी को UP FSDA नियमों के अनुरूप बनाएं"}
              </h1>

              <p className="mt-4 max-w-2xl text-sm font-medium leading-relaxed text-[#183B12] sm:text-base">
                {lang === "en"
                  ? "Complete zero-login public pharmacy website, Drug Licence & UPPC Pharmacist profile, weekly medicine stock updater, Hospital PTR/PTC/MRP pricing, and printable billing counter QR standee — starting at just"
                  : "बिना लॉगिन वाली पब्लिक वेबसाइट, ड्रग लाइसेंस व UPPC फार्मासिस्ट प्रोफ़ाइल, साप्ताहिक दवा स्टॉक पोर्टल, हॉस्पिटल PTR/PTC/MRP और काउंटर QR स्टैंडी — शुरुआती कीमत मात्र"}{" "}
                <strong className="font-black text-[#0D2709]">
                  {formatInr(lowestPrice)}/year
                </strong>
                .
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#request-preview"
                  className="inline-flex items-center gap-2 rounded-full bg-[#143310] px-6 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#1e4a18]"
                >
                  Request Private Trial Preview
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href={`/p/${retailDemoSlug}`}
                  target="_blank"
                  className="inline-flex items-center gap-2 rounded-full bg-white/90 px-5 py-3 text-xs font-bold text-[#0D2709] hover:bg-white"
                >
                  <Store className="h-4 w-4" />
                  Retail Store Demo
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={`/p/${hospitalDemoSlug}`}
                  target="_blank"
                  className="inline-flex items-center gap-2 rounded-full bg-white/90 px-5 py-3 text-xs font-bold text-[#0D2709] hover:bg-white"
                >
                  <Building2 className="h-4 w-4" />
                  Hospital Demo (PTR/PTC)
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => setOrderPdfOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-[#143310]/25 bg-[#143310]/10 px-5 py-3 text-xs font-bold text-[#0D2709] hover:bg-[#143310]/15"
                >
                  <FileText className="h-4 w-4" />
                  Official Order (PDF)
                </button>
              </div>
            </div>

            {/* Right Readiness Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white p-5 shadow-xl shadow-[#143310]/10 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Inspection Enforcement Alert
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    <AlertTriangle className="h-3 w-3" />
                    7-Day Notice Risk
                  </span>
                </div>

                <h2 className="mt-2 text-lg font-extrabold text-slate-900">
                  Everything Drug Inspectors Check in One Link
                </h2>

                <ul className="mt-4 space-y-2.5 text-xs text-slate-700">
                  {[
                    "Open Public Webpage (Zero Login / Zero OTP)",
                    "Form 20 / 21 / 20B / 21B Licences & Premises Address",
                    "UPPC Pharmacist Photo, Reg No. & Duty Timings",
                    "Weekly Stock Update with Timestamp & Push/WhatsApp Alerts",
                    "A4/A5 Counter QR Standee + Custom Domain Support",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                      <span className="font-semibold">{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex items-center justify-between rounded-xl border border-[#DCFCE7] bg-[#F7FEE7] px-4 py-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#15803D]">
                      Starting Plan
                    </p>
                    <p className="text-lg font-black text-[#0D2709]">
                      {formatInr(lowestPrice)}{" "}
                      <span className="text-xs font-semibold text-slate-600">
                        / year
                      </span>
                    </p>
                  </div>
                  <a
                    href="#plans"
                    className="rounded-xl bg-[#143310] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e4a18]"
                  >
                    Compare Plans
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7 MANDATORY RULES + HINDI SUMMARY */}
        <ScrollReveal>
        <section id="rules" className="scroll-mt-20 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="rounded-full bg-[#EAF8EE] px-3 py-1 text-[11px] font-bold text-[#15803D]">
                Effective Nov 1, 2026 • FSDA/OC/2026-27/3208
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                7 Mandatory UP FSDA Rules Covered Automatically
              </h2>
            </div>
            <a
              href="https://fsdaup.gov.in"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#15803D] underline"
            >
              Official Portal: fsdaup.gov.in
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MANDATORY_RULES.map((rule) => (
              <div
                key={rule.num}
                className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5"
              >
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-black ${rule.tone}`}
                >
                  {rule.num}
                </span>
                <h3 className="mt-3 text-base font-extrabold text-slate-900">
                  {lang === "en" ? rule.title : rule.titleHi}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {rule.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Rule 7 / Penalty + Hindi Summary Banner */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div className="space-y-1.5 text-xs leading-relaxed text-slate-800">
                <p className="text-sm font-extrabold text-amber-950">
                  Rule 7 — Inspection Enforcement &amp; Penalty Warning
                </p>
                <p>
                  Regional Drug Inspectors and Assistant Commissioners (Drugs)
                  are conducting district verification drives. Non-compliant
                  stores risk a <strong>7-day show-cause notice</strong> and drug
                  licence suspension proceedings.
                </p>
                <p className="border-t border-amber-200/70 pt-2 text-[11px] font-medium text-amber-950">
                  <strong>हिन्दी सारांश:</strong> उत्तर प्रदेश के सभी 75 जिलों के
                  रिटेल मेडिकल स्टोर व हॉस्पिटल फार्मेसी के लिए बिना लॉगिन वाली
                  पब्लिक वेबसाइट, फॉर्म 20/21, UPPC फार्मासिस्ट फ़ोटो, 7-दिवसीय
                  स्टॉक अपडेट और बिलिंग काउंटर QR कोड अनिवार्य है।
                </p>
              </div>
            </div>
          </div>
        </section>
        </ScrollReveal>

        {/* LIVE DEMOS & FEATURES SHOWCASE */}
        <ScrollReveal delayMs={60}>
        <section id="demos" className="scroll-mt-20 space-y-5">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-900">
              See Live Storefront Demos Before You Order
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Every pharmacy gets its own independent subdomain/custom domain,
              searchable stock portal, bilingual view, and custom theme/layout.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF8EE] px-3 py-1 text-xs font-bold text-[#15803D]">
                    <Store className="h-3.5 w-3.5" /> Retail Medical Store Mode
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    /p/{retailDemoSlug}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Retail Pharmacy Live Preview
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Built for retail chemists &amp; medical stores: zero-login
                  medicine search with autocomplete, MRP &amp; availability
                  cards, Form 20/21 licences, UPPC pharmacist card, and counter
                  QR standee.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={`/p/${retailDemoSlug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#143310] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e4a18]"
                >
                  Open Retail Demo
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <a
                  href="#request-preview"
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Request Trial For My Store
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
                    <Building2 className="h-3.5 w-3.5" /> Hospital Pharmacy Mode
                  </span>
                  <span className="font-mono text-xs text-slate-400">
                    /p/{hospitalDemoSlug}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-extrabold text-slate-900">
                  Hospital &amp; Indoor Pharmacy Preview (PTR / PTC / MRP)
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Complies with UP FSDA Rule 6: discloses Manufacturer, Brand,
                  Generic Salt, PTR, PTC, and MRP side-by-side with
                  multi-pharmacist shift switching and Clinical Table layout.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href={`/p/${hospitalDemoSlug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
                >
                  Open Hospital Demo
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
                <a
                  href="#request-preview"
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Request Trial For My Hospital
                </a>
              </div>
            </div>
          </div>
        </section>
        </ScrollReveal>

        {/* PLANS WE OFFER + FEATURE MATRIX */}
        <ScrollReveal delayMs={80}>
        <section id="plans" className="scroll-mt-20 space-y-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-xs font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
              <Crown className="h-3.5 w-3.5" /> Transparent Annual Plans
            </span>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Plans We Offer &amp; What Each Includes
            </h2>
            <p className="mx-auto mt-1 max-w-xl text-xs text-slate-600">
              Start with Retail Basic or unlock Custom Domain, Document Vault,
              Staff Access, WhatsApp Alerts, and Hospital PTR/PTC/MRP disclosure.
              Owners manage their own store; Super-Admin activates plans &amp;
              upgrades.
            </p>
          </div>

          {/* 3 Plan Cards */}
          <div className="grid gap-5 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.tier}
                className={`relative flex flex-col justify-between rounded-2xl border p-6 transition ${
                  plan.isPopular
                    ? "border-[#143310] bg-[#F7FEE7]/50 shadow-lg ring-2 ring-[#84D83B]/40"
                    : "border-slate-200 bg-white shadow-xs"
                }`}
              >
                {plan.isPopular && (
                  <span className="absolute -top-3 right-5 rounded-full bg-[#143310] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#A7EC68]">
                    Most Popular
                  </span>
                )}
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#15803D]">
                    {plan.recommendedFor}
                  </p>
                  <h3 className="mt-1 text-xl font-black text-slate-900">
                    {plan.name}
                  </h3>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-3xl font-black text-slate-900">
                      {formatInr(plan.priceInr)}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      / {plan.billingCycle}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{plan.tagline}</p>

                  <ul className="mt-5 space-y-2 border-t border-slate-200/80 pt-4 text-xs text-slate-700">
                    {plan.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => selectPlanAndScroll(plan.tier)}
                  className={`mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    plan.isPopular
                      ? "bg-[#143310] text-white hover:bg-[#1e4a18]"
                      : "border border-slate-300 bg-slate-900 text-white hover:bg-slate-800"
                  }`}
                >
                  Choose {plan.name}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Dynamic Feature Comparison Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Feature Included</th>
                  {plans.map((pl) => (
                    <th key={pl.tier} className="px-4 py-3 text-center">
                      <div className="text-slate-900">{pl.name}</div>
                      <div className="font-mono text-[#15803D]">
                        {formatInr(pl.priceInr)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  "Open Public Webpage (No Login / EN + HI)",
                  "Drug Licence, Premises & Pharmacist Profile",
                  "Weekly Medicine Stock & Standard Excel Import",
                  "Printable A4/A5 Counter QR Standee",
                  "Free Phone Push (VAPID) & Email Reminders",
                  "Owner Activity Log & Profile Management",
                ].map((coreFeature) => (
                  <tr key={coreFeature}>
                    <td className="px-4 py-3 font-semibold text-slate-800">
                      {coreFeature}
                    </td>
                    {plans.map((pl) => (
                      <td key={pl.tier} className="px-4 py-3 text-center">
                        <Check className="mx-auto h-4 w-4 text-emerald-600" />
                      </td>
                    ))}
                  </tr>
                ))}
                {PLAN_FEATURE_META.map((feat) => (
                  <tr key={feat.key}>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">
                        {feat.label}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {feat.description}
                      </div>
                    </td>
                    {plans.map((pl) => (
                      <td key={pl.tier} className="px-4 py-3 text-center">
                        {pl.features[feat.key] ? (
                          <Check className="mx-auto h-4 w-4 text-emerald-600" />
                        ) : (
                          <Minus className="mx-auto h-4 w-4 text-slate-300" />
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        </ScrollReveal>

        {/* CUSTOMER REVIEWS */}
        <ScrollReveal delayMs={80}>
        <section id="reviews" className="scroll-mt-20 space-y-5">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-900">
              Trusted by Pharmacies &amp; Hospitals Across UP
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Real feedback from store owners using our public compliance
              portals and counter QR standees.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {REVIEWS.map((rev) => (
              <article
                key={rev.name}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5"
              >
                <div>
                  <div className="flex items-center gap-0.5 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-slate-700">
                    &ldquo;{rev.quote}&rdquo;
                  </p>
                </div>
                <div className="mt-4 border-t border-slate-200/70 pt-3">
                  <p className="text-xs font-extrabold text-slate-900">
                    {rev.name}
                  </p>
                  <p className="text-[11px] text-slate-500">{rev.store}</p>
                  <span className="mt-1 inline-block rounded-full bg-[#EAF8EE] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                    {rev.type}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
        </ScrollReveal>

        {/* FAQ ACCORDION */}
        <ScrollReveal delayMs={80}>
        <section id="faq" className="scroll-mt-20 space-y-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-900">
              Frequently Asked Questions (FAQ)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Clear answers about UP FSDA Circular 3208, private trial previews,
              and plan upgrades.
            </p>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50"
                  >
                    <span className="text-sm font-bold text-slate-900">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 text-xs leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
        </ScrollReveal>

        {/* REQUEST PREVIEW / 24-HR ONBOARDING FORM & CONTACTS */}
        <ScrollReveal delayMs={80}>
        <section
          id="request-preview"
          className="scroll-mt-20 grid gap-6 lg:grid-cols-12"
        >
          <form
            onSubmit={handleSubmitRequest}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-[11px] font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
                <Sparkles className="h-3.5 w-3.5" />
                Private Trial Subdomain On Request
              </span>
              <h2 className="mt-2 text-xl font-black text-slate-900">
                Request Preview or Start 24-Hr Onboarding
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Trial subdomains are created privately after contact with our
                team. Fill your store details below and we&apos;ll send your
                live preview link.
              </p>
            </div>

            {submittedLead && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950">
                <p className="font-extrabold">
                  Request saved for {submittedLead.storeName}!
                </p>
                <p className="mt-1 text-emerald-900">
                  Our team has received your inquiry. For faster trial subdomain
                  activation, tap below to ping us on WhatsApp:
                </p>
                <a
                  href={submittedLead.whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#143310] px-3.5 py-2 font-bold text-white hover:bg-[#1e4a18]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Send Details on WhatsApp Now
                </a>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Request Type
                </label>
                <select
                  value={leadForm.requestType}
                  onChange={(e) =>
                    setLeadForm({
                      ...leadForm,
                      requestType:
                        e.target.value === "onboarding"
                          ? "onboarding"
                          : "preview",
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value="preview">
                    Request Private Trial Subdomain Preview
                  </option>
                  <option value="onboarding">
                    Start Full 24-Hr Paid Onboarding
                  </option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Selected Plan
                </label>
                <select
                  value={leadForm.plan}
                  onChange={(e) =>
                    setLeadForm({
                      ...leadForm,
                      plan: e.target.value as PlanTierKey,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  {plans.map((pl) => (
                    <option key={pl.tier} value={pl.tier}>
                      {pl.name} ({formatInr(pl.priceInr)}/{pl.billingCycle})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Pharmacy / Hospital Name *
                </label>
                <input
                  required
                  placeholder="e.g. Sharma Medical Store"
                  value={leadForm.storeName}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, storeName: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Store Category
                </label>
                <select
                  value={leadForm.storeType}
                  onChange={(e) =>
                    setLeadForm({
                      ...leadForm,
                      storeType:
                        e.target.value === "hospital" ? "hospital" : "retail",
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value="retail">Retail Medical Store</option>
                  <option value="hospital">
                    Hospital / Indoor Pharmacy (PTR/PTC)
                  </option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  District (Uttar Pradesh) *
                </label>
                <select
                  value={leadForm.district}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, district: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {UP_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Your Name *
                </label>
                <input
                  required
                  placeholder="Proprietor / Manager Name"
                  value={leadForm.contactName}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, contactName: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  WhatsApp / Phone Number *
                </label>
                <input
                  required
                  placeholder="+91 98XXXXXXXX"
                  value={leadForm.phone}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, phone: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  placeholder="store@email.com"
                  value={leadForm.email}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, email: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-slate-700">
                  Notes / Custom Domain or Theme Preference (Optional)
                </label>
                <input
                  placeholder="e.g. Need custom domain or Blue hospital layout"
                  value={leadForm.notes}
                  onChange={(e) =>
                    setLeadForm({ ...leadForm, notes: e.target.value })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#143310] px-5 py-3 text-sm font-bold text-white hover:bg-[#1e4a18] disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileCheck2 className="h-4 w-4" />
              )}
              Submit Request
            </button>
          </form>

          {/* Direct Contact & Compliance Support Card */}
          <div
            id="contact"
            className="scroll-mt-20 flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 lg:col-span-5"
          >
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200">
                <UserCheck className="h-3.5 w-3.5 text-[#15803D]" />
                Direct Onboarding &amp; Support
              </span>
              <h3 className="text-xl font-black text-slate-900">
                Contact {BRAND_NAME}
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                Need a custom theme palette, domain setup, or urgent 24-hour
                compliance setup before an inspection? Reach out directly:
              </p>

              <div className="space-y-3 text-xs">
                <a
                  href={`tel:${SUPPORT_PHONE_DISPLAY.replace(/\s+/g, "")}`}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 font-bold text-slate-900 hover:border-[#84D83B]"
                >
                  <Phone className="h-4 w-4 text-[#15803D]" />
                  <span>{SUPPORT_PHONE_DISPLAY}</span>
                </a>
                <a
                  href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
                    `Hi ${BRAND_NAME}, I would like to request a UP FSDA trial subdomain preview for my pharmacy.`
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 font-bold text-emerald-900 hover:bg-emerald-100"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700" />
                  <span>Chat on WhatsApp for Instant Trial Request</span>
                </a>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 font-bold text-slate-900 hover:border-[#84D83B]"
                >
                  <Mail className="h-4 w-4 text-[#15803D]" />
                  <span>{SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-600">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <QrCode className="h-4 w-4 text-[#15803D]" />
                What to keep ready for 24-Hr Setup:
              </div>
              <p>
                Form 20/21 Drug Licence PDFs, Pharmacist UPPC Reg No. &amp;
                photo, plus your initial medicine stock list (Excel/CSV or bill
                copy).
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                  <Globe className="h-3 w-3" /> All 75 UP Districts
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                  <CalendarCheck2 className="h-3 w-3" /> 24-Hr Delivery
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">
                  <LockOpen className="h-3 w-3" /> Zero-Login Visitor Sites
                </span>
              </div>
            </div>
          </div>
        </section>
        </ScrollReveal>
      </main>

      {/* FOOTER */}
      <footer className="mt-14 border-t border-slate-200 bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1220px] flex-col gap-4 px-4 py-8 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="space-y-1">
            <p className="font-extrabold text-slate-900">
              {BRAND_NAME} • {SUPPORT_PHONE_DISPLAY} • {SUPPORT_EMAIL}
            </p>
            <p className="max-w-2xl text-[11px] leading-relaxed text-slate-500">
              Disclaimer: {BRAND_NAME} is an independent software and compliance
              technology provider, not affiliated with UP FSDA or any government
              department. For official state notices, visit{" "}
              <a
                href="https://fsdaup.gov.in"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#15803D] underline"
              >
                fsdaup.gov.in
              </a>
              .
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-bold">
            <button
              type="button"
              onClick={() => setOrderPdfOpen(true)}
              className="inline-flex items-center gap-1 text-[#15803D] hover:underline"
            >
              <FileText className="h-3.5 w-3.5" />
              Official Order (PDF)
            </button>
            <Link href="/login" className="text-slate-700 hover:text-slate-950">
              Owner Login
            </Link>
            <Link
              href={`/p/${retailDemoSlug}`}
              className="text-slate-700 hover:text-slate-950"
            >
              Retail Demo
            </Link>
            <Link
              href={`/p/${hospitalDemoSlug}`}
              className="text-slate-700 hover:text-slate-950"
            >
              Hospital Demo
            </Link>
          </div>
        </div>
      </footer>

      {/* OFFICIAL UP FSDA CIRCULAR PDF MODAL */}
      {orderPdfOpen && (
        <div
          onClick={() => setOrderPdfOpen(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0D2709]/60 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#A7EC68] to-[#8CE046] px-4 py-3">
              <div>
                <span className="rounded-full bg-[#143310]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0E280A]">
                  Official Government Circular
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-[#0D2709] sm:text-base">
                  UP FSDA Circular / Pharmacy Order (PDF)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={toViewableDocumentUrl(OFFICIAL_ORDER_PDF_URL, true)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#143310] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#1e4a18]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open / Download PDF
                </a>
                <button
                  type="button"
                  aria-label="Close official PDF"
                  onClick={() => setOrderPdfOpen(false)}
                  className="rounded-full bg-white/85 p-1.5 text-[#0E280A] hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-100 p-3">
              <iframe
                src={`${toViewableDocumentUrl(OFFICIAL_ORDER_PDF_URL)}#toolbar=1&navpanes=0&view=FitH`}
                title="Official UP FSDA Pharmacy Order PDF"
                className="h-[75vh] w-full rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

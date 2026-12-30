"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  AlertTriangle,
  ArrowRight,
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
  Menu,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { UP_DISTRICTS } from "@/lib/up-districts";
import {
  DEFAULT_PRICING_DISPLAY_SETTINGS,
  formatInr,
  PLAN_FEATURE_META,
  type PlanDTO,
  type PlanTierKey,
  type PricingDisplaySettingsDTO,
} from "@/lib/plans";
import type { ReviewDTO } from "@/types/pharmacy";
import { useToast } from "@/components/ToastProvider";
import { ScrollReveal } from "@/components/ScrollReveal";
import { MorphVisual } from "@/components/MorphVisual";
import { HorizontalReviewCarousel } from "@/components/HorizontalReviewCarousel";
import {
  NPPA_CIRCULAR_PDF_URL,
  OFFICIAL_ORDER_PDF_URL,
  toViewableDocumentUrl,
} from "@/lib/media-url";

interface PlatformLandingPageProps {
  plans: PlanDTO[];
  pricingDisplaySettings?: PricingDisplaySettingsDTO;
  retailDemoSlug?: string;
  hospitalDemoSlug?: string;
  initialReviews?: ReviewDTO[];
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
    desc: "Accessible instantly by visitors and Drug Inspectors across all 75 UP districts with zero login or OTP barrier.",
    tone: "bg-[#EEF5FF] text-[#1D4ED8]",
    primaryImg: "/images/pharmacy-hero-visual.png",
    secondaryImg: "/images/medicine-stock-visual.png",
    primaryTag: "Public Page",
    secondaryTag: "Live Stock",
  },
  {
    num: "02",
    title: "Drug Licence & Premises Display",
    titleHi: "वैध ड्रग लाइसेंस व प्रतिष्ठान विवरण",
    desc: "Clearly shows firm name, Form 20 / 21 / 20B / 21B licence numbers, validity dates, proprietor, and licensed address.",
    tone: "bg-[#FEF4E4] text-[#B45309]",
    primaryImg: "/images/licence-vault-visual.png",
    secondaryImg: "/images/pharmacy-hero-visual.png",
    primaryTag: "Form 20/21",
    secondaryTag: "Storefront",
  },
  {
    num: "03",
    title: "UPPC Registered Pharmacist",
    titleHi: "UPPC पंजीकृत फार्मासिस्ट विवरण व फ़ोटो",
    desc: "Displays appointed pharmacist's full name, qualification, UPPC registration number, duty timings, and clear photo.",
    tone: "bg-[#EAF8EE] text-[#15803D]",
    primaryImg: "/images/pharmacist-compliance-visual.png",
    secondaryImg: "/images/licence-vault-visual.png",
    primaryTag: "On-Duty Staff",
    secondaryTag: "UPPC Vault",
  },
  {
    num: "04",
    title: "Weekly Stock Update (Every 7 Days)",
    titleHi: "हर 7 दिन में दवा स्टॉक अपडेट",
    desc: "Publish available medicine stock with last-updated timestamp plus automated Phone Push, Email & WhatsApp alerts.",
    tone: "bg-[#EFEFFE] text-[#4338CA]",
    primaryImg: "/images/medicine-stock-visual.png",
    secondaryImg: "/images/pharmacy-hero-visual.png",
    primaryTag: "Weekly Sync",
    secondaryTag: "7-Day Active",
  },
  {
    num: "05",
    title: "Billing Counter URL & Scannable QR",
    titleHi: "बिलिंग काउंटर पर वेबसाइट लिंक व QR स्टैंडी",
    desc: "Physical QR kit + print-ready A4/A5 QR standee and PNG download ready to place on your billing counter.",
    tone: "bg-[#FCECF3] text-[#BE185D]",
    primaryImg: "/images/qr-standee-visual.png",
    secondaryImg: "/images/pharmacy-hero-visual.png",
    primaryTag: "Physical QR",
    secondaryTag: "Instant Scan",
  },
  {
    num: "06",
    title: "Hospital Pricing (PTR / PTC / MRP)",
    titleHi: "हॉस्पिटल फार्मेसी हेतु PTR, PTC व MRP",
    desc: "Hospital & indoor pharmacies publish Manufacturer, Brand, Generic Salt, PTR (Retailer), PTC (Consumer), and MRP.",
    tone: "bg-[#FDEEE7] text-[#C2410C]",
    primaryImg: "/images/medicine-stock-visual.png",
    secondaryImg: "/images/pharmacist-compliance-visual.png",
    primaryTag: "PTR / PTC / MRP",
    secondaryTag: "Hospital Desk",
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
    q: "What is included in store onboarding & the Physical QR Kit?",
    a: "Every plan includes complete store onboarding, custom subdomain setup, initial medicine stock import, printable A4/A5 QR PDF, and a Physical Counter QR Kit (printed counter standee + QR stickers) delivered for your billing counter.",
  },
  {
    q: "Can I cancel anytime? What are your refund & privacy policies?",
    a: "Yes — anytime cancellation is available on all monthly plans with zero lock-in. Subscription refunds are issued only when a refund request is verified and accepted; any applicable setup or physical QR kit charges are non-refundable. Full details are in our Privacy Policy and Refund Policy.",
  },
  {
    q: "What features are locked on Retail Basic, and how do I upgrade?",
    a: "Retail Basic (₹199/month) covers all core FSDA rules (open site, licences, pharmacist, weekly stock, physical QR kit + printable standee, free push & email reminders). Pro features — Custom Domain, Document Vault, Custom Medicine Columns, Team Staff Access, WhatsApp Alerts, and Hospital PTR/PTC Mode — unlock instantly once you upgrade through our support team.",
  },
];

export function PlatformLandingPage({
  plans,
  pricingDisplaySettings = DEFAULT_PRICING_DISPLAY_SETTINGS,
  initialReviews = [],
}: PlatformLandingPageProps) {
  const toast = useToast();
  const heroRef = useRef<HTMLElement | null>(null);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    reviewerName: "",
    reviewerSubtitle: "",
    rating: 5,
    comment: "",
  });
  const [activeCircular, setActiveCircular] = useState<{
    title: string;
    badge: string;
    url: string;
  } | null>(null);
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

  useEffect(() => {
    const heroNode = heroRef.current;
    if (!heroNode) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const ctx = gsap.context(() => {
      gsap.from(".gsap-hero-item", {
        y: 20,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "opacity,transform",
      });
      gsap.from(".gsap-hero-visual", {
        scale: 0.96,
        y: 16,
        opacity: 0,
        duration: 0.75,
        delay: 0.12,
        ease: "power3.out",
        clearProps: "opacity,transform",
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);
  const [submitting, setSubmitting] = useState(false);
  const [hoveredPlanCol, setHoveredPlanCol] = useState<PlanTierKey | null>(null);
  const [showOtherComparisonRows, setShowOtherComparisonRows] = useState(false);
  const [expandedRuleNum, setExpandedRuleNum] = useState<string | null>(null);
  const [expandedWorkflowTitle, setExpandedWorkflowTitle] = useState<
    string | null
  >(null);
  const [expandedPlanHighlights, setExpandedPlanHighlights] = useState<
    Partial<Record<PlanTierKey, boolean>>
  >({});
  const [submittedLead, setSubmittedLead] = useState<{
    storeName: string;
    whatsappUrl: string;
  } | null>(null);

  const visiblePlans = plans.filter((p) => p.isVisible !== false);
  const selectablePlans = visiblePlans.length > 0 ? visiblePlans : plans;
  const hiddenProSet = new Set(
    pricingDisplaySettings.hiddenProFeatureKeys || []
  );
  const visibleCoreRows = (
    pricingDisplaySettings.coreFeatures || []
  ).filter((r) => r.visible !== false);
  const visibleProRows = PLAN_FEATURE_META.filter(
    (feat) => !hiddenProSet.has(feat.key)
  );
  const showPlansSection =
    pricingDisplaySettings.showSection !== false && visiblePlans.length > 0;

  const [leadForm, setLeadForm] = useState({
    storeName: "",
    storeType: "retail" as "retail" | "hospital",
    district: "Lucknow",
    contactName: "",
    phone: "",
    email: "",
    plan: (selectablePlans[1]?.tier || selectablePlans[0]?.tier || "retail_pro") as PlanTierKey,
    requestType: "preview" as "preview" | "onboarding",
    notes: "",
  });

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
      const showSetup =
        pricingDisplaySettings.showSetupCharges === true &&
        chosenPlan?.showSetupFee === true;
      const waText = `Hi ${BRAND_NAME}, I submitted a ${
        leadForm.requestType === "preview"
          ? "Trial Subdomain Preview"
          : "24-Hr Onboarding"
      } request.\nStore: ${leadForm.storeName} (${leadForm.storeType.toUpperCase()})\nDistrict: ${leadForm.district}\nPlan: ${chosenPlan?.name || leadForm.plan} (${showSetup ? `${formatInr(chosenPlan?.setupFeeInr ?? 1999)} setup + ` : ""}${formatInr(chosenPlan?.priceInr ?? 199)}/${chosenPlan?.billingCycle || "per month"})\nContact: ${leadForm.contactName} (${leadForm.phone})`;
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

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewerName: reviewForm.reviewerName,
          reviewerSubtitle: reviewForm.reviewerSubtitle,
          rating: reviewForm.rating,
          comment: reviewForm.comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not submit review.");
        return;
      }
      toast.success(
        data.message || "Thank you! Your review has been submitted for approval."
      );
      setReviewForm({
        reviewerName: "",
        reviewerSubtitle: "",
        rating: 5,
        comment: "",
      });
      setShowReviewForm(false);
    } catch {
      toast.error("Network error while submitting review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const displayedPlatformReviews = [
    ...initialReviews.map((r) => ({
      id: r._id,
      name: r.reviewerName,
      store: r.reviewerSubtitle || "Verified User",
      type: "Verified Visitor",
      rating: r.rating,
      quote: r.comment,
    })),
    ...REVIEWS.map((r, i) => ({
      id: `seed-${i}`,
      name: r.name,
      store: r.store,
      type: r.type,
      rating: 5,
      quote: r.quote,
    })),
  ];

  return (
    <div className="min-h-screen overflow-x-clip bg-white text-slate-900">
      {/* TOP NAVIGATION */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-[1220px] px-4 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <Link href="/" className="flex min-w-0 items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#9AE655] text-[#0E280A] shadow-xs sm:h-10 sm:w-10">
                <div className="flex h-5 w-5 items-center justify-center rounded-md border-2 border-[#0E280A] sm:h-6 sm:w-6">
                  <Plus className="h-3.5 w-3.5 stroke-[3] sm:h-4 sm:w-4" />
                </div>
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-black tracking-tight text-slate-900 sm:text-base">
                  {BRAND_NAME}
                </p>
                <p className="truncate text-[10px] font-semibold text-slate-500 sm:text-[11px]">
                  Pharmacy Compliance
                </p>
              </div>
            </Link>

            <nav className="hidden items-center gap-5 text-xs font-bold text-slate-600 md:flex">
              <a href="#rules" className="hover:text-slate-950">
                Rules
              </a>
              {showPlansSection && (
                <a href="#plans" className="hover:text-slate-950">
                  Plans
                </a>
              )}
              <a href="#faq" className="hover:text-slate-950">
                FAQ
              </a>
              <a href="#contact" className="hover:text-slate-950">
                Contact
              </a>
            </nav>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "hi" : "en")}
                className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 sm:px-3 sm:text-xs"
              >
                <Languages className="h-3.5 w-3.5 text-[#143310]" />
                {lang === "en" ? "हिन्दी" : "EN"}
              </button>
              <Link
                href={loggedInTarget ? loggedInTarget.href : "/login"}
                className="hidden rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100 sm:inline-flex"
              >
                {loggedInTarget ? loggedInTarget.label : "Admin Login"}
              </Link>
              <a
                href="#request-preview"
                className="hidden items-center gap-1 rounded-full bg-[#143310] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1e4a18] sm:inline-flex"
              >
                Request Preview
              </a>
              <button
                type="button"
                aria-expanded={headerMenuOpen}
                aria-label="Toggle navigation menu"
                title="Menu"
                onClick={() => setHeaderMenuOpen((prev) => !prev)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-800 transition hover:bg-slate-100 active:scale-95 md:hidden"
              >
                {headerMenuOpen ? (
                  <X className="h-3.5 w-3.5" />
                ) : (
                  <Menu className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Dropdown Menu in Header (Mobile / Small Screens) */}
          {headerMenuOpen && (
            <div className="animate-origin-menu origin-top-right mt-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-lg md:hidden">
              <nav
                aria-label="Header navigation menu"
                className="grid grid-cols-2 gap-1.5 text-xs font-bold text-slate-700"
              >
                {[
                  { href: "#rules", label: "7 Rules" },
                  ...(showPlansSection ? [{ href: "#plans", label: "Plans" }] : []),
                  { href: "#faq", label: "FAQ" },
                  { href: "#contact", label: "Contact" },
                ].map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setHeaderMenuOpen(false)}
                    className="rounded-xl bg-slate-50 px-3 py-2 hover:bg-[#F7FEE7] hover:text-[#143310]"
                  >
                    {item.label}
                  </a>
                ))}
                <Link
                  href={loggedInTarget ? loggedInTarget.href : "/login"}
                  onClick={() => setHeaderMenuOpen(false)}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-slate-900 hover:bg-[#F7FEE7]"
                >
                  {loggedInTarget ? loggedInTarget.label : "Admin Login"}
                </Link>
              </nav>
              <a
                href="#request-preview"
                onClick={() => setHeaderMenuOpen(false)}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#143310] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e4a18]"
              >
                Request Preview
                <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-[1220px] space-y-14 px-4 py-6 sm:space-y-20 sm:px-6 sm:py-10">
        {/* HERO BANNER */}
        <section
          ref={heroRef}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#A7EC68] via-[#97E452] to-[#84D83B] p-5 shadow-sm transition-shadow duration-300 hover:shadow-lg sm:rounded-[28px] sm:p-9 lg:p-11"
        >
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-white/15" />
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/15" />

          <div className="relative grid items-center gap-7 lg:grid-cols-12 lg:gap-10">
            <div className="min-w-0 lg:col-span-7">
              <span className="gsap-hero-item inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#143310]/10 px-3 py-1 text-[11px] font-bold text-[#143310] sm:px-3.5 sm:py-1.5 sm:text-xs">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate sm:whitespace-normal">
                  UP FSDA Rule 3208 • All 75 Districts
                </span>
              </span>

              <h1 className="gsap-hero-item mt-3.5 text-2xl font-black leading-tight tracking-tight text-[#0D2709] sm:mt-4 sm:text-4xl lg:text-5xl">
                {lang === "en"
                  ? "Compliant Pharmacy Site in 24 Hours"
                  : "24 घंटे में फार्मेसी वेबसाइट तैयार करें"}
              </h1>

              <p className="gsap-hero-item mt-3 max-w-2xl text-xs font-medium leading-relaxed text-[#183B12] sm:mt-4 sm:text-base">
                {lang === "en"
                  ? "Open stock portal, drug licences, pharmacist card, hospital pricing & physical QR kit — ready for UP FSDA compliance."
                  : "पब्लिक दवा स्टॉक, ड्रग लाइसेंस, फार्मासिस्ट कार्ड, हॉस्पिटल मूल्य व फिजिकल QR किट — यूपी एफएसडीए नियमों के अनुरूप।"}
              </p>

              <div className="gsap-hero-item mt-5 flex flex-col gap-2.5 sm:mt-6 sm:flex-row sm:flex-wrap sm:gap-3">
                <a
                  href="#request-preview"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#143310] px-5 py-3 text-xs font-bold text-white shadow-sm hover:bg-[#1e4a18] sm:w-auto sm:px-6"
                >
                  Request Private Trial Preview
                  <ArrowRight className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={() =>
                    setActiveCircular({
                      title: "Official Pharmacy Order (PDF)",
                      badge: "Official Government Circular",
                      url: OFFICIAL_ORDER_PDF_URL,
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#143310]/25 bg-[#143310]/10 px-4 py-2.5 text-xs font-bold text-[#0D2709] hover:bg-[#143310]/15 sm:w-auto sm:px-5 sm:py-3"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  Official Order (PDF)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setActiveCircular({
                      title: "NPPA O.M. dt 04-02-2025 (Para 24 & 25)",
                      badge: "NPPA Official Circular",
                      url: NPPA_CIRCULAR_PDF_URL,
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#143310]/25 bg-white/80 px-4 py-2.5 text-xs font-bold text-[#0D2709] hover:bg-white sm:w-auto sm:px-5 sm:py-3"
                >
                  <FileText className="h-4 w-4 shrink-0" />
                  NPPA Circular 04-02-2025 (PDF)
                </button>
              </div>
            </div>

            {/* Right Visual Showcase */}
            <div className="min-w-0 lg:col-span-5">
              <div className="gsap-hero-visual hover-card-lift overflow-hidden rounded-2xl bg-white p-3 shadow-xl shadow-[#143310]/10 hover:shadow-2xl sm:p-4">
                <MorphVisual
                  primarySrc="/images/pharmacy-hero-visual.png"
                  secondarySrc="/images/qr-standee-visual.png"
                  primaryAlt="Digital pharmacy storefront & stock portal preview"
                  secondaryAlt="Physical billing counter QR standee kit preview"
                  className="bg-[#F8FAFC] p-2 sm:p-3"
                  imgClassName="h-56 w-full rounded-xl object-contain sm:h-72"
                  primaryTag="Storefront"
                  secondaryTag="Counter QR"
                />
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
                7 Rules Covered Automatically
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

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {MANDATORY_RULES.map((rule, idx, arr) => {
              const isRuleOpen = expandedRuleNum === rule.num;
              const isLastOdd = idx === arr.length - 1 && arr.length % 2 === 1;
              const originClass =
                idx % 2 === 0 ? "origin-top-left" : "origin-top-right";

              return (
                <div
                  key={rule.num}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedRuleNum((prev) =>
                      prev === rule.num ? null : rule.num
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedRuleNum((prev) =>
                        prev === rule.num ? null : rule.num
                      );
                    }
                  }}
                  className={`gsap-card hover-card-lift flex cursor-pointer flex-col justify-between rounded-2xl border p-3 text-left sm:cursor-default sm:p-5 ${
                    isRuleOpen
                      ? `col-span-2 animate-origin-menu ${originClass} border-[#9AE655] bg-white shadow-md sm:col-span-1`
                      : `${isLastOdd ? "col-span-2 lg:col-span-1" : ""} border-slate-200/80 bg-[#F8FAFC] hover:border-[#9AE655] hover:bg-white hover:shadow-md`
                  }`}
                >
                  <div>
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="gsap-parallax mb-2.5 rounded-xl border border-slate-200/70 bg-white p-1.5 sm:mb-3.5 sm:p-2"
                    >
                      <MorphVisual
                        primarySrc={rule.primaryImg}
                        secondarySrc={rule.secondaryImg}
                        primaryAlt={`${rule.title} visual`}
                        secondaryAlt={`${rule.title} alternate view`}
                        imgClassName="h-24 w-full rounded-lg object-contain sm:h-32"
                        primaryTag={rule.primaryTag}
                        secondaryTag={rule.secondaryTag}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-black sm:h-7 sm:w-7 sm:text-[11px] ${rule.tone}`}
                      >
                        {rule.num}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-slate-400 transition-transform sm:hidden ${
                          isRuleOpen ? "rotate-180 text-[#15803D]" : ""
                        }`}
                      />
                    </div>
                    <h3 className="mt-2 text-xs font-extrabold leading-snug text-slate-900 sm:mt-2.5 sm:text-base">
                      {lang === "en" ? rule.title : rule.titleHi}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed text-slate-600 ${
                        isRuleOpen ? "block" : "hidden sm:block"
                      }`}
                    >
                      {rule.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Rule 7 / Penalty + Hindi Summary Banner */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="w-full shrink-0 rounded-xl border border-amber-200/80 bg-white p-2 sm:w-44">
                <MorphVisual
                  primarySrc="/images/licence-vault-visual.png"
                  secondarySrc="/images/qr-standee-visual.png"
                  primaryAlt="Verified licence shield compliance checklist"
                  secondaryAlt="Billing counter QR standee verification"
                  imgClassName="h-28 w-full rounded-lg object-contain"
                  primaryTag="Inspection Safe"
                  secondaryTag="Counter QR"
                />
              </div>
              <div className="flex flex-1 items-start gap-3">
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
          </div>
        </section>
        </ScrollReveal>

        {/* VISUAL PLATFORM WALKTHROUGH (IMAGES + BREATHING SPACE + GSAP PARALLAX) */}
        <ScrollReveal delayMs={60}>
        <section className="space-y-6 rounded-3xl border border-slate-200/80 bg-[#F8FAFC] p-5 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="rounded-full bg-[#EAF8EE] px-3 py-1 text-[11px] font-bold text-[#15803D]">
                Visual Workflow
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                Built for Real Counters
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Clean public pages, verified staff cards, and counter-ready QR standees.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3">
            {[
              {
                img: "/images/pharmacy-hero-visual.png",
                secondaryImg: "/images/medicine-stock-visual.png",
                alt: "Public pharmacy storefront and digital stock cards",
                secondaryAlt: "Organized medicine shelves and tablet stock list",
                primaryTag: "Storefront",
                secondaryTag: "Stock Portal",
                tag: "01 • Open Storefront",
                title: "Live Medicine Search",
                desc: "Visitors search brand, salt & MRP instantly with no login.",
              },
              {
                img: "/images/pharmacist-compliance-visual.png",
                secondaryImg: "/images/licence-vault-visual.png",
                alt: "Registered pharmacist holding tablet checklist",
                secondaryAlt: "Verified pharmacy licence certificate vault",
                primaryTag: "Pharmacist",
                secondaryTag: "Licences",
                tag: "02 • Verified Team",
                title: "Pharmacist & Licences",
                desc: "UPPC registration, shift timings, and Form 20/21 copies in one place.",
              },
              {
                img: "/images/qr-standee-visual.png",
                secondaryImg: "/images/pharmacy-hero-visual.png",
                alt: "Physical billing counter QR kit standee and stickers",
                secondaryAlt: "Counter digital inspection portal preview",
                primaryTag: "Physical QR Kit",
                secondaryTag: "Instant Open",
                tag: "03 • Physical QR Kit",
                title: "Physical & Print QR Kit",
                desc: "Physical counter standee & QR stickers plus printable A4/A5 copy ready for scans.",
              },
            ].map((item, idx, arr) => {
              const isItemOpen = expandedWorkflowTitle === item.title;
              const isLastOdd = idx === arr.length - 1 && arr.length % 2 === 1;
              const originClass =
                idx % 2 === 0 ? "origin-top-left" : "origin-top-right";

              return (
                <div
                  key={item.title}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    setExpandedWorkflowTitle((prev) =>
                      prev === item.title ? null : item.title
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedWorkflowTitle((prev) =>
                        prev === item.title ? null : item.title
                      );
                    }
                  }}
                  className={`gsap-card hover-card-lift flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border bg-white p-3 sm:cursor-default sm:p-4 ${
                    isItemOpen
                      ? `col-span-2 animate-origin-menu ${originClass} border-[#9AE655] shadow-md md:col-span-1`
                      : `${isLastOdd ? "col-span-2 md:col-span-1" : ""} border-slate-200 shadow-xs hover:border-[#9AE655] hover:shadow-lg`
                  }`}
                >
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="gsap-parallax rounded-xl bg-slate-50 p-2 sm:p-3"
                  >
                    <MorphVisual
                      primarySrc={item.img}
                      secondarySrc={item.secondaryImg}
                      primaryAlt={item.alt}
                      secondaryAlt={item.secondaryAlt}
                      imgClassName={`${
                        isLastOdd || isItemOpen ? "h-36" : "h-24"
                      } w-full rounded-lg object-contain sm:h-44`}
                      primaryTag={item.primaryTag}
                      secondaryTag={item.secondaryTag}
                    />
                  </div>
                  <div className="mt-2.5 space-y-1 px-0.5 sm:mt-4 sm:space-y-1.5 sm:px-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-block truncate rounded-full bg-[#F7FEE7] px-2 py-0.5 text-[9px] font-bold text-[#15803D] sm:px-2.5 sm:text-[10px]">
                        {item.tag}
                      </span>
                      <ChevronDown
                        className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform sm:hidden ${
                          isItemOpen ? "rotate-180 text-[#15803D]" : ""
                        }`}
                      />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900 sm:text-base">
                      {item.title}
                    </h3>
                    <p
                      className={`text-xs leading-relaxed text-slate-600 ${
                        isItemOpen || isLastOdd ? "block" : "hidden sm:block"
                      }`}
                    >
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        </ScrollReveal>

        {/* PLANS WE OFFER + FEATURE MATRIX */}
        {showPlansSection && (
        <ScrollReveal delayMs={80}>
        <section id="plans" className="scroll-mt-20 space-y-8">
          <div className="text-center">
            {pricingDisplaySettings.sectionBadgeText && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-xs font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
                <Crown className="h-3.5 w-3.5" />{" "}
                {pricingDisplaySettings.sectionBadgeText}
              </span>
            )}
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              {pricingDisplaySettings.sectionTitle || "Simple Monthly Plans"}
            </h2>
            {pricingDisplaySettings.sectionSubtitle && (
              <p className="mx-auto mt-1 max-w-xl text-xs text-slate-600">
                {pricingDisplaySettings.showSetupCharges === true
                  ? pricingDisplaySettings.sectionSubtitle
                  : pricingDisplaySettings.sectionSubtitle.replace(
                      /One-time onboarding setup \(includes Physical QR Kit\) \+ affordable monthly billing\.?/i,
                      "Affordable monthly compliance plans (Physical QR Kit included)."
                    )}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-[#143310]">
              <span className="rounded-full bg-[#EAF8EE] px-3 py-1 text-[#15803D]">
                Anytime Cancellation Available • Zero Lock-In
              </span>
              <Link
                href="/refund-policy"
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:border-[#84D83B] hover:text-[#15803D]"
              >
                Refund &amp; Cancellation Policy
              </Link>
              <Link
                href="/privacy-policy"
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-slate-700 hover:border-[#84D83B] hover:text-[#15803D]"
              >
                Privacy Policy
              </Link>
            </div>
          </div>

          {/* Plan Cards (Expanded Single-Column on Small Devices, 3-Column Desktop) */}
          {pricingDisplaySettings.showPricingCards && (
          <div
            className={`grid gap-5 ${
              visiblePlans.length === 1
                ? "mx-auto max-w-md grid-cols-1"
                : visiblePlans.length === 2
                  ? "mx-auto max-w-4xl grid-cols-1 lg:grid-cols-2"
                  : "grid-cols-1 lg:grid-cols-3"
            }`}
          >
            {visiblePlans.map((plan) => {
              const isCardExpanded = Boolean(expandedPlanHighlights[plan.tier]);
              const visibleCardHighlights = isCardExpanded
                ? plan.highlights
                : plan.highlights.slice(0, 5);
              const hiddenHighlightCount = Math.max(
                0,
                plan.highlights.length - 5
              );

              return (
              <div
                key={plan.tier}
                className={`gsap-card hover-card-lift relative flex flex-col justify-between rounded-2xl border p-6 ${
                  plan.isPopular
                    ? "border-[#143310] bg-[#F7FEE7]/50 shadow-lg ring-2 ring-[#84D83B]/40"
                    : "border-slate-200 bg-white shadow-xs hover:border-[#9AE655] hover:shadow-md"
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
                  {pricingDisplaySettings.showSetupCharges === true &&
                  plan.showSetupFee === true ? (
                    <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#F7FEE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                      <span>
                        + {formatInr(plan.setupFeeInr ?? 1999)}{" "}
                        {plan.setupFeeLabel ||
                          "one-time setup • Physical QR Kit included"}
                      </span>
                    </div>
                  ) : (
                    plan.showKitBadge !== false &&
                    (plan.kitBadgeText ?? "Physical QR Kit included").trim() !==
                      "" && (
                      <div className="mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-[#BBF7D0] bg-[#F7FEE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                        <span>
                          {plan.kitBadgeText ?? "Physical QR Kit included"}
                        </span>
                      </div>
                    )
                  )}
                  {plan.showTagline !== false && plan.tagline && (
                    <p className="mt-2 text-xs text-slate-600">{plan.tagline}</p>
                  )}

                  {plan.showHighlights !== false && plan.highlights.length > 0 && (
                    <div className="mt-5 border-t border-slate-200/80 pt-4">
                      <ul className="space-y-2 text-xs text-slate-700">
                        {visibleCardHighlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                      {hiddenHighlightCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedPlanHighlights((prev) => ({
                              ...prev,
                              [plan.tier]: !prev[plan.tier],
                            }))
                          }
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#84D83B] bg-[#F7FEE7] px-3 py-1 text-[11px] font-extrabold text-[#143310] shadow-2xs transition hover:border-[#143310] hover:bg-[#143310] hover:text-[#A7EC68]"
                        >
                          {isCardExpanded
                            ? "Show less"
                            : `+${hiddenHighlightCount} more features`}
                          <ChevronDown
                            className={`h-3.5 w-3.5 transition-transform ${
                              isCardExpanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      )}
                    </div>
                  )}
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
                  {plan.ctaLabel || `Choose ${plan.name}`}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              );
            })}
          </div>
          )}

          {/* Dynamic Feature Comparison Table */}
          {pricingDisplaySettings.showComparisonTable && (
          <div className="gsap-card overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition-shadow duration-300 hover:shadow-lg">
            <div className="overflow-x-auto">
            <table
              onMouseLeave={() => setHoveredPlanCol(null)}
              className="w-full min-w-[600px] border-separate border-spacing-0 text-left text-xs"
            >
              <thead>
                <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="sticky left-0 z-20 w-[170px] min-w-[170px] border-b border-r border-slate-200 bg-[#F8FAFC] px-3.5 py-3.5 text-slate-700 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.08)] sm:w-auto sm:min-w-[240px] sm:px-4">
                    {pricingDisplaySettings.tableFeatureHeading ||
                      "Feature Comparison"}
                  </th>
                  {visiblePlans.map((pl) => {
                    const isColActive = hoveredPlanCol === pl.tier;
                    return (
                      <th
                        key={pl.tier}
                        onMouseEnter={() => setHoveredPlanCol(pl.tier)}
                        onClick={() =>
                          setHoveredPlanCol((prev) =>
                            prev === pl.tier ? null : pl.tier
                          )
                        }
                        className={`min-w-[138px] cursor-pointer border-b border-l border-slate-200/80 px-3.5 py-3.5 text-center transition-all duration-200 sm:min-w-[155px] sm:px-4 ${
                          isColActive
                            ? "bg-[#143310] text-white"
                            : pl.isPopular
                              ? "bg-[#F7FEE7] text-slate-900"
                              : "bg-[#F8FAFC] hover:bg-[#F7FEE7]/70"
                        }`}
                      >
                        <div className="flex items-center justify-center gap-1.5">
                          <span>{pl.name}</span>
                          {pl.isPopular && (
                            <span
                              className={`rounded-full px-1.5 py-0.2 text-[9px] font-extrabold ${
                                isColActive
                                  ? "bg-[#A7EC68] text-[#143310]"
                                  : "bg-[#143310] text-[#A7EC68]"
                              }`}
                            >
                              Popular
                            </span>
                          )}
                        </div>
                        <div
                          className={`mt-0.5 font-mono text-xs font-extrabold ${
                            isColActive ? "text-[#A7EC68]" : "text-[#15803D]"
                          }`}
                        >
                          {formatInr(pl.priceInr)}/{pl.billingCycle}
                        </div>
                        {pricingDisplaySettings.showSetupCharges === true &&
                          pl.showSetupFee === true && (
                            <div
                              className={`text-[10px] font-semibold normal-case ${
                                isColActive
                                  ? "text-emerald-100"
                                  : "text-slate-500"
                              }`}
                            >
                              + {formatInr(pl.setupFeeInr ?? 1999)}{" "}
                              {pl.tableSetupLabel || "setup"}
                            </div>
                          )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {pricingDisplaySettings.showCoreRows && visibleCoreRows.length > 0 && (
                  <>
                    <tr className="bg-slate-100/80">
                      <td
                        colSpan={visiblePlans.length + 1}
                        className="border-b border-slate-200/70 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-600 sm:px-4"
                      >
                        <span className="sticky left-3.5 inline-block sm:left-4">
                          Core Compliance (Included in Every Plan)
                        </span>
                      </td>
                    </tr>
                    {visibleCoreRows.map((coreRow, idx) => (
                      <tr
                        key={coreRow.id}
                        className={`gsap-card group transition-colors duration-200 hover:bg-[#ECFCCB] ${
                          idx % 2 === 1 ? "bg-[#F3FAE9]/80" : "bg-white"
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 w-[170px] min-w-[170px] border-b border-r border-slate-200/80 px-3.5 py-3 font-semibold text-slate-800 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.06)] transition-colors duration-200 group-hover:bg-[#ECFCCB] sm:w-auto sm:min-w-[240px] sm:px-4 ${
                            idx % 2 === 1 ? "bg-[#F3FAE9]" : "bg-white"
                          }`}
                        >
                          <div className="transition-transform duration-200 group-hover:translate-x-1 group-hover:text-[#0D2709]">
                            {coreRow.label}
                          </div>
                        </td>
                        {visiblePlans.map((pl) => {
                          const isColActive = hoveredPlanCol === pl.tier;
                          return (
                            <td
                              key={pl.tier}
                              onMouseEnter={() => setHoveredPlanCol(pl.tier)}
                              onClick={() =>
                                setHoveredPlanCol((prev) =>
                                  prev === pl.tier ? null : pl.tier
                                )
                              }
                              className={`border-b border-l border-slate-100 px-4 py-3 text-center transition-colors duration-200 ${
                                isColActive
                                  ? "bg-[#D9F99D]/45"
                                  : pl.isPopular
                                    ? "bg-[#F7FEE7]/45"
                                    : ""
                              }`}
                            >
                              <span
                                className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-all duration-200 ${
                                  isColActive
                                    ? "scale-110 bg-[#143310] text-[#A7EC68] shadow-xs"
                                    : "bg-emerald-100 text-emerald-700 group-hover:scale-110 group-hover:bg-[#143310] group-hover:text-[#A7EC68]"
                                }`}
                              >
                                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </>
                )}
                {pricingDisplaySettings.showProRows &&
                  visibleProRows.length > 0 &&
                  showOtherComparisonRows && (
                  <>
                    <tr className="bg-[#F7FEE7]">
                      <td className="sticky left-0 z-10 border-y border-r border-[#BBF7D0] bg-[#F7FEE7] px-3.5 py-2 text-[10px] font-extrabold uppercase tracking-wider text-[#143310] sm:px-4">
                        Pro &amp; Hospital Features ({visibleProRows.length})
                      </td>
                      {visiblePlans.map((pl) => (
                        <td
                          key={pl.tier}
                          className="border-y border-l border-[#BBF7D0] bg-[#F7FEE7] px-3 py-2"
                        />
                      ))}
                    </tr>
                    {visibleProRows.map((feat, idx) => (
                      <tr
                        key={feat.key}
                        className={`group transition-colors duration-200 hover:bg-[#ECFCCB] ${
                          idx % 2 === 1 ? "bg-[#F3FAE9]/80" : "bg-white"
                        }`}
                      >
                        <td
                          className={`sticky left-0 z-10 w-[170px] min-w-[170px] border-b border-r border-slate-200/80 px-3.5 py-3 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.06)] transition-colors duration-200 group-hover:bg-[#ECFCCB] sm:w-auto sm:min-w-[240px] sm:px-4 ${
                            idx % 2 === 1 ? "bg-[#F3FAE9]" : "bg-white"
                          }`}
                        >
                          <div className="transition-transform duration-200 group-hover:translate-x-1">
                            <div className="font-bold text-slate-900 group-hover:text-[#0D2709]">
                              {feat.label}
                            </div>
                            {pricingDisplaySettings.showFeatureDescriptions && (
                              <div className="text-[11px] text-slate-500">
                                {feat.description}
                              </div>
                            )}
                          </div>
                        </td>
                        {visiblePlans.map((pl) => {
                          const isColActive = hoveredPlanCol === pl.tier;
                          const included = Boolean(pl.features[feat.key]);
                          return (
                            <td
                              key={pl.tier}
                              onMouseEnter={() => setHoveredPlanCol(pl.tier)}
                              onClick={() =>
                                setHoveredPlanCol((prev) =>
                                  prev === pl.tier ? null : pl.tier
                                )
                              }
                              className={`border-b border-l border-slate-100 px-4 py-3 text-center transition-colors duration-200 ${
                                isColActive
                                  ? "bg-[#D9F99D]/45"
                                  : pl.isPopular
                                    ? "bg-[#F7FEE7]/45"
                                    : ""
                              }`}
                            >
                              {included ? (
                                <span
                                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full transition-all duration-200 ${
                                    isColActive
                                      ? "scale-110 bg-[#143310] text-[#A7EC68] shadow-xs"
                                      : "bg-emerald-100 text-emerald-700 group-hover:scale-110 group-hover:bg-[#143310] group-hover:text-[#A7EC68]"
                                  }`}
                                >
                                  <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                                </span>
                              ) : (
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400 transition-transform duration-200 group-hover:scale-95">
                                  <Minus className="h-3.5 w-3.5" />
                                </span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
              {pricingDisplaySettings.showTableFooterCta && (
              <tfoot>
                <tr className="bg-[#F8FAFC]">
                  <td className="sticky left-0 z-10 w-[170px] min-w-[170px] border-r border-slate-200 bg-[#F8FAFC] px-3.5 py-3 text-[11px] font-bold text-slate-600 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.06)] sm:w-auto sm:min-w-[240px] sm:px-4">
                    Select Plan
                  </td>
                  {visiblePlans.map((pl) => {
                    const isColActive = hoveredPlanCol === pl.tier;
                    return (
                      <td
                        key={pl.tier}
                        onMouseEnter={() => setHoveredPlanCol(pl.tier)}
                        className={`border-l border-slate-200/80 px-3 py-3 text-center transition-colors duration-200 ${
                          isColActive
                            ? "bg-[#ECFCCB]"
                            : pl.isPopular
                              ? "bg-[#F7FEE7]/60"
                              : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => selectPlanAndScroll(pl.tier)}
                          className={`inline-flex items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-all duration-200 ${
                            isColActive || pl.isPopular
                              ? "bg-[#143310] text-white shadow-xs hover:scale-105 hover:bg-[#1e4a18]"
                              : "border border-slate-300 bg-white text-slate-800 hover:border-[#143310] hover:bg-[#143310] hover:text-white"
                          }`}
                        >
                          {pl.tableCtaLabel || `Select ${pl.name.split(" ")[0]}`}
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
              )}
            </table>
            </div>

            {pricingDisplaySettings.showProRows && visibleProRows.length > 0 && (
              <div className="flex flex-col gap-2 border-t border-[#BBF7D0] bg-[#F7FEE7] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#143310]">
                  Pro &amp; Hospital Features ({visibleProRows.length} Plan Differentiators)
                </span>
                <button
                  type="button"
                  onClick={() => setShowOtherComparisonRows((prev) => !prev)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-[#143310] px-4 py-2 text-xs font-extrabold text-[#A7EC68] shadow-xs transition hover:scale-[1.01] hover:bg-[#1e4a18] active:scale-95 sm:w-auto"
                >
                  {showOtherComparisonRows
                    ? "Hide Other Features"
                    : `Expand ${visibleProRows.length} Other Features`}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showOtherComparisonRows ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>
            )}
          </div>
          )}
        </section>
        </ScrollReveal>
        )}

        {/* CUSTOMER REVIEWS */}
        <ScrollReveal delayMs={80}>
        <section id="reviews" className="scroll-mt-20 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                Trusted Across UP
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Feedback from medical stores &amp; hospitals using our portals.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((prev) => !prev)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#F7FEE7] px-3.5 py-2 text-xs font-bold text-[#143310] transition hover:bg-[#EAF8EE] sm:px-4"
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              {showReviewForm ? "Close Form" : "Write a Review"}
            </button>
          </div>

          {showReviewForm && (
            <form
              onSubmit={handleSubmitReview}
              className="animate-origin-menu origin-top-right space-y-3 rounded-2xl border border-[#BBF7D0] bg-[#F7FEE7]/60 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-900">
                  Share Your Experience
                </p>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() =>
                        setReviewForm((prev) => ({ ...prev, rating: star }))
                      }
                      aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                      className="rounded p-0.5 transition hover:scale-110"
                    >
                      <Star
                        className={`h-4 w-4 ${
                          star <= reviewForm.rating
                            ? "fill-amber-400 text-amber-500"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  minLength={2}
                  placeholder="Your Name *"
                  value={reviewForm.reviewerName}
                  onChange={(e) =>
                    setReviewForm((prev) => ({
                      ...prev,
                      reviewerName: e.target.value,
                    }))
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  placeholder="Pharmacy / City (Optional)"
                  value={reviewForm.reviewerSubtitle}
                  onChange={(e) =>
                    setReviewForm((prev) => ({
                      ...prev,
                      reviewerSubtitle: e.target.value,
                    }))
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>

              <textarea
                required
                minLength={5}
                rows={2}
                placeholder="Write a short review *"
                value={reviewForm.comment}
                onChange={(e) =>
                  setReviewForm((prev) => ({
                    ...prev,
                    comment: e.target.value,
                  }))
                }
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewForm(false)}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#143310] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#1e4a18] disabled:opacity-60"
                >
                  {submittingReview && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Submit Review
                </button>
              </div>
            </form>
          )}

          <HorizontalReviewCarousel
            items={displayedPlatformReviews.map((rev) => ({
              id: rev.id,
              reviewerName: rev.name,
              reviewerSubtitle: rev.store,
              rating: rev.rating,
              comment: rev.quote,
              badge: rev.type,
            }))}
          />
        </section>
        </ScrollReveal>

        {/* FAQ ACCORDION */}
        <ScrollReveal delayMs={80}>
        <section id="faq" className="scroll-mt-20 space-y-4">
          <div>
            <h2 className="text-2xl font-black tracking-tight text-slate-900">
              Common Questions
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Quick answers on rules, trial previews &amp; plan upgrades.
            </p>
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white transition-shadow duration-300 hover:shadow-md">
            {FAQS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-[#F7FEE7]/70"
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
            className="hover-card-lift space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-[#BBF7D0] hover:shadow-md lg:col-span-7"
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-[11px] font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
                <Sparkles className="h-3.5 w-3.5" />
                Private Trial Subdomain On Request
              </span>
              <h2 className="mt-2 text-xl font-black text-slate-900">
                Request Preview or Setup
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Share your store details below to get your private trial link.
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
                  {selectablePlans.map((pl) => (
                    <option key={pl.tier} value={pl.tier}>
                      {pl.name} ({pricingDisplaySettings.showSetupCharges === true && pl.showSetupFee === true ? `${formatInr(pl.setupFeeInr ?? 1999)} setup + ` : ""}{formatInr(pl.priceInr)}/{pl.billingCycle})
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
            className="hover-card-lift scroll-mt-20 flex flex-col justify-between space-y-5 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 hover:border-[#BBF7D0] hover:shadow-md lg:col-span-5"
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
                  className="hover-card-lift flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 font-bold text-slate-900 hover:border-[#84D83B] hover:shadow-sm"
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
                  className="hover-card-lift flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 font-bold text-emerald-900 hover:bg-emerald-100 hover:shadow-sm"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-700" />
                  <span>Chat on WhatsApp for Instant Trial Request</span>
                </a>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="hover-card-lift flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 font-bold text-slate-900 hover:border-[#84D83B] hover:shadow-sm"
                >
                  <Mail className="h-4 w-4 text-[#15803D]" />
                  <span>{SUPPORT_EMAIL}</span>
                </a>
              </div>
            </div>

            <div className="hover-card-lift space-y-2 rounded-xl border border-slate-200 bg-white p-4 text-[11px] text-slate-600 hover:border-[#BBF7D0] hover:shadow-sm">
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
              technology provider, not affiliated with any government
              department. For official notices and circulars, visit{" "}
              <a
                href="https://www.nppaipdms.gov.in"
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#15803D] underline"
              >
                nppaipdms.gov.in
              </a>
              .
            </p>
          </div>
          <div className="flex flex-col gap-2 font-bold sm:items-end">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setActiveCircular({
                    title: "Official Pharmacy Order (PDF)",
                    badge: "Official Government Circular",
                    url: OFFICIAL_ORDER_PDF_URL,
                  })
                }
                className="inline-flex items-center gap-1 text-[#15803D] hover:underline"
              >
                <FileText className="h-3.5 w-3.5" />
                Official Order (PDF)
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveCircular({
                    title: "NPPA O.M. dt 04-02-2025 (Para 24 & 25)",
                    badge: "NPPA Official Circular",
                    url: NPPA_CIRCULAR_PDF_URL,
                  })
                }
                className="inline-flex items-center gap-1 text-[#15803D] hover:underline"
              >
                <FileText className="h-3.5 w-3.5" />
                NPPA Circular (PDF)
              </button>
            </div>
            <div className="flex flex-nowrap items-center gap-2.5 whitespace-nowrap text-[11px] sm:gap-3 sm:text-xs">
              <Link
                href="/privacy-policy"
                className="text-slate-700 hover:text-[#15803D] hover:underline"
              >
                Privacy Policy
              </Link>
              <span className="text-slate-300" aria-hidden="true">
                •
              </span>
              <Link
                href="/refund-policy"
                className="text-slate-700 hover:text-[#15803D] hover:underline"
              >
                Refund Policy
              </Link>
              <span className="text-slate-300" aria-hidden="true">
                •
              </span>
              <Link
                href="/login"
                className="text-slate-900 hover:text-[#15803D] hover:underline"
              >
                Admin Login
              </Link>
            </div>
          </div>
        </div>
      </footer>

      {/* OFFICIAL GOVERNMENT CIRCULAR PDF MODAL */}
      {activeCircular && (
        <div
          onClick={() => setActiveCircular(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0D2709]/60 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-[#A7EC68] to-[#8CE046] px-4 py-3">
              <div>
                <span className="rounded-full bg-[#143310]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#0E280A]">
                  {activeCircular.badge}
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-[#0D2709] sm:text-base">
                  {activeCircular.title}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-full bg-white/75 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCircular({
                        title: "Official Pharmacy Order (PDF)",
                        badge: "Official Government Circular",
                        url: OFFICIAL_ORDER_PDF_URL,
                      })
                    }
                    className={`rounded-full px-2.5 py-1 transition ${
                      activeCircular.url === OFFICIAL_ORDER_PDF_URL
                        ? "bg-[#143310] text-white"
                        : "text-[#0D2709] hover:bg-white"
                    }`}
                  >
                    Pharmacy Order
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCircular({
                        title: "NPPA O.M. dt 04-02-2025 (Para 24 & 25)",
                        badge: "NPPA Official Circular",
                        url: NPPA_CIRCULAR_PDF_URL,
                      })
                    }
                    className={`rounded-full px-2.5 py-1 transition ${
                      activeCircular.url === NPPA_CIRCULAR_PDF_URL
                        ? "bg-[#143310] text-white"
                        : "text-[#0D2709] hover:bg-white"
                    }`}
                  >
                    NPPA O.M.
                  </button>
                </div>
                <a
                  href={toViewableDocumentUrl(activeCircular.url, true)}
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
                  onClick={() => setActiveCircular(null)}
                  className="rounded-full bg-white/85 p-1.5 text-[#0E280A] hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="bg-slate-100 p-3">
              <iframe
                key={activeCircular.url}
                src={`${toViewableDocumentUrl(activeCircular.url)}#toolbar=1&navpanes=0&view=FitH`}
                title={activeCircular.title}
                className="h-[75vh] w-full rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

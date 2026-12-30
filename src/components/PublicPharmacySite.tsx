"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  BadgeCheck,
  Building2,
  CalendarCheck2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  ExternalLink,
  FileBadge2,
  FileText,
  Languages,
  LayoutGrid,
  LayoutDashboard,
  Loader2,
  LockOpen,
  LogIn,
  MapPin,
  Menu,
  Package,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Table2,
  Users,
  X,
} from "lucide-react";
import type {
  MedicineDTO,
  PharmacistItem,
  PharmacyDTO,
  ReviewDTO,
} from "@/types/pharmacy";
import { useToast } from "@/components/ToastProvider";
import { formatIstShortDate } from "@/lib/date-format";
import {
  normalizeDisplayImageUrl,
  NPPA_CIRCULAR_PDF_URL,
  OFFICIAL_ORDER_PDF_URL,
  toViewableDocumentUrl,
} from "@/lib/media-url";
import {
  resolvePharmacyPalette,
  type LayoutVariantKey,
} from "@/lib/theme-presets";
import { ScrollReveal } from "@/components/ScrollReveal";
import { MorphVisual } from "@/components/MorphVisual";
import { HorizontalReviewCarousel } from "@/components/HorizontalReviewCarousel";

const QrStandeeGenerator = dynamic(
  () =>
    import("@/components/QrStandeeGenerator").then(
      (mod) => mod.QrStandeeGenerator
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white text-xs font-semibold text-slate-500">
        Loading QR Standee Generator...
      </div>
    ),
  }
);

interface PublicPharmacySiteProps {
  pharmacy: PharmacyDTO;
  initialMedicines: MedicineDTO[];
  initialTotalMedicines?: number;
  initialCategories?: string[];
  initialReviews?: ReviewDTO[];
  pageSize?: number;
  officialUrl: string;
  dashboardHref?: string;
  complianceState?: string;
}

const COPY = {
  en: {
    licensedPremises: "Licensed Premises",
    searchPlaceholder: "Search brand, generic salt, or manufacturer...",
    updatedPrefix: "Updated",
    valid7Days: "Valid 7 Days",
    hospitalMode: "Hospital Mode",
    retailMode: "Retail Mode",
    qrStandee: "QR Standee",
    updateStock: "Update Stock",
    heroPill: "Open Portal • No Login",
    heroTitleRetail: "Pharmacy",
    heroTitleHospital: "Hospital Pharmacy",
    heroDesc:
      "Live medicine stock, drug licences & pharmacist on duty. Open to all with zero login.",
    noLoginBadge: "No Login / OTP",
    verifiedStockBadge: "Weekly Stock",
    pharmacistHeader: "PHARMACIST ON DUTY",
    onDuty: "On Duty",
    offDuty: "Off Duty",
    uppcRegistered: "UPPC Registered",
    regNo: "Reg No",
    viewLicences: "View Licences",
    scanQr: "Scan QR",
    licencesTitle: "Licences & Store Info",
    licencesSubtitle: "Verified drug licences and store address",
    verifiedPremises: "Verified Premises",
    firmLabel: "FIRM & PROPRIETOR",
    propPrefix: "Prop",
    premisesLabel: "LICENSED PREMISES",
    circularLabel: "CIRCULAR REFERENCE",
    circularEffective: "Effective: Nov 1, 2026",
    validTill: "Valid till",
    stockTitle: "Available Stocks",
    showing: "Showing",
    ofLabel: "of",
    medicines: "medicines",
    updatedEvery7: "Updated every 7 days",
    previous: "Previous",
    next: "Next",
    pageLabel: "Page",
    gridCards: "Grid Cards",
    complianceTable: "Compliance Table",
    all: "All",
    inStock: "In Stock",
    lowStock: "Low Stock",
    outOfStock: "Out of Stock",
    salt: "Salt",
    mrp: "MRP",
    ptr: "PTR",
    ptc: "PTC",
    updated: "Updated",
    noMeds: "No medicines matched your search or selected category.",
    footerTitle:
      "Public Open-Access Pharmacy Portal • Official Stock & Price Disclosure",
    footerSub:
      "Zero login or OTP required for visitors and Drug Inspectors. Verify official circulars at",
    printStandee: "Print Counter QR Standee",
    neverUpdated: "Pending Update",
    viewMap: "View Map",
    viewCopy: "View Copy",
    uppcCert: "UPPC Cert",
    documentsTitle: "Store Documents",
    documentsSubtitle: "Public drug licences & UPPC certificates",
    viewDocument: "View Document",
    openNewTab: "Open / Download",
    packSizeLabel: "Pack Size",
    manufacturerLabel: "Manufacturer",
    categoryLabel: "Category",
    quantityLabel: "Available Units",
    suggestionsLabel: "Matching Available Medicines",
    verifiedUnder: "Verified under UP FSDA Circular FSDA/OC/2026-27/3208",
    qualificationLabel: "Qualification",
    dutyTimingsLabel: "Duty Timings",
    viewProfile: "View Profile",
    clickPhotoZoom: "Click photo to preview full size",
    viewAllPharmacists: "View All Pharmacists",
    hidePharmacists: "Hide Team",
    teamTitle: "Counter Team",
    teamSubtitle: "Store owner & UPPC pharmacists",
    ownerRoleLabel: "Licensed Proprietor / Owner",
    reviewsTitle: "Customer Reviews",
    reviewsSubtitle: "Feedback from visitors & customers",
    addReviewBtn: "Add Review",
    noReviewsYet: "No approved reviews yet. Be the first to review this store.",
  },
  hi: {
    licensedPremises: "लाइसेंस प्राप्त प्रतिष्ठान",
    searchPlaceholder: "दवा का नाम, जेनेरिक सॉल्ट या कंपनी खोजें...",
    updatedPrefix: "अपडेट",
    valid7Days: "7 दिन वैध",
    hospitalMode: "हॉस्पिटल मोड",
    retailMode: "रिटेल स्टोर",
    qrStandee: "QR स्टैंडी",
    updateStock: "स्टॉक अपडेट करें",
    heroPill: "पब्लिक पोर्टल • बिना लॉगिन",
    heroTitleRetail: "फार्मेसी",
    heroTitleHospital: "हॉस्पिटल फार्मेसी",
    heroDesc:
      "उपलब्ध दवा स्टॉक, ड्रग लाइसेंस व ड्यूटी फार्मासिस्ट देखें। सभी के लिए खुला पोर्टल।",
    noLoginBadge: "बिना लॉगिन प्रवेश",
    verifiedStockBadge: "साप्ताहिक स्टॉक",
    pharmacistHeader: "ड्यूटी फार्मासिस्ट",
    onDuty: "ड्यूटी पर",
    offDuty: "अवकाश पर",
    uppcRegistered: "UPPC पंजीकृत",
    regNo: "पंजीकरण सं.",
    viewLicences: "लाइसेंस देखें",
    scanQr: "QR स्कैन",
    licencesTitle: "लाइसेंस व स्टोर विवरण",
    licencesSubtitle: "सत्यापित ड्रग लाइसेंस व प्रतिष्ठान पता",
    verifiedPremises: "सत्यापित प्रतिष्ठान",
    firmLabel: "फर्म व संचालक",
    propPrefix: "संचालक",
    premisesLabel: "लाइसेंस प्राप्त पता",
    circularLabel: "सर्कुलर संदर्भ",
    circularEffective: "प्रभावी: 1 नवंबर 2026",
    validTill: "वैधता",
    stockTitle: "उपलब्ध दवा स्टॉक",
    showing: "दिखाई जा रही हैं",
    ofLabel: "में से",
    medicines: "दवाएं",
    updatedEvery7: "हर 7 दिन में अपडेट",
    previous: "पिछला",
    next: "अगला",
    pageLabel: "पृष्ठ",
    gridCards: "ग्रिड कार्ड",
    complianceTable: "अनुपालन तालिका",
    all: "सभी",
    inStock: "उपलब्ध",
    lowStock: "कम स्टॉक",
    outOfStock: "स्टॉक समाप्त",
    salt: "सॉल्ट",
    mrp: "MRP",
    ptr: "PTR",
    ptc: "PTC",
    updated: "अपडेट",
    noMeds: "खोज या श्रेणी के अनुसार कोई दवा नहीं मिली।",
    footerTitle:
      "पब्लिक ओपन-एक्सेस फार्मेसी पोर्टल • आधिकारिक स्टॉक व मूल्य विवरण",
    footerSub:
      "ग्राहकों व ड्रग इंस्पेक्टरों के लिए बिना लॉगिन उपलब्ध। आधिकारिक सूचना देखें:",
    printStandee: "काउंटर QR स्टैंडी प्रिंट करें",
    neverUpdated: "अपडेट लंबित",
    viewMap: "मैप देखें",
    viewCopy: "दस्तावेज़ देखें",
    uppcCert: "UPPC प्रमाणपत्र",
    documentsTitle: "स्टोर दस्तावेज़",
    documentsSubtitle: "पब्लिक ड्रग लाइसेंस व प्रमाणपत्र",
    viewDocument: "दस्तावेज़ देखें",
    openNewTab: "नई टैब में खोलें / डाउनलोड",
    packSizeLabel: "पैक आकार",
    manufacturerLabel: "निर्माता कंपनी",
    categoryLabel: "श्रेणी",
    quantityLabel: "उपलब्ध मात्रा",
    suggestionsLabel: "उपलब्ध दवाओं के सुझाव",
    verifiedUnder: "UP FSDA सर्कुलर FSDA/OC/2026-27/3208 के अंतर्गत सत्यापित",
    qualificationLabel: "योग्यता",
    dutyTimingsLabel: "ड्यूटी समय",
    viewProfile: "प्रोफ़ाइल देखें",
    clickPhotoZoom: "बड़ी फ़ोटो देखने के लिए क्लिक करें",
    viewAllPharmacists: "सभी फार्मासिस्ट देखें",
    hidePharmacists: "टीम छुपाएं",
    teamTitle: "काउंटर टीम",
    teamSubtitle: "स्टोर संचालक व पंजीकृत फार्मासिस्ट",
    ownerRoleLabel: "लाइसेंस संचालक / ओनर",
    reviewsTitle: "ग्राहक समीक्षाएं",
    reviewsSubtitle: "ग्राहकों व आगंतुकों के अनुभव",
    addReviewBtn: "समीक्षा जोड़ें",
    noReviewsYet: "अभी कोई समीक्षा प्रकाशित नहीं हुई है।",
  },
} as const;

const PASTEL_THEMES = [
  { bg: "bg-[#FEF4E4]", iconBg: "bg-[#FDE2B8]", iconText: "text-[#B45309]" },
  { bg: "bg-[#FDEEE7]", iconBg: "bg-[#FAD6C5]", iconText: "text-[#C2410C]" },
  { bg: "bg-[#FCECF3]", iconBg: "bg-[#F9D2E4]", iconText: "text-[#BE185D]" },
];

export function PublicPharmacySite({
  pharmacy,
  initialMedicines,
  initialTotalMedicines,
  initialCategories,
  initialReviews = [],
  pageSize = 8,
  officialUrl,
  dashboardHref,
}: PublicPharmacySiteProps) {
  const toast = useToast();
  const adminLoginHref =
    dashboardHref === "/dashboard" ? "/login" : `/p/${pharmacy.slug}/login`;
  const resolvedDashboardHref =
    dashboardHref || `/p/${pharmacy.slug}/dashboard`;
  const [canOpenDashboard, setCanOpenDashboard] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.user) return;
        const u = data.user as { role?: string; pharmacyId?: string | null };
        if (
          u.role === "superadmin" ||
          (u.pharmacyId && u.pharmacyId === pharmacy._id)
        ) {
          setCanOpenDashboard(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pharmacy._id]);
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "table">(
    pharmacy.layoutVariant === "clinical-table" ? "table" : "grid"
  );
  const [pharmacistIdx, setPharmacistIdx] = useState(0);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [stockSearchOpen, setStockSearchOpen] = useState(false);
  const stockSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [filterOriginX, setFilterOriginX] = useState("75%");
  const stockToolbarRef = useRef<HTMLDivElement | null>(null);
  const [showAllTeam, setShowAllTeam] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    reviewerName: "",
    reviewerSubtitle: "",
    rating: 5,
    comment: "",
  });
  const [teamOriginX, setTeamOriginX] = useState("75%");
  const [teamSliderState, setTeamSliderState] = useState({
    needsSlider: false,
    canLeft: false,
    canRight: false,
  });
  const teamWrapRef = useRef<HTMLDivElement | null>(null);
  const teamSliderRef = useRef<HTMLDivElement | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [activeDoc, setActiveDoc] = useState<{
    title: string;
    category: string;
    fileUrl: string;
    fileType: "image" | "pdf";
  } | null>(null);
  const [selectedMedicine, setSelectedMedicine] = useState<MedicineDTO | null>(
    null
  );
  const [selectedPharmacist, setSelectedPharmacist] =
    useState<PharmacistItem | null>(null);
  const [pharmacistPhotoPreview, setPharmacistPhotoPreview] = useState<{
    name: string;
    photoUrl: string;
  } | null>(null);
  const [suggestTarget, setSuggestTarget] = useState<"header" | "stock" | null>(
    null
  );
  const [remoteSuggestions, setRemoteSuggestions] = useState<MedicineDTO[]>([]);

  const isShowcase = pharmacy._id === "showcase";
  const [page, setPage] = useState(1);
  const [remoteMedicines, setRemoteMedicines] =
    useState<MedicineDTO[]>(initialMedicines);
  const [remoteTotal, setRemoteTotal] = useState<number>(
    initialTotalMedicines ?? initialMedicines.length
  );
  const [loadingPage, setLoadingPage] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const mountedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setSplashFading(true), 260);
    const hideTimer = setTimeout(() => {
      setShowSplash(false);
      window.dispatchEvent(new Event("app:layout-settled"));
    }, 520);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [pharmacy._id]);

  const updateTeamSliderBounds = useCallback(() => {
    const el = teamSliderRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setTeamSliderState({
      needsSlider: maxScroll > 6,
      canLeft: el.scrollLeft > 4,
      canRight: el.scrollLeft < maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    if (!showAllTeam) return;
    const raf = requestAnimationFrame(updateTeamSliderBounds);
    const el = teamSliderRef.current;
    const ro =
      typeof ResizeObserver !== "undefined" && el
        ? new ResizeObserver(() => updateTeamSliderBounds())
        : null;
    if (ro && el) ro.observe(el);
    window.addEventListener("resize", updateTeamSliderBounds);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener("resize", updateTeamSliderBounds);
    };
  }, [showAllTeam, updateTeamSliderBounds]);

  const handleToggleAllTeam = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btnRect = e.currentTarget.getBoundingClientRect();
    const wrapRect = teamWrapRef.current?.getBoundingClientRect();
    if (wrapRect && wrapRect.width > 0) {
      const centerX = Math.max(
        24,
        Math.min(wrapRect.width - 24, btnRect.left + btnRect.width / 2 - wrapRect.left)
      );
      setTeamOriginX(`${Math.round(centerX)}px`);
    }
    setShowAllTeam((prev) => !prev);
  };

  const slideTeamBy = (direction: -1 | 1) => {
    const el = teamSliderRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 290, behavior: "smooth" });
  };

  const handleToggleCategoryMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const btnRect = e.currentTarget.getBoundingClientRect();
    const barRect = stockToolbarRef.current?.getBoundingClientRect();
    if (barRect && barRect.width > 0) {
      const centerX = Math.max(
        24,
        Math.min(
          barRect.width - 24,
          btnRect.left + btnRect.width / 2 - barRect.left
        )
      );
      setFilterOriginX(`${Math.round(centerX)}px`);
    }
    setCategoryMenuOpen((prev) => !prev);
  };

  const handleSubmitStoreReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isShowcase) {
      toast.info("Reviews are saved on live pharmacy stores.");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pharmacyId: pharmacy._id,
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
        data.message || "Thank you! Review submitted for store approval."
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

  const t = COPY[lang];
  const isHospital = pharmacy.storeType === "hospital";
  const palette = useMemo(
    () => resolvePharmacyPalette(pharmacy),
    [pharmacy]
  );
  const layoutVariant: LayoutVariantKey =
    (pharmacy.layoutVariant as LayoutVariantKey) || "modern-cards";
  const isCompactMobile = layoutVariant === "compact-mobile";
  const publicCustomFields = useMemo(
    () => (pharmacy.medicineFields || []).filter((f) => f.showOnPublic !== false),
    [pharmacy.medicineFields]
  );
  const updatedDateStr = pharmacy.lastStockUpdatedAt
    ? formatIstShortDate(pharmacy.lastStockUpdatedAt)
    : t.neverUpdated;

  const categories = useMemo(() => {
    if (initialCategories && initialCategories.length > 0) {
      return initialCategories;
    }
    const set = new Set<string>();
    for (const m of initialMedicines) {
      if (m.category && m.category.trim()) {
        set.add(m.category.trim());
      }
    }
    return Array.from(set);
  }, [initialCategories, initialMedicines]);

  const fetchPagedMedicines = async (
    nextPage: number,
    nextQuery: string,
    nextCategory: string,
    nextLimit = pageSize
  ) => {
    if (isShowcase) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoadingPage(true);

    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(nextLimit),
      });
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextCategory !== "ALL") params.set("category", nextCategory);

      const res = await fetch(
        `/api/pharmacies/${pharmacy._id}/medicines?${params.toString()}`,
        { signal: controller.signal }
      );
      if (!res.ok) return;
      const data = await res.json();
      setRemoteMedicines(data.medicines || []);
      setRemoteTotal(Number(data.total ?? 0));
    } catch {
      // Ignore aborted requests
    } finally {
      setLoadingPage(false);
    }
  };

  // Debounced search fetch + live suggestions for live MongoDB stores
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (isShowcase) return;

    const timer = setTimeout(() => {
      void fetchPagedMedicines(1, query, selectedCategory);
      const q = query.trim();
      if (q) {
        fetch(
          `/api/pharmacies/${pharmacy._id}/medicines?q=${encodeURIComponent(q)}&limit=6`
        )
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.medicines) setRemoteSuggestions(d.medicines);
          })
          .catch(() => {});
      }
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    if (!isShowcase) return remoteSuggestions;
    return initialMedicines
      .filter(
        (m) =>
          m.brandName.toLowerCase().includes(q) ||
          m.genericSalt.toLowerCase().includes(q) ||
          m.manufacturer.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [query, isShowcase, remoteSuggestions, initialMedicines]);

  const handleSelectSuggestion = (med: MedicineDTO) => {
    setSelectedMedicine(med);
    setSuggestTarget(null);
  };

  const showcaseFiltered = useMemo(() => {
    if (!isShowcase) return [];
    const q = query.trim().toLowerCase();
    return initialMedicines.filter((m) => {
      if (selectedCategory !== "ALL" && m.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        m.brandName.toLowerCase().includes(q) ||
        m.genericSalt.toLowerCase().includes(q) ||
        m.manufacturer.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [isShowcase, initialMedicines, query, selectedCategory]);

  const totalItems = isShowcase ? showcaseFiltered.length : remoteTotal;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  const displayedMedicines = useMemo(() => {
    if (!isShowcase) return remoteMedicines;
    const start = (safePage - 1) * pageSize;
    return showcaseFiltered.slice(start, start + pageSize);
  }, [isShowcase, remoteMedicines, showcaseFiltered, safePage, pageSize]);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setPage(1);
  };

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    setPage(1);
    if (!isShowcase) {
      void fetchPagedMedicines(1, query, cat);
    }
  };

  const handlePageChange = (nextPage: number) => {
    const bounded = Math.max(1, Math.min(totalPages, nextPage));
    setPage(bounded);
    if (!isShowcase) {
      void fetchPagedMedicines(bounded, query, selectedCategory);
    }
    document.getElementById("stock")?.scrollIntoView({ behavior: "smooth" });
  };

  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  const activePharmacist =
    pharmacy.pharmacists[pharmacistIdx] || pharmacy.pharmacists[0] || null;

  const allPublicDocuments = useMemo(() => {
    const list: {
      id: string;
      title: string;
      category: string;
      fileUrl: string;
      fileType: "image" | "pdf";
    }[] = [];

    for (const lic of pharmacy.licences) {
      if (lic.documentUrl) {
        const isPdf = lic.documentUrl.toLowerCase().includes(".pdf");
        list.push({
          id: `lic-${lic._id || lic.licenceNumber}`,
          title: `${lic.formType} (${lic.licenceNumber})`,
          category: "Drug Licence",
          fileUrl: lic.documentUrl,
          fileType: isPdf ? "pdf" : "image",
        });
      }
    }

    for (const ph of pharmacy.pharmacists) {
      if (ph.certificateUrl) {
        const isPdf = ph.certificateUrl.toLowerCase().includes(".pdf");
        list.push({
          id: `ph-${ph._id || ph.uppcRegNumber}`,
          title: `${ph.fullName} — UPPC (${ph.uppcRegNumber})`,
          category: "Pharmacist Certificate",
          fileUrl: ph.certificateUrl,
          fileType: isPdf ? "pdf" : "image",
        });
      }
    }

    for (const doc of pharmacy.documents || []) {
      if (doc.fileUrl) {
        list.push({
          id: `doc-${doc._id || doc.title}`,
          title: doc.title || doc.category,
          category: doc.category,
          fileUrl: doc.fileUrl,
          fileType: doc.fileType === "pdf" ? "pdf" : "image",
        });
      }
    }

    return list;
  }, [pharmacy.licences, pharmacy.pharmacists, pharmacy.documents]);

  const statusPill = (status: MedicineDTO["stockStatus"]) => {
    if (status === "IN_STOCK") {
      return (
        <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
          {t.inStock}
        </span>
      );
    }
    if (status === "LOW_STOCK") {
      return (
        <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
          {t.lowStock}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-bold text-[#B91C1C]">
        {t.outOfStock}
      </span>
    );
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FFFFFF] text-[#111827]">
      {/* SUBTLE BRANDED SPLASH SCREEN (Fades out smoothly in 350ms, click to skip) */}
      {showSplash && (
        <div
          onClick={() => setShowSplash(false)}
          style={{
            background: `linear-gradient(135deg, ${palette.heroFrom}, ${palette.heroTo})`,
            color: palette.heroText,
          }}
          className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center px-6 text-center transition-opacity duration-300 ${
            splashFading ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <div
            style={{
              backgroundColor: palette.darkAccent,
              color: palette.heroFrom,
            }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl shadow-xl"
          >
            <div
              style={{ borderColor: palette.heroFrom }}
              className="flex h-9 w-9 items-center justify-center rounded-lg border-2"
            >
              <Plus className="h-6 w-6 stroke-[3]" />
            </div>
          </div>
          <h2
            style={{ color: palette.heroText }}
            className="mt-4 text-xl font-black tracking-tight sm:text-2xl"
          >
            {pharmacy.name}
          </h2>
          <p
            style={{ color: palette.heroText, opacity: 0.85 }}
            className="mt-1 text-xs font-semibold"
          >
            {pharmacy.district}, Uttar Pradesh • UP FSDA Circular 3208
          </p>
          <div
            style={{
              backgroundColor: palette.softBg,
              color: palette.darkAccent,
              border: `1px solid ${palette.softBorder}`,
            }}
            className="mt-5 flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Opening Verified Store Portal...
          </div>
        </div>
      )}

      {/* TOP NAVIGATION HEADER */}
      <header className="relative z-[80] border-b border-slate-100 bg-white">
        <div
          className={`mx-auto max-w-[1220px] px-4 sm:px-6 ${
            isCompactMobile ? "py-3" : "py-3 sm:py-3.5"
          }`}
        >
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            {/* Brand & Store Name + Mobile Compact Controls */}
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                {pharmacy.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={normalizeDisplayImageUrl(pharmacy.logoUrl)}
                    alt={pharmacy.name}
                    loading="lazy"
                    decoding="async"
                    className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover sm:h-11 sm:w-11"
                  />
                ) : (
                  <div
                    style={{
                      backgroundColor: palette.heroFrom,
                      color: palette.heroText,
                    }}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm sm:h-11 sm:w-11"
                  >
                    <div
                      style={{ borderColor: palette.heroText }}
                      className="flex h-5 w-5 items-center justify-center rounded-md border-2 sm:h-6 sm:w-6"
                    >
                      <Plus className="h-3.5 w-3.5 stroke-[3] sm:h-4 sm:w-4" />
                    </div>
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="truncate text-base font-extrabold tracking-tight text-slate-900 sm:text-xl">
                    {pharmacy.name}
                  </h1>
                  <p className="flex items-center gap-1 truncate text-[11px] font-medium text-slate-500 sm:text-xs">
                    <MapPin className="h-3 w-3 shrink-0 text-slate-400 sm:h-3.5 sm:w-3.5" />
                    <span className="truncate">
                      {pharmacy.district}, UP • {t.licensedPremises}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5 md:hidden">
                <button
                  type="button"
                  aria-expanded={mobileSearchOpen || query.trim().length > 0}
                  aria-label="Expand medicine search"
                  title="Search"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setMobileSearchOpen((prev) => {
                      const next = !prev;
                      if (next) {
                        setTimeout(() => mobileSearchInputRef.current?.focus(), 40);
                      }
                      return next;
                    });
                  }}
                  style={
                    mobileSearchOpen || query.trim().length > 0
                      ? { backgroundColor: palette.darkAccent, color: "#ffffff" }
                      : { backgroundColor: palette.heroFrom, color: palette.heroText }
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full shadow-xs transition active:scale-95"
                >
                  {mobileSearchOpen ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <Search className="h-3.5 w-3.5 stroke-[2.5]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setLang(lang === "en" ? "hi" : "en")}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                >
                  <Languages
                    className="h-3.5 w-3.5"
                    style={{ color: palette.darkAccent }}
                  />
                  {lang === "en" ? "हिन्दी" : "EN"}
                </button>
                <button
                  type="button"
                  aria-expanded={headerMenuOpen}
                  aria-label="Open store navigation menu"
                  title="Menu"
                  onClick={() => {
                    setMobileSearchOpen(false);
                    setHeaderMenuOpen((prev) => !prev);
                  }}
                  style={{
                    borderColor: palette.softBorder,
                    backgroundColor: palette.softBg,
                    color: palette.darkAccent,
                  }}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition hover:opacity-90 active:scale-95"
                >
                  {headerMenuOpen ? (
                    <X className="h-3.5 w-3.5" />
                  ) : (
                    <Menu className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Desktop Nav Links + Compact Expandable Search Everywhere */}
            <div className="flex flex-wrap items-center justify-end gap-2">
              <nav
                aria-label="Desktop quick navigation"
                className="mr-1 hidden items-center gap-4 text-xs font-bold text-slate-600 md:flex"
              >
                <a href="#stock" className="hover:text-slate-950">
                  {t.stockTitle}
                </a>
                <a href="#licences" className="hover:text-slate-950">
                  {t.licencesTitle}
                </a>
              </nav>

              {/* Compact Search Expandable Trigger (Desktop & Mobile) */}
              {mobileSearchOpen || query.trim().length > 0 ? (
                <div className="animate-origin-menu origin-right relative z-[90] w-full md:w-[290px] lg:w-[330px]">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSuggestTarget(null);
                      document
                        .getElementById("stock")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] p-1 shadow-sm"
                  >
                    <button
                      type="submit"
                      aria-label="Search stock"
                      style={{
                        backgroundColor: palette.heroFrom,
                        color: palette.heroText,
                      }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    >
                      <Search className="h-3.5 w-3.5 stroke-[2.5]" />
                    </button>
                    <input
                      ref={mobileSearchInputRef}
                      type="text"
                      value={query}
                      onFocus={() => setSuggestTarget("header")}
                      onBlur={() => setTimeout(() => setSuggestTarget(null), 150)}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        const shouldScroll =
                          query.trim().length === 0 && nextVal.trim().length > 0;
                        handleQueryChange(nextVal);
                        setSuggestTarget("header");
                        if (shouldScroll) {
                          document
                            .getElementById("stock")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                      }}
                      placeholder={t.searchPlaceholder}
                      className="w-full bg-transparent pr-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none sm:text-sm"
                    />
                    <button
                      type="button"
                      aria-label="Close search"
                      onClick={() => {
                        handleQueryChange("");
                        setSuggestTarget(null);
                        setMobileSearchOpen(false);
                      }}
                      className="mr-0.5 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </form>

                  {suggestTarget === "header" && suggestions.length > 0 && (
                    <div className="absolute left-0 right-0 top-full z-[95] mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                      <div className="border-b border-slate-100 bg-slate-50 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t.suggestionsLabel}
                      </div>
                      <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                        {suggestions.map((med) => (
                          <li key={med._id}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectSuggestion(med);
                              }}
                              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F7FEE7]"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-xs font-extrabold text-slate-900">
                                  {med.brandName}
                                </p>
                                <p className="truncate text-[11px] text-slate-500">
                                  {med.genericSalt || med.manufacturer}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {med.mrp !== null && (
                                  <span className="font-mono text-xs font-bold text-slate-800">
                                    ₹{med.mrp.toFixed(2)}
                                  </span>
                                )}
                                {statusPill(med.stockStatus)}
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  aria-expanded={false}
                  aria-label="Expand medicine search"
                  title="Search"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setMobileSearchOpen(true);
                    setTimeout(() => mobileSearchInputRef.current?.focus(), 40);
                  }}
                  style={{
                    backgroundColor: palette.heroFrom,
                    color: palette.heroText,
                  }}
                  className="hidden h-9 w-9 items-center justify-center rounded-full shadow-xs transition hover:opacity-90 active:scale-95 md:inline-flex"
                >
                  <Search className="h-4 w-4 stroke-[2.5]" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "hi" : "en")}
                className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 md:inline-flex"
              >
                <Languages
                  className="h-3.5 w-3.5"
                  style={{ color: palette.darkAccent }}
                />
                {lang === "en" ? "हिन्दी" : "EN"}
              </button>
              <Link
                href={canOpenDashboard ? resolvedDashboardHref : adminLoginHref}
                style={{
                  borderColor: palette.softBorder,
                  backgroundColor: palette.softBg,
                  color: palette.darkAccent,
                }}
                className="hidden items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition hover:opacity-90 md:inline-flex"
              >
                {canOpenDashboard ? (
                  <>
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    Dashboard
                  </>
                ) : (
                  <>
                    <LogIn className="h-3.5 w-3.5" />
                    Admin Login
                  </>
                )}
              </Link>
            </div>
          </div>

          {/* Origin-Aware Header Menu Panel (Small Devices Only) */}
          {headerMenuOpen && (
            <div className="animate-origin-menu origin-top-right relative z-[90] mt-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl md:hidden">
              <nav
                aria-label="Store sections menu"
                className="grid grid-cols-2 gap-1.5 text-xs font-bold text-slate-700 sm:grid-cols-3 md:flex md:flex-wrap md:items-center md:gap-2"
              >
                <a
                  href="#stock"
                  onClick={() => setHeaderMenuOpen(false)}
                  className="rounded-xl bg-slate-50 px-3 py-2 hover:bg-[#F7FEE7] hover:text-[#143310]"
                >
                  {t.stockTitle}
                </a>
                <a
                  href="#licences"
                  onClick={() => setHeaderMenuOpen(false)}
                  className="rounded-xl bg-slate-50 px-3 py-2 hover:bg-[#F7FEE7] hover:text-[#143310]"
                >
                  {t.licencesTitle}
                </a>
                {allPublicDocuments.length > 0 && (
                  <a
                    href="#documents"
                    onClick={() => setHeaderMenuOpen(false)}
                    className="rounded-xl bg-slate-50 px-3 py-2 hover:bg-[#F7FEE7] hover:text-[#143310]"
                  >
                    {t.documentsTitle}
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setShowAllTeam(true);
                    setTimeout(() => {
                      document
                        .getElementById("counter-team-roster")
                        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                    }, 60);
                  }}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-left hover:bg-[#F7FEE7] hover:text-[#143310]"
                >
                  {t.teamTitle}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    setQrModalOpen(true);
                  }}
                  className="rounded-xl bg-slate-50 px-3 py-2 text-left hover:bg-[#F7FEE7] hover:text-[#143310]"
                >
                  {t.scanQr}
                </button>
                <Link
                  href={canOpenDashboard ? resolvedDashboardHref : adminLoginHref}
                  onClick={() => setHeaderMenuOpen(false)}
                  style={{
                    backgroundColor: palette.darkAccent,
                    color: "#ffffff",
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 md:hidden"
                >
                  {canOpenDashboard ? (
                    <>
                      <LayoutDashboard className="h-3.5 w-3.5" />
                      Dashboard
                    </>
                  ) : (
                    <>
                      <LogIn className="h-3.5 w-3.5" />
                      Admin Login
                    </>
                  )}
                </Link>
              </nav>
            </div>
          )}
        </div>
      </header>

      <main
        className={`mx-auto max-w-[1220px] px-4 sm:px-6 ${
          isCompactMobile ? "space-y-8 py-5" : "space-y-14 py-8"
        }`}
      >
        {/* HERO BANNER */}
        <section
          style={{
            background: `linear-gradient(135deg, ${palette.heroFrom}, ${palette.heroTo})`,
          }}
          className={`relative overflow-hidden shadow-sm transition-shadow duration-300 hover:shadow-lg ${
            isCompactMobile
              ? "rounded-2xl p-4 sm:p-6"
              : "rounded-2xl p-4 sm:rounded-[28px] sm:p-8 lg:p-10"
          }`}
        >
          {/* Decorative soft circles matching reference */}
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-white/15" />
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/15" />

          <div
            className={`relative grid items-center ${
              isCompactMobile ? "gap-4 lg:grid-cols-12" : "gap-6 lg:grid-cols-12 lg:gap-8"
            }`}
          >
            {/* Left Copy */}
            <div className="min-w-0 lg:col-span-7">
              <span
                style={{ color: palette.heroText }}
                className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/10 px-3 py-1 text-[11px] font-bold sm:px-3.5 sm:py-1.5 sm:text-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate sm:whitespace-normal">
                  {t.heroPill}
                </span>
              </span>

              <h2
                style={{ color: palette.heroText }}
                className={`font-black tracking-tight ${
                  isCompactMobile
                    ? "mt-3 text-2xl sm:text-4xl"
                    : "mt-4 text-3xl sm:mt-5 sm:text-5xl lg:text-6xl"
                }`}
              >
                {t.heroTitleRetail}
              </h2>
              {isHospital && (
                <p
                  style={{
                    backgroundColor: palette.darkAccent,
                    color: palette.heroFrom,
                  }}
                  className="mt-1.5 inline-block rounded-full px-3 py-0.5 text-xs font-bold"
                >
                  {t.heroTitleHospital} • PTR / PTC / MRP Disclosed
                </p>
              )}

              <p
                style={{ color: palette.heroText, opacity: 0.9 }}
                className={`max-w-xl font-medium leading-relaxed ${
                  isCompactMobile ? "mt-2 text-xs sm:text-sm" : "mt-4 text-sm sm:text-base"
                }`}
              >
                {t.heroDesc}
              </p>

              <div
                className={`flex flex-wrap gap-2.5 ${
                  isCompactMobile ? "mt-4" : "mt-7"
                }`}
              >
                <span
                  style={{ color: palette.heroText }}
                  className="inline-flex items-center gap-2 rounded-full bg-black/10 px-4 py-2 text-xs font-bold"
                >
                  <LockOpen className="h-3.5 w-3.5" />
                  {t.noLoginBadge}
                </span>
                <span
                  style={{ color: palette.heroText }}
                  className="inline-flex items-center gap-2 rounded-full bg-black/10 px-4 py-2 text-xs font-bold"
                >
                  <CalendarCheck2 className="h-3.5 w-3.5" />
                  {t.verifiedStockBadge} • {updatedDateStr}
                </span>
              </div>
            </div>

            {/* Right Floating Pharmacist Card */}
            <div className="min-w-0 lg:col-span-5">
              <div className="hover-card-lift rounded-2xl bg-white p-4 shadow-xl shadow-[#143310]/10 hover:shadow-2xl sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold tracking-wider text-slate-400">
                    {t.pharmacistHeader}
                  </span>
                  {activePharmacist && (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        activePharmacist.isOnDuty
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          activePharmacist.isOnDuty
                            ? "bg-[#22C55E]"
                            : "bg-slate-400"
                        }`}
                      />
                      {activePharmacist.isOnDuty ? t.onDuty : t.offDuty}
                    </span>
                  )}
                </div>

                {activePharmacist ? (
                  <div
                    key={activePharmacist._id || pharmacistIdx}
                    className="animate-slide-card mt-4 flex items-start gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPharmacist(activePharmacist)}
                      aria-label={`View ${activePharmacist.fullName} profile and photo`}
                      className="group relative shrink-0 cursor-pointer rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#143310]"
                    >
                      {activePharmacist.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={normalizeDisplayImageUrl(
                            activePharmacist.photoUrl
                          )}
                          alt={activePharmacist.fullName}
                          loading="lazy"
                          decoding="async"
                          className="h-16 w-16 rounded-2xl border border-[#DCFCE7] object-cover transition group-hover:scale-105 group-hover:border-[#84D83B]"
                        />
                      ) : (
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] text-sm font-extrabold text-[#166534] transition group-hover:bg-[#DCFCE7]">
                          {activePharmacist.fullName
                            .split(" ")
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join("")
                            .toUpperCase()}
                        </div>
                      )}
                      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#22C55E] text-white ring-2 ring-white">
                        <BadgeCheck className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => setSelectedPharmacist(activePharmacist)}
                        className="text-left hover:underline"
                      >
                        <h3 className="text-base font-extrabold text-slate-900">
                          {activePharmacist.fullName}
                        </h3>
                      </button>
                      <p className="text-xs font-medium text-slate-500">
                        {activePharmacist.qualification}, {t.uppcRegistered}
                      </p>
                      <div className="mt-2 space-y-1 text-xs text-slate-600">
                        <p>
                          {t.regNo}:{" "}
                          <strong className="font-mono text-slate-900">
                            {activePharmacist.uppcRegNumber}
                          </strong>
                        </p>
                        <p className="text-slate-500">
                          {activePharmacist.dutyTimings}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedPharmacist(activePharmacist)
                            }
                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                          >
                            {t.viewProfile}
                          </button>
                          {activePharmacist.certificateUrl && (
                            <button
                              type="button"
                              onClick={() => {
                                setPdfLoading(
                                  activePharmacist.certificateUrl!
                                    .toLowerCase()
                                    .includes(".pdf")
                                );
                                setActiveDoc({
                                  title: `${activePharmacist.fullName} — UPPC Certificate`,
                                  category: "Pharmacist Certificate",
                                  fileUrl: activePharmacist.certificateUrl!,
                                  fileType: activePharmacist
                                    .certificateUrl!.toLowerCase()
                                    .includes(".pdf")
                                    ? "pdf"
                                    : "image",
                                });
                              }}
                              style={{
                                backgroundColor: palette.softBg,
                                color: palette.badgeText,
                                borderColor: palette.softBorder,
                              }}
                              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition hover:opacity-85"
                            >
                              <FileText className="h-3 w-3" />
                              {t.uppcCert}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-slate-500">
                    Pharmacist credentials pending update.
                  </p>
                )}

                {pharmacy.pharmacists.length > 1 && (
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {pharmacy.pharmacists.map((ph, idx) => (
                        <button
                          key={ph._id || idx}
                          type="button"
                          onClick={() => setPharmacistIdx(idx)}
                          style={
                            pharmacistIdx === idx
                              ? { backgroundColor: palette.darkAccent, color: "#ffffff" }
                              : undefined
                          }
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-150 active:scale-95 ${
                            pharmacistIdx === idx
                              ? "shadow-xs"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                          }`}
                        >
                          {ph.fullName.split(" ")[0]}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="Previous pharmacist"
                        onClick={() =>
                          setPharmacistIdx(
                            (prev) =>
                              (prev - 1 + pharmacy.pharmacists.length) %
                              pharmacy.pharmacists.length
                          )
                        }
                        className="rounded-full border border-slate-200 bg-white p-1 text-slate-600 transition hover:bg-slate-100 active:scale-95"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next pharmacist"
                        onClick={() =>
                          setPharmacistIdx(
                            (prev) => (prev + 1) % pharmacy.pharmacists.length
                          )
                        }
                        className="rounded-full border border-slate-200 bg-white p-1 text-slate-600 transition hover:bg-slate-100 active:scale-95"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href="#licences"
                    style={{ backgroundColor: palette.darkAccent }}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
                  >
                    <FileBadge2 className="h-4 w-4 shrink-0" />
                    {t.viewLicences}
                  </a>
                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <QrCode className="h-4 w-4 shrink-0" />
                    {t.scanQr}
                  </button>
                  <button
                    type="button"
                    aria-expanded={showAllTeam}
                    aria-controls="counter-team-roster"
                    onClick={handleToggleAllTeam}
                    style={{
                      borderColor: palette.softBorder,
                      backgroundColor: showAllTeam ? palette.darkAccent : palette.softBg,
                      color: showAllTeam ? "#ffffff" : palette.darkAccent,
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-all duration-150 hover:opacity-95 active:scale-[0.98]"
                  >
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {showAllTeam
                        ? t.hidePharmacists
                        : `${t.viewAllPharmacists} (${1 + pharmacy.pharmacists.length})`}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                        showAllTeam ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ORIGIN-AWARE DROPDOWN PANEL BELOW: ALL PERSONS BEHIND THE COUNTER (OWNER + PHARMACISTS) */}
        <div ref={teamWrapRef} className="relative">
          {showAllTeam && (
            <div
              id="counter-team-roster"
              style={{ transformOrigin: `${teamOriginX} top` }}
              className="animate-origin-menu rounded-2xl border border-slate-200 bg-white p-4 shadow-lg shadow-slate-900/5 sm:p-5"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                      {t.teamTitle}
                    </h3>
                    <span
                      style={{
                        backgroundColor: palette.softBg,
                        color: palette.badgeText,
                        borderColor: palette.softBorder,
                      }}
                      className="rounded-full border px-2.5 py-0.5 text-[10px] font-bold"
                    >
                      1 Owner • {pharmacy.pharmacists.length} Pharmacist
                      {pharmacy.pharmacists.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {t.teamSubtitle}
                  </p>
                </div>

                <div className="flex items-center gap-1.5">
                  {teamSliderState.needsSlider && (
                    <>
                      <button
                        type="button"
                        aria-label="Slide team left"
                        disabled={!teamSliderState.canLeft}
                        onClick={() => slideTeamBy(-1)}
                        className="rounded-full border border-slate-200 bg-white p-1.5 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Slide team right"
                        disabled={!teamSliderState.canRight}
                        onClick={() => slideTeamBy(1)}
                        className="rounded-full border border-slate-200 bg-white p-1.5 text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-label="Close team roster"
                    onClick={() => setShowAllTeam(false)}
                    className="rounded-full border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* X-Axis Slider (Hidden Scrollbar) */}
              <div
                ref={teamSliderRef}
                onScroll={updateTeamSliderBounds}
                className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-1 scroll-smooth"
              >
                {/* Owner / Licensed Proprietor Card */}
                <article className="hover-card-lift flex w-[255px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-indigo-200/80 bg-[#EEF5FF]/70 p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DBEAFE] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1D4ED8]">
                        <Crown className="h-3 w-3" />
                        Owner
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                        Licence Holder
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#DBEAFE] text-sm font-black text-[#1D4ED8]">
                        {pharmacy.proprietorName
                          .split(" ")
                          .slice(0, 2)
                          .map((w) => w[0])
                          .join("")
                          .toUpperCase() || "OW"}
                      </div>
                      <div className="min-w-0">
                        <h4 className="truncate text-sm font-extrabold text-slate-900">
                          {pharmacy.proprietorName}
                        </h4>
                        <p className="truncate text-[11px] font-semibold text-[#1D4ED8]">
                          {t.ownerRoleLabel}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1 rounded-xl border border-indigo-100 bg-white/90 px-3 py-2 text-[11px] text-slate-600">
                      <p className="truncate font-semibold text-slate-800">
                        {pharmacy.name}
                      </p>
                      {pharmacy.phone && (
                        <p className="truncate font-mono">{pharmacy.phone}</p>
                      )}
                      <p className="truncate text-slate-500">
                        {pharmacy.district}, Uttar Pradesh
                      </p>
                    </div>
                  </div>

                  <a
                    href="#licences"
                    className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E3A8A] px-3 py-2 text-[11px] font-bold text-white transition hover:opacity-90"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    {t.viewLicences}
                  </a>
                </article>

                {/* All Registered Pharmacists */}
                {pharmacy.pharmacists.map((ph, idx) => (
                  <article
                    key={ph._id || idx}
                    className="hover-card-lift flex w-[255px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 hover:border-[#9AE655] hover:bg-white"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                          {t.uppcRegistered}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            ph.isOnDuty
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-slate-200/80 text-slate-600"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              ph.isOnDuty ? "bg-[#22C55E]" : "bg-slate-400"
                            }`}
                          />
                          {ph.isOnDuty ? t.onDuty : t.offDuty}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setSelectedPharmacist(ph)}
                          aria-label={`View ${ph.fullName} profile`}
                          className="group relative shrink-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#143310]"
                        >
                          {ph.photoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={normalizeDisplayImageUrl(ph.photoUrl)}
                              alt={ph.fullName}
                              loading="lazy"
                              decoding="async"
                              className="h-12 w-12 rounded-xl border border-[#DCFCE7] object-cover transition group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] text-xs font-extrabold text-[#166534]">
                              {ph.fullName
                                .split(" ")
                                .slice(0, 2)
                                .map((w) => w[0])
                                .join("")
                                .toUpperCase()}
                            </div>
                          )}
                        </button>

                        <div className="min-w-0">
                          <h4 className="truncate text-sm font-extrabold text-slate-900">
                            {ph.fullName}
                          </h4>
                          <p className="truncate text-[11px] font-medium text-slate-500">
                            {ph.qualification}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 space-y-1 rounded-xl border border-slate-200/70 bg-white px-3 py-2 text-[11px] text-slate-600">
                        <p className="truncate">
                          {t.regNo}:{" "}
                          <strong className="font-mono text-slate-900">
                            {ph.uppcRegNumber}
                          </strong>
                        </p>
                        <p className="truncate text-slate-500">
                          {ph.dutyTimings}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedPharmacist(ph)}
                        style={{ backgroundColor: palette.darkAccent }}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-bold text-white transition hover:opacity-90"
                      >
                        {t.viewProfile}
                      </button>
                      {ph.certificateUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            const isPdf = ph.certificateUrl!
                              .toLowerCase()
                              .includes(".pdf");
                            setPdfLoading(isPdf);
                            setActiveDoc({
                              title: `${ph.fullName} — UPPC Certificate`,
                              category: "Pharmacist Certificate",
                              fileUrl: ph.certificateUrl!,
                              fileType: isPdf ? "pdf" : "image",
                            });
                          }}
                          style={{
                            backgroundColor: palette.softBg,
                            color: palette.badgeText,
                            borderColor: palette.softBorder,
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-bold transition hover:opacity-85"
                        >
                          <FileText className="h-3 w-3" />
                          {t.uppcCert}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* AVAILABLE STOCKS */}
        <ScrollReveal>
        <section
          id="stock"
          style={
            {
              "--brand-hover-bg": `color-mix(in srgb, ${palette.heroTo} 20%, #ffffff)`,
              "--brand-hover-border": palette.softBorder,
            } as React.CSSProperties
          }
          className="scroll-mt-4 space-y-4"
        >
          {/* Compact Symmetrical Toolbar */}
          <div ref={stockToolbarRef} className="relative z-[70] space-y-2.5">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
              {/* Left: Title & Compact Count Pill */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
                <h2 className="text-lg font-black tracking-tight text-slate-900 sm:text-xl">
                  {t.stockTitle}
                </h2>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                  <strong className="text-slate-900">
                    {startItem}–{endItem}
                  </strong>
                  <span>{t.ofLabel}</span>
                  <strong className="text-slate-900">{totalItems}</strong>
                  {loadingPage && (
                    <Loader2 className="h-3 w-3 animate-spin text-slate-500" />
                  )}
                </span>
              </div>

              {/* Right: Symmetrical Search Expand + Origin Filter Menu + View Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                {/* Expandable Stock Search */}
                <div className="relative flex items-center">
                  {stockSearchOpen || query.trim().length > 0 ? (
                    <div className="animate-origin-menu origin-right relative w-full min-w-[210px] sm:w-64">
                      <div className="flex w-full items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2.5 py-1.5 shadow-xs">
                        <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <input
                          ref={stockSearchInputRef}
                          type="text"
                          value={query}
                          onFocus={() => setSuggestTarget("stock")}
                          onBlur={() =>
                            setTimeout(() => setSuggestTarget(null), 150)
                          }
                          onChange={(e) => {
                            handleQueryChange(e.target.value);
                            setSuggestTarget("stock");
                          }}
                          placeholder={t.searchPlaceholder}
                          className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Clear and collapse stock search"
                          onClick={() => {
                            handleQueryChange("");
                            setSuggestTarget(null);
                            setStockSearchOpen(false);
                          }}
                          className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {suggestTarget === "stock" && suggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full z-[95] mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                          <div className="border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {t.suggestionsLabel}
                          </div>
                          <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                            {suggestions.map((med) => (
                              <li key={med._id}>
                                <button
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelectSuggestion(med);
                                  }}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-[#F7FEE7]"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-extrabold text-slate-900">
                                      {med.brandName}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-500">
                                      {med.genericSalt || med.manufacturer}
                                    </p>
                                  </div>
                                  {statusPill(med.stockStatus)}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-expanded={false}
                      aria-label="Expand medicine search"
                      title="Search"
                      onClick={() => {
                        setCategoryMenuOpen(false);
                        setStockSearchOpen(true);
                        setTimeout(
                          () => stockSearchInputRef.current?.focus(),
                          40
                        );
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                    >
                      <Search className="h-3.5 w-3.5 text-slate-600" />
                    </button>
                  )}
                </div>

                {/* Origin-Aware Category Filter Trigger (Icon-Only) */}
                <button
                  type="button"
                  aria-expanded={categoryMenuOpen}
                  aria-controls="stock-category-menu"
                  aria-label={`Filter categories (${selectedCategory})`}
                  title={
                    selectedCategory === "ALL"
                      ? "Filter by category"
                      : `Filter: ${selectedCategory}`
                  }
                  onClick={handleToggleCategoryMenu}
                  style={
                    selectedCategory !== "ALL" || categoryMenuOpen
                      ? {
                          backgroundColor: palette.darkAccent,
                          color: "#ffffff",
                          borderColor: palette.darkAccent,
                        }
                      : undefined
                  }
                  className={`relative inline-flex h-8 w-8 items-center justify-center rounded-full border transition active:scale-95 ${
                    selectedCategory !== "ALL" || categoryMenuOpen
                      ? "shadow-xs"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {selectedCategory !== "ALL" && (
                    <span
                      style={{ backgroundColor: palette.heroFrom }}
                      className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white"
                    />
                  )}
                </button>

                {/* Symmetrical Grid / Table Toggle */}
                <div className="grid grid-cols-2 rounded-full border border-slate-200 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("grid")}
                    className={`inline-flex h-7 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold transition ${
                      viewMode === "grid"
                        ? "bg-slate-900 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>{t.gridCards}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("table")}
                    className={`inline-flex h-7 items-center justify-center gap-1 rounded-full px-2.5 text-xs font-semibold transition ${
                      viewMode === "table"
                        ? "bg-slate-900 text-white shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Table2 className="h-3.5 w-3.5" />
                    <span>{t.complianceTable}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Origin-Aware Category Filter Dropdown Menu */}
            {categoryMenuOpen && (
              <div
                id="stock-category-menu"
                style={{ transformOrigin: `${filterOriginX} top` }}
                className="animate-origin-menu relative z-[85] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/10"
              >
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Filter by Category ({categories.length + 1})
                  </span>
                  <button
                    type="button"
                    aria-label="Close category filter"
                    onClick={() => setCategoryMenuOpen(false)}
                    className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleCategoryChange("ALL");
                      setCategoryMenuOpen(false);
                    }}
                    style={
                      selectedCategory === "ALL"
                        ? {
                            backgroundColor: palette.darkAccent,
                            color: "#ffffff",
                          }
                        : undefined
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      selectedCategory === "ALL"
                        ? "shadow-xs"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {t.all}
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        handleCategoryChange(cat);
                        setCategoryMenuOpen(false);
                      }}
                      style={
                        selectedCategory === cat
                          ? {
                              backgroundColor: palette.darkAccent,
                              color: "#ffffff",
                            }
                          : undefined
                      }
                      className={`truncate rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                        selectedCategory === cat
                          ? "shadow-xs"
                          : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {loadingPage ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: pageSize }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-48 animate-pulse rounded-2xl border border-slate-200/70 bg-[#F8FAFC] p-4"
                >
                  <div className="flex justify-between">
                    <div className="h-5 w-20 rounded-full bg-slate-200" />
                    <div className="h-5 w-16 rounded-full bg-[#DCFCE7]" />
                  </div>
                  <div className="mt-4 h-5 w-32 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
                  <div className="mt-4 h-8 w-full rounded-xl bg-white" />
                </div>
              ))}
            </div>
          ) : displayedMedicines.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-14 text-center text-sm text-slate-500">
              {t.noMeds}
            </div>
          ) : viewMode === "grid" && isCompactMobile ? (
            /* COMPACT MOBILE QR-SCANNER LIST LAYOUT */
            <div key={`compact-${safePage}`} className="animate-tab-slide grid gap-2.5 md:grid-cols-2">
              {displayedMedicines.map((med) => (
                <article
                  key={med._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedMedicine(med)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedMedicine(med);
                    }
                  }}
                  className="hover-card-lift med-hover-brand flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-[#F8FAFC] px-3.5 py-2.5 hover:shadow-md"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-extrabold text-slate-900">
                        {med.brandName}
                      </h3>
                      {statusPill(med.stockStatus)}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {med.genericSalt || med.manufacturer || pharmacy.name}
                      {med.packSize ? ` • ${med.packSize}` : ""}
                    </p>
                    {isHospital && (
                      <p className="mt-0.5 font-mono text-[10px] font-semibold text-blue-800">
                        {t.ptr}: {med.ptr !== null ? `₹${med.ptr.toFixed(2)}` : "—"} •{" "}
                        {t.ptc}: {med.ptc !== null ? `₹${med.ptc.toFixed(2)}` : "—"}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-medium text-slate-400">
                      {t.mrp}
                    </p>
                    <p className="font-mono text-sm font-black text-slate-900">
                      {med.mrp !== null ? `₹${med.mrp.toFixed(2)}` : "—"}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          ) : viewMode === "grid" ? (
            /* GRID CARDS VIEW (Reference.png Layout) */
            <div key={`grid-${safePage}`} className="animate-tab-slide grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {displayedMedicines.map((med) => (
                <article
                  key={med._id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedMedicine(med)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedMedicine(med);
                    }
                  }}
                  className="hover-card-lift med-hover-brand group flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 hover:shadow-lg"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        {med.category || "GENERAL"}
                      </span>
                      {statusPill(med.stockStatus)}
                    </div>

                    <h3 className="mt-3 text-base font-extrabold text-slate-900">
                      {med.brandName}
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      {med.manufacturer || pharmacy.name}
                    </p>

                    <div className="mt-3 rounded-xl border border-slate-200/60 bg-white px-3 py-2 text-xs text-slate-600">
                      <strong className="font-semibold text-slate-800">
                        {t.salt}:
                      </strong>{" "}
                      {med.genericSalt || "—"}
                    </div>
                  </div>

                  <div className="mt-4 border-t border-slate-200/70 pt-3">
                    {isHospital && (
                      <div className="mb-2 flex items-center justify-between rounded-lg bg-blue-50/80 px-2.5 py-1 text-[11px] font-semibold text-blue-900">
                        <span>
                          {t.ptr}:{" "}
                          {med.ptr !== null ? `₹${med.ptr.toFixed(2)}` : "—"}
                        </span>
                        <span>
                          {t.ptc}:{" "}
                          {med.ptc !== null ? `₹${med.ptc.toFixed(2)}` : "—"}
                        </span>
                      </div>
                    )}

                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-medium text-slate-400">
                          {t.mrp}
                          {med.packSize ? ` • ${med.packSize}` : ""}
                        </p>
                        <p className="text-lg font-black tracking-tight text-slate-900">
                          {med.mrp !== null ? `₹${med.mrp.toFixed(2)}` : "—"}
                        </p>
                      </div>
                      <div className="text-right text-[10px] text-slate-400">
                        <p>{t.updated}</p>
                        <p className="font-semibold text-slate-600">
                          {formatIstShortDate(
                            med.updatedAt || pharmacy.lastStockUpdatedAt
                          )}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            /* COMPLIANCE TABLE VIEW */
            <div key={`table-${safePage}`} className="animate-tab-slide overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="px-4 py-3">Brand Name</th>
                    <th className="px-4 py-3">Generic Salt</th>
                    <th className="px-4 py-3">Manufacturer</th>
                    <th className="px-4 py-3">Pack</th>
                    {isHospital && (
                      <>
                        <th className="px-4 py-3 text-right">PTR</th>
                        <th className="px-4 py-3 text-right">PTC</th>
                      </>
                    )}
                    <th className="px-4 py-3 text-right">MRP</th>
                    {publicCustomFields.map((f) => (
                      <th key={f.key} className="px-4 py-3">
                        {f.label}
                      </th>
                    ))}
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedMedicines.map((med) => (
                    <tr
                      key={med._id}
                      onClick={() => setSelectedMedicine(med)}
                      className="med-row-hover cursor-pointer"
                    >
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {med.brandName}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {med.genericSalt || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {med.manufacturer || "—"}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {med.packSize || "—"}
                      </td>
                      {isHospital && (
                        <>
                          <td className="px-4 py-3 text-right font-mono text-slate-700">
                            {med.ptr !== null ? `₹${med.ptr.toFixed(2)}` : "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-slate-700">
                            {med.ptc !== null ? `₹${med.ptc.toFixed(2)}` : "—"}
                          </td>
                        </>
                      )}
                      <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                        {med.mrp !== null ? `₹${med.mrp.toFixed(2)}` : "—"}
                      </td>
                      {publicCustomFields.map((f) => (
                        <td key={f.key} className="px-4 py-3 text-xs text-slate-600">
                          {med.customFields?.[f.key] || "—"}
                        </td>
                      ))}
                      <td className="px-4 py-3 text-right">
                        {statusPill(med.stockStatus)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {totalItems > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs font-medium text-slate-500">
                {t.pageLabel}{" "}
                <strong className="text-slate-900">{safePage}</strong> {t.ofLabel}{" "}
                <strong className="text-slate-900">{totalPages}</strong> •{" "}
                {startItem}–{endItem} {t.ofLabel} {totalItems} {t.medicines}
              </p>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1 || loadingPage}
                  onClick={() => handlePageChange(safePage - 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  {t.previous}
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter(
                    (p) =>
                      p === 1 ||
                      p === totalPages ||
                      Math.abs(p - safePage) <= 1
                  )
                  .map((p, idx, arr) => {
                    const prev = arr[idx - 1];
                    const showEllipsis = prev !== undefined && p - prev > 1;
                    return (
                      <span key={p} className="inline-flex items-center gap-1.5">
                        {showEllipsis && (
                          <span className="px-1 text-xs text-slate-400">
                            ...
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={loadingPage}
                          onClick={() => handlePageChange(p)}
                          style={
                            p === safePage
                              ? { backgroundColor: palette.darkAccent, color: "#ffffff" }
                              : undefined
                          }
                          className={`h-8 min-w-8 rounded-full px-2.5 text-xs font-bold transition ${
                            p === safePage
                              ? ""
                              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {p}
                        </button>
                      </span>
                    );
                  })}

                <button
                  type="button"
                  disabled={safePage >= totalPages || loadingPage}
                  onClick={() => handlePageChange(safePage + 1)}
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {t.next}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </section>
        </ScrollReveal>

        {/* OFFICIAL DRUG LICENCE & PREMISES DETAILS */}
        <ScrollReveal delayMs={80}>
        <section id="licences" className="scroll-mt-4 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                {t.licencesTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.licencesSubtitle}
              </p>
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              {t.verifiedPremises}
            </span>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {/* Firm & Proprietor */}
            <div className="hover-card-lift rounded-2xl border border-transparent bg-[#EEF5FF] p-4 hover:border-blue-200 hover:shadow-md">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DBEAFE] text-[#1D4ED8]">
                <Building2 className="h-4 w-4" />
              </div>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t.firmLabel}
              </p>
              <p className="mt-1 text-xs font-extrabold text-slate-900">
                {pharmacy.name}
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-600">
                {t.propPrefix}: {pharmacy.proprietorName}
              </p>
            </div>

            {/* Dynamic Drug Licence Pastel Cards */}
            {pharmacy.licences.map((lic, idx) => {
              const tone = PASTEL_THEMES[idx % PASTEL_THEMES.length];
              return (
                <div
                  key={lic._id || idx}
                  className={`gsap-card hover-card-lift rounded-2xl border border-transparent p-4 hover:border-slate-200 hover:shadow-md ${tone.bg}`}
                >
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone.iconBg} ${tone.iconText}`}
                  >
                    {idx % 2 === 0 ? (
                      <FileText className="h-4 w-4" />
                    ) : (
                      <Package className="h-4 w-4" />
                    )}
                  </div>
                  <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {lic.formType}
                  </p>
                  <p className="mt-1 break-all font-mono text-xs font-extrabold text-slate-900">
                    {lic.licenceNumber}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-slate-600">
                    {t.validTill}: {lic.validUpto}
                  </p>
                  {lic.documentUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        const isPdf = lic.documentUrl!
                          .toLowerCase()
                          .includes(".pdf");
                        setPdfLoading(isPdf);
                        setActiveDoc({
                          title: `${lic.formType} (${lic.licenceNumber})`,
                          category: "Drug Licence",
                          fileUrl: lic.documentUrl!,
                          fileType: isPdf ? "pdf" : "image",
                        });
                      }}
                      className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-xs hover:bg-white"
                    >
                      <FileText className="h-3 w-3" />
                      {t.viewCopy}
                    </button>
                  )}
                </div>
              );
            })}

            {/* Licensed Premises */}
            <div className="hover-card-lift rounded-2xl border border-transparent bg-[#EFEFFE] p-4 hover:border-indigo-200 hover:shadow-md">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E0E7FF] text-[#4338CA]">
                <MapPin className="h-4 w-4" />
              </div>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t.premisesLabel}
              </p>
              <p className="mt-1 text-xs font-bold leading-snug text-slate-900">
                {pharmacy.address}, {pharmacy.district}
                {pharmacy.pincode ? `, UP ${pharmacy.pincode}` : ", UP"}
              </p>
              {pharmacy.googleMapsUrl && (
                <a
                  href={pharmacy.googleMapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#4338CA] hover:underline"
                >
                  {t.viewMap} <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* Circular Reference */}
            <div className="hover-card-lift rounded-2xl border border-transparent bg-[#EAF8EE] p-4 hover:border-emerald-200 hover:shadow-md">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#15803D]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                {t.circularLabel}
              </p>
              <p className="mt-1 font-mono text-xs font-extrabold text-slate-900">
                FSDA/OC/2026-27/3208
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-600">
                {t.circularEffective}
              </p>
            </div>
          </div>
        </section>
        </ScrollReveal>

        {/* UPLOADED COMPLIANCE DOCUMENTS (VIEWABLE BY VISITORS) */}
        {allPublicDocuments.length > 0 && (
          <ScrollReveal delayMs={80}>
          <section id="documents" className="space-y-4">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                {t.documentsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.documentsSubtitle}
              </p>
            </div>

            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {allPublicDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="gsap-card hover-card-lift flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 hover:border-[#9AE655] hover:bg-white hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        {doc.category}
                      </span>
                      <span className="rounded-full bg-[#EAF8EE] px-2 py-0.5 text-[10px] font-bold uppercase text-[#15803D]">
                        {doc.fileType}
                      </span>
                    </div>
                    <h3 className="mt-3 text-sm font-extrabold text-slate-900">
                      {doc.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPdfLoading(doc.fileType === "pdf");
                      setActiveDoc(doc);
                    }}
                    style={{ backgroundColor: palette.darkAccent }}
                    className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white transition hover:opacity-90"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    {t.viewDocument}
                  </button>
                </div>
              ))}
            </div>
          </section>
          </ScrollReveal>
        )}

        {/* VISUAL COUNTER VERIFICATION & QR HIGHLIGHT */}
        <ScrollReveal delayMs={60}>
        <section className="grid gap-5 md:grid-cols-2">
          <div className="gsap-card hover-card-lift flex flex-col items-center gap-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5 hover:border-[#9AE655] hover:bg-white hover:shadow-md sm:flex-row">
            <div className="gsap-parallax w-36 shrink-0 rounded-xl bg-white p-2 shadow-2xs">
              <MorphVisual
                primarySrc="/images/qr-standee-visual.png"
                secondarySrc="/images/pharmacy-hero-visual.png"
                primaryAlt="Billing counter QR standee verification"
                secondaryAlt="Open digital pharmacy portal preview"
                imgClassName="h-28 w-full rounded-lg object-contain"
              />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <span
                style={{
                  backgroundColor: palette.softBg,
                  color: palette.badgeText,
                }}
                className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              >
                {t.qrStandee}
              </span>
              <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
                {t.printStandee}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Scan or print the official counter QR for instant mobile verification.
              </p>
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                style={{ backgroundColor: palette.darkAccent }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90"
              >
                <QrCode className="h-3.5 w-3.5" />
                {t.scanQr}
              </button>
            </div>
          </div>

          <div className="gsap-card hover-card-lift flex flex-col items-center gap-4 rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-5 hover:border-[#9AE655] hover:bg-white hover:shadow-md sm:flex-row">
            <div className="gsap-parallax w-36 shrink-0 rounded-xl bg-white p-2 shadow-2xs">
              <MorphVisual
                primarySrc="/images/pharmacist-compliance-visual.png"
                secondarySrc="/images/licence-vault-visual.png"
                primaryAlt="Registered pharmacist digital verification"
                secondaryAlt="Verified Form 20/21 compliance certificate"
                imgClassName="h-28 w-full rounded-lg object-contain"
              />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <span
                style={{
                  backgroundColor: palette.softBg,
                  color: palette.badgeText,
                }}
                className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
              >
                {t.uppcRegistered}
              </span>
              <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
                {t.teamTitle}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {t.teamSubtitle}
              </p>
              <button
                type="button"
                onClick={() => {
                  setShowAllTeam(true);
                  setTimeout(() => {
                    document
                      .getElementById("counter-team-roster")
                      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                  }, 60);
                }}
                style={{ backgroundColor: palette.darkAccent }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white transition hover:opacity-90"
              >
                <Users className="h-3.5 w-3.5" />
                {t.viewAllPharmacists}
              </button>
            </div>
          </div>
        </section>
        </ScrollReveal>

        {/* VISITOR REVIEWS SECTION */}
        <ScrollReveal delayMs={80}>
        <section id="reviews" className="scroll-mt-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                {t.reviewsTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.reviewsSubtitle}
                {initialReviews.length > 0
                  ? ` • ${(
                      initialReviews.reduce((s, r) => s + r.rating, 0) /
                      initialReviews.length
                    ).toFixed(1)} ★ (${initialReviews.length})`
                  : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((prev) => !prev)}
              style={{
                backgroundColor: palette.softBg,
                color: palette.darkAccent,
                borderColor: palette.softBorder,
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition hover:opacity-90"
            >
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              {showReviewForm ? "Close" : t.addReviewBtn}
            </button>
          </div>

          {showReviewForm && (
            <form
              onSubmit={handleSubmitStoreReview}
              style={{
                backgroundColor: palette.softBg,
                borderColor: palette.softBorder,
              }}
              className="animate-origin-menu origin-top-right space-y-3 rounded-2xl border p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-slate-900">
                  Review {pharmacy.name}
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
                  placeholder="Locality / Visit Purpose (Optional)"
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
                  style={{ backgroundColor: palette.darkAccent }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-xs font-bold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {submittingReview && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Submit Review
                </button>
              </div>
            </form>
          )}

          {initialReviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-500">
              {t.noReviewsYet}
            </div>
          ) : (
            <HorizontalReviewCarousel
              badgeBg={palette.softBg}
              badgeText={palette.badgeText}
              items={initialReviews.map((rev) => ({
                id: rev._id,
                reviewerName: rev.reviewerName,
                reviewerSubtitle: rev.reviewerSubtitle,
                rating: rev.rating,
                comment: rev.comment,
              }))}
            />
          )}
        </section>
        </ScrollReveal>
      </main>

      {/* FOOTER */}
      <footer className="mt-10 border-t border-slate-200/80 bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <div className="text-xs text-slate-500">
            <p className="font-bold text-slate-700">{t.footerTitle}</p>
            <p className="mt-1">
              {t.footerSub}{" "}
              <a
                href="https://www.nppaipdms.gov.in"
                target="_blank"
                rel="noreferrer"
                style={{ color: palette.badgeText }}
                className="font-bold underline"
              >
                nppaipdms.gov.in
              </a>
              {" • "}
              <button
                type="button"
                onClick={() => {
                  setPdfLoading(true);
                  setActiveDoc({
                    title: "Official Pharmacy Order (PDF)",
                    category: "Official Government Circular",
                    fileUrl: OFFICIAL_ORDER_PDF_URL,
                    fileType: "pdf",
                  });
                }}
                style={{ color: palette.badgeText }}
                className="font-bold underline"
              >
                Official Order (PDF)
              </button>
              {" • "}
              <button
                type="button"
                onClick={() => {
                  setPdfLoading(true);
                  setActiveDoc({
                    title: "NPPA O.M. dt 04-02-2025 (Para 24 & 25)",
                    category: "NPPA Official Circular",
                    fileUrl: NPPA_CIRCULAR_PDF_URL,
                    fileType: "pdf",
                  });
                }}
                style={{ color: palette.badgeText }}
                className="font-bold underline"
              >
                NPPA Circular (PDF)
              </button>
              {" • "}
              <Link
                href="/privacy-policy"
                style={{ color: palette.badgeText }}
                className="font-bold underline"
              >
                Privacy Policy
              </Link>
              {" • "}
              <Link
                href="/refund-policy"
                style={{ color: palette.badgeText }}
                className="font-bold underline"
              >
                Refund Policy
              </Link>
              .
            </p>
          </div>

          <button
            type="button"
            onClick={() => setQrModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 shadow-xs hover:bg-slate-50"
          >
            <QrCode className="h-4 w-4 text-slate-600" />
            {t.printStandee}
          </button>
        </div>
      </footer>

      {/* INSTANT QR STANDEE MODAL */}
      {qrModalOpen && (
        <div
          onClick={() => setQrModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0D2709]/55 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div
              style={{
                background: `linear-gradient(to right, ${palette.heroFrom}, ${palette.heroTo})`,
              }}
              className="print:hidden flex items-center justify-between px-4 py-2.5"
            >
              <div className="flex items-center gap-2">
                <QrCode
                  className="h-4 w-4"
                  style={{ color: palette.heroText }}
                />
                <h3
                  style={{ color: palette.heroText }}
                  className="text-sm font-extrabold"
                >
                  Counter QR Standee
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close QR standee"
                onClick={() => setQrModalOpen(false)}
                style={{ color: palette.darkAccent }}
                className="rounded-full bg-white/80 p-1 hover:bg-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="p-3">
              <QrStandeeGenerator
                pharmacy={pharmacy}
                officialUrl={officialUrl}
                compact
              />
            </div>
          </div>
        </div>
      )}

      {/* DOCUMENT / PDF VIEWER MODAL FOR VISITORS */}
      {activeDoc && (
        <div
          onClick={() => setActiveDoc(null)}
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[#0D2709]/60 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div
              style={{
                background: `linear-gradient(to right, ${palette.heroFrom}, ${palette.heroTo})`,
              }}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <span
                  style={{ color: palette.heroText }}
                  className="rounded-full bg-black/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                >
                  {activeDoc.category}
                </span>
                <h3
                  style={{ color: palette.heroText }}
                  className="mt-1 truncate text-sm font-extrabold sm:text-base"
                >
                  {activeDoc.title}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={toViewableDocumentUrl(activeDoc.fileUrl, true)}
                  target="_blank"
                  rel="noreferrer"
                  style={{ backgroundColor: palette.darkAccent }}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {t.openNewTab}
                </a>
                <button
                  type="button"
                  aria-label="Close document viewer"
                  onClick={() => setActiveDoc(null)}
                  style={{ color: palette.darkAccent }}
                  className="rounded-full bg-white/80 p-1.5 hover:bg-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex max-h-[75vh] min-h-[320px] items-center justify-center overflow-auto bg-[#F8FAFC] p-3">
              {activeDoc.fileType === "pdf" ? (
                <>
                  {pdfLoading && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                      <Loader2 className="h-6 w-6 animate-spin text-[#15803D]" />
                      Loading PDF document...
                    </div>
                  )}
                  <iframe
                    src={`${toViewableDocumentUrl(activeDoc.fileUrl)}#toolbar=1&navpanes=0&view=FitH`}
                    title={activeDoc.title}
                    onLoad={() => setPdfLoading(false)}
                    className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white"
                  />
                </>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={normalizeDisplayImageUrl(activeDoc.fileUrl)}
                  alt={activeDoc.title}
                  loading="lazy"
                  decoding="async"
                  className="max-h-[70vh] rounded-xl object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* DETAILED MEDICINE CARD MODAL */}
      {selectedMedicine && (
        <div
          onClick={() => setSelectedMedicine(null)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0D2709]/50 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Compact Theme Header matching website palette */}
            <div
              style={{
                background: `linear-gradient(to right, ${palette.heroFrom}, ${palette.heroTo})`,
              }}
              className="px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    style={{ color: palette.heroText }}
                    className="rounded-full bg-black/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                  >
                    {selectedMedicine.category || "General"}
                  </span>
                  {statusPill(selectedMedicine.stockStatus)}
                </div>
                <button
                  type="button"
                  aria-label="Close medicine details"
                  onClick={() => setSelectedMedicine(null)}
                  style={{ color: palette.darkAccent }}
                  className="rounded-full bg-white/80 p-1 hover:bg-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <h3
                style={{ color: palette.heroText }}
                className="mt-2 text-lg font-extrabold leading-tight"
              >
                {selectedMedicine.brandName}
              </h3>
              <p
                style={{ color: palette.heroText, opacity: 0.9 }}
                className="text-[11px] font-medium"
              >
                {t.manufacturerLabel}:{" "}
                <strong className="font-bold">
                  {selectedMedicine.manufacturer || pharmacy.name}
                </strong>
              </p>
            </div>

            <div className="space-y-2.5 p-4">
              {/* Salt */}
              <div
                style={{
                  borderColor: palette.softBorder,
                  backgroundColor: palette.softBg,
                }}
                className="rounded-xl border px-3 py-2"
              >
                <p
                  style={{ color: palette.badgeText }}
                  className="text-[10px] font-bold uppercase tracking-wider"
                >
                  {t.salt}
                </p>
                <p
                  style={{ color: palette.darkAccent }}
                  className="text-xs font-bold"
                >
                  {selectedMedicine.genericSalt || "—"}
                </p>
              </div>

              {/* Compact Metadata Grid */}
              <dl className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.packSizeLabel}
                  </dt>
                  <dd className="font-bold text-slate-800">
                    {selectedMedicine.packSize || "—"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.quantityLabel}
                  </dt>
                  <dd className="font-bold text-slate-800">
                    {selectedMedicine.quantity > 0
                      ? `${selectedMedicine.quantity} units`
                      : "—"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.categoryLabel}
                  </dt>
                  <dd className="font-bold text-slate-800">
                    {selectedMedicine.category || "General"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.updated}
                  </dt>
                  <dd className="font-bold text-slate-800">
                    {formatIstShortDate(
                      selectedMedicine.updatedAt || pharmacy.lastStockUpdatedAt
                    )}
                  </dd>
                </div>
                {publicCustomFields.map((f) => {
                  const val = selectedMedicine.customFields?.[f.key];
                  if (!val) return null;
                  return (
                    <div
                      key={f.key}
                      className="rounded-xl bg-[#F8FAFC] px-3 py-2"
                    >
                      <dt className="text-[10px] font-medium text-slate-400">
                        {f.label}
                      </dt>
                      <dd className="font-bold text-slate-800">{val}</dd>
                    </div>
                  );
                })}
              </dl>

              {/* Pricing Strip matching website theme */}
              <div
                style={{
                  borderColor: palette.softBorder,
                  backgroundColor: palette.softBg,
                }}
                className={`grid gap-2 rounded-xl border px-3 py-2.5 ${
                  isHospital ? "grid-cols-3" : "grid-cols-1"
                }`}
              >
                {isHospital && (
                  <>
                    <div>
                      <p
                        style={{ color: palette.badgeText }}
                        className="text-[10px] font-bold uppercase"
                      >
                        {t.ptr}
                      </p>
                      <p
                        style={{ color: palette.darkAccent }}
                        className="font-mono text-sm font-extrabold"
                      >
                        {selectedMedicine.ptr !== null
                          ? `₹${selectedMedicine.ptr.toFixed(2)}`
                          : "—"}
                      </p>
                    </div>
                    <div>
                      <p
                        style={{ color: palette.badgeText }}
                        className="text-[10px] font-bold uppercase"
                      >
                        {t.ptc}
                      </p>
                      <p
                        style={{ color: palette.darkAccent }}
                        className="font-mono text-sm font-extrabold"
                      >
                        {selectedMedicine.ptc !== null
                          ? `₹${selectedMedicine.ptc.toFixed(2)}`
                          : "—"}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p
                    style={{ color: palette.badgeText }}
                    className="text-[10px] font-bold uppercase"
                  >
                    {t.mrp}
                  </p>
                  <p
                    style={{ color: palette.darkAccent }}
                    className="font-mono text-base font-black"
                  >
                    {selectedMedicine.mrp !== null
                      ? `₹${selectedMedicine.mrp.toFixed(2)}`
                      : "—"}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                <span
                  style={{ color: palette.badgeText }}
                  className="inline-flex items-center gap-1 font-semibold"
                >
                  <ShieldCheck className="h-3 w-3" />
                  {t.verifiedUnder}
                </span>
                <span className="font-semibold text-slate-700">
                  {pharmacy.name}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHARMACIST PROFILE DETAILS & PHOTO PREVIEW MODAL */}
      {selectedPharmacist && (
        <div
          onClick={() => setSelectedPharmacist(null)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0D2709]/50 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-pop w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <div
              style={{
                background: `linear-gradient(to right, ${palette.heroFrom}, ${palette.heroTo})`,
              }}
              className="px-4 py-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    style={{ color: palette.heroText }}
                    className="rounded-full bg-black/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  >
                    {t.pharmacistHeader}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      selectedPharmacist.isOnDuty
                        ? "bg-white text-[#15803D]"
                        : "bg-white/70 text-slate-600"
                    }`}
                  >
                    {selectedPharmacist.isOnDuty ? t.onDuty : t.offDuty}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close pharmacist details"
                  onClick={() => setSelectedPharmacist(null)}
                  style={{ color: palette.darkAccent }}
                  className="rounded-full bg-white/80 p-1 hover:bg-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex items-center gap-4">
                {selectedPharmacist.photoUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setPharmacistPhotoPreview({
                        name: selectedPharmacist.fullName,
                        photoUrl: selectedPharmacist.photoUrl,
                      })
                    }
                    className="group relative shrink-0 cursor-pointer overflow-hidden rounded-2xl border-2 border-[#BBF7D0]"
                    title={t.clickPhotoZoom}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={normalizeDisplayImageUrl(
                        selectedPharmacist.photoUrl
                      )}
                      alt={selectedPharmacist.fullName}
                      className="h-24 w-24 object-cover transition group-hover:scale-105"
                    />
                  </button>
                ) : (
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border-2 border-[#BBF7D0] bg-[#F0FDF4] text-xl font-extrabold text-[#166534]">
                    {selectedPharmacist.fullName
                      .split(" ")
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()}
                  </div>
                )}

                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold leading-tight text-slate-900">
                    {selectedPharmacist.fullName}
                  </h3>
                  <p className="mt-0.5 text-xs font-semibold text-[#15803D]">
                    {t.uppcRegistered}
                  </p>
                  {selectedPharmacist.photoUrl && (
                    <p className="mt-1 text-[10px] text-slate-400">
                      {t.clickPhotoZoom}
                    </p>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.qualificationLabel}
                  </dt>
                  <dd className="font-bold text-slate-800">
                    {selectedPharmacist.qualification}
                  </dd>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.regNo}
                  </dt>
                  <dd className="font-mono font-bold text-slate-900">
                    {selectedPharmacist.uppcRegNumber}
                  </dd>
                </div>
                <div className="col-span-2 rounded-xl bg-[#F8FAFC] px-3 py-2">
                  <dt className="text-[10px] font-medium text-slate-400">
                    {t.dutyTimingsLabel}
                  </dt>
                  <dd className="font-bold text-slate-800">
                    {selectedPharmacist.dutyTimings}
                  </dd>
                </div>
              </dl>

              {selectedPharmacist.certificateUrl && (
                <button
                  type="button"
                  onClick={() => {
                    const certUrl = selectedPharmacist.certificateUrl!;
                    const isPdf = certUrl.toLowerCase().includes(".pdf");
                    setSelectedPharmacist(null);
                    setPdfLoading(isPdf);
                    setActiveDoc({
                      title: `${selectedPharmacist.fullName} — UPPC Certificate`,
                      category: "Pharmacist Certificate",
                      fileUrl: certUrl,
                      fileType: isPdf ? "pdf" : "image",
                    });
                  }}
                  style={{ backgroundColor: palette.darkAccent }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition hover:opacity-90"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {t.uppcCert}
                </button>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[10px] text-slate-500">
                <span
                  style={{ color: palette.badgeText }}
                  className="inline-flex items-center gap-1 font-semibold"
                >
                  <ShieldCheck className="h-3 w-3" />
                  {t.verifiedUnder}
                </span>
                <span className="font-semibold text-slate-700">
                  {pharmacy.district}, UP
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INDEPENDENT COMPACT PHARMACIST PHOTO PREVIEW (IN FRONT, DETAILS CARD SIZE, NO FRAME) */}
      {pharmacistPhotoPreview && (
        <div
          onClick={() => setPharmacistPhotoPreview(null)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0D2709]/60 p-3 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <button
              type="button"
              aria-label="Close pharmacist photo preview"
              onClick={() => setPharmacistPhotoPreview(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-black/55 p-1.5 text-white hover:bg-black/75"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={normalizeDisplayImageUrl(pharmacistPhotoPreview.photoUrl)}
              alt={pharmacistPhotoPreview.name}
              className="max-h-[70vh] w-full object-cover"
            />
          </div>
        </div>
      )}
    </div>
  );
}

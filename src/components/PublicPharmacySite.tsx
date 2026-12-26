"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  BadgeCheck,
  Building2,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileBadge2,
  FileText,
  Languages,
  LayoutGrid,
  Loader2,
  LockOpen,
  MapPin,
  Package,
  Plus,
  QrCode,
  Search,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import type { MedicineDTO, PharmacistItem, PharmacyDTO } from "@/types/pharmacy";
import { formatIstShortDate } from "@/lib/date-format";
import {
  normalizeDisplayImageUrl,
  OFFICIAL_ORDER_PDF_URL,
  toViewableDocumentUrl,
} from "@/lib/media-url";
import {
  resolvePharmacyPalette,
  type LayoutVariantKey,
} from "@/lib/theme-presets";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useVirtualWindow } from "@/components/VirtualScroll";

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
    heroPill: "UP FSDA Circular 3208 Compliant • Public Open Portal (No Login)",
    heroTitleRetail: "Pharmacy",
    heroTitleHospital: "Hospital Pharmacy",
    heroDesc:
      "Open public compliance portal for patients and Drug Inspectors across Uttar Pradesh. Browse live weekly medicine stock, verified drug licence details, and registered pharmacist credentials with zero login or OTP barrier.",
    noLoginBadge: "No Login / OTP Barrier",
    verifiedStockBadge: "Verified Weekly Stock",
    pharmacistHeader: "REGISTERED PHARMACIST ON DUTY",
    onDuty: "On Duty",
    offDuty: "Off Duty",
    uppcRegistered: "UPPC Registered",
    regNo: "Reg No",
    viewLicences: "View Drug Licences",
    scanQr: "Scan QR",
    licencesTitle: "Official Drug Licence & Premises Details",
    licencesSubtitle:
      "Mandatory public disclosure under UP FSDA Circular FSDA/OC/2026-27/3208",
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
      "Public Open-Access Pharmacy Portal • UP FSDA Circular No. FSDA/OC/2026-27/3208",
    footerSub:
      "Zero login or OTP required for patients and Drug Inspectors. Verify state notices at",
    printStandee: "Print Counter QR Standee",
    neverUpdated: "Pending Update",
    viewMap: "View Map",
    viewCopy: "View Copy",
    uppcCert: "UPPC Cert",
    documentsTitle: "Official Compliance Documents",
    documentsSubtitle:
      "Uploaded drug licences, UPPC certificates, and store compliance records open for public & Drug Inspector verification",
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
    heroPill: "UP FSDA सर्कुलर 3208 अनुपालित • बिना लॉगिन पब्लिक पोर्टल",
    heroTitleRetail: "फार्मेसी",
    heroTitleHospital: "हॉस्पिटल फार्मेसी",
    heroDesc:
      "उत्तर प्रदेश के मरीजों और ड्रग इंस्पेक्टरों के लिए खुला पब्लिक अनुपालन पोर्टल। बिना किसी लॉगिन या OTP के साप्ताहिक दवा स्टॉक, ड्रग लाइसेंस और पंजीकृत फार्मासिस्ट विवरण देखें।",
    noLoginBadge: "बिना लॉगिन / OTP प्रवेश",
    verifiedStockBadge: "सत्यापित साप्ताहिक स्टॉक",
    pharmacistHeader: "ड्यूटी पर पंजीकृत फार्मासिस्ट",
    onDuty: "ड्यूटी पर",
    offDuty: "अवकाश पर",
    uppcRegistered: "UPPC पंजीकृत",
    regNo: "पंजीकरण सं.",
    viewLicences: "ड्रग लाइसेंस देखें",
    scanQr: "QR स्कैन करें",
    licencesTitle: "आधिकारिक ड्रग लाइसेंस व प्रतिष्ठान विवरण",
    licencesSubtitle:
      "UP FSDA सर्कुलर FSDA/OC/2026-27/3208 के अंतर्गत अनिवार्य पब्लिक सूचना",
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
      "पब्लिक ओपन-एक्सेस फार्मेसी पोर्टल • UP FSDA सर्कुलर संख्या FSDA/OC/2026-27/3208",
    footerSub:
      "मरीजों व ड्रग इंस्पेक्टरों के लिए बिना लॉगिन उपलब्ध। आधिकारिक सूचना देखें:",
    printStandee: "काउंटर QR स्टैंडी प्रिंट करें",
    neverUpdated: "अपडेट लंबित",
    viewMap: "मैप देखें",
    viewCopy: "दस्तावेज़ देखें",
    uppcCert: "UPPC प्रमाणपत्र",
    documentsTitle: "आधिकारिक अनुपालन दस्तावेज़",
    documentsSubtitle:
      "पब्लिक व ड्रग इंस्पेक्टर सत्यापन हेतु अपलोड किए गए ड्रग लाइसेंस, फार्मासिस्ट प्रमाणपत्र व अन्य दस्तावेज़",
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
  pageSize = 8,
  officialUrl,
}: PublicPharmacySiteProps) {
  const [lang, setLang] = useState<"en" | "hi">("en");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [viewMode, setViewMode] = useState<"grid" | "table">(
    pharmacy.layoutVariant === "clinical-table" ? "table" : "grid"
  );
  const [pharmacistIdx, setPharmacistIdx] = useState(0);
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
  const [activePageSize, setActivePageSize] = useState<number>(pageSize);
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
    const fadeTimer = setTimeout(() => setSplashFading(true), 350);
    const hideTimer = setTimeout(() => setShowSplash(false), 650);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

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
    nextLimit = activePageSize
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
  const totalPages = Math.max(1, Math.ceil(totalItems / activePageSize));
  const safePage = Math.min(page, totalPages);

  const displayedMedicines = useMemo(() => {
    if (!isShowcase) return remoteMedicines;
    const start = (safePage - 1) * activePageSize;
    return showcaseFiltered.slice(start, start + activePageSize);
  }, [isShowcase, remoteMedicines, showcaseFiltered, safePage, activePageSize]);

  const publicTableVirtual = useVirtualWindow({
    count: displayedMedicines.length,
    itemHeight: 52,
    containerHeight: 520,
    overscan: 6,
    threshold: 16,
  });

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

  const handlePageSizeToggle = (nextSize: number) => {
    setActivePageSize(nextSize);
    setPage(1);
    if (nextSize >= 100) {
      setViewMode("table");
    }
    if (!isShowcase) {
      void fetchPagedMedicines(1, query, selectedCategory, nextSize);
    }
  };

  const startItem = totalItems === 0 ? 0 : (safePage - 1) * activePageSize + 1;
  const endItem = Math.min(safePage * activePageSize, totalItems);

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
    <div className="min-h-screen bg-[#FFFFFF] text-[#111827]">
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
      <header className="border-b border-slate-100 bg-white">
        <div
          className={`mx-auto max-w-[1220px] px-4 sm:px-6 ${
            isCompactMobile ? "py-3" : "py-4"
          }`}
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Brand & Store Name */}
            <div className="flex items-center gap-3">
              {pharmacy.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={normalizeDisplayImageUrl(pharmacy.logoUrl)}
                  alt={pharmacy.name}
                  loading="lazy"
                  decoding="async"
                  className="h-11 w-11 rounded-xl border border-slate-200 object-cover"
                />
              ) : (
                <div
                  style={{
                    backgroundColor: palette.heroFrom,
                    color: palette.heroText,
                  }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm"
                >
                  <div
                    style={{ borderColor: palette.heroText }}
                    className="flex h-6 w-6 items-center justify-center rounded-md border-2"
                  >
                    <Plus className="h-4 w-4 stroke-[3]" />
                  </div>
                </div>
              )}
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
                  {pharmacy.name}
                </h1>
                <p className="flex items-center gap-1 text-xs font-medium text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {pharmacy.district}, UP • {t.licensedPremises}
                </p>
              </div>
            </div>

            {/* Search Bar + Quick Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-[360px]">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSuggestTarget(null);
                    document
                      .getElementById("stock")
                      ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] p-1.5 shadow-xs"
                >
                  <button
                    type="submit"
                    aria-label="Search stock"
                    style={{
                      backgroundColor: palette.heroFrom,
                      color: palette.heroText,
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  >
                    <Search className="h-4 w-4 stroke-[2.5]" />
                  </button>
                  <input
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
                    className="w-full bg-transparent pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => handleQueryChange("")}
                      className="mr-1 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </form>

                {suggestTarget === "header" && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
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

              <button
                type="button"
                onClick={() => setLang(lang === "en" ? "hi" : "en")}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Languages
                  className="h-3.5 w-3.5"
                  style={{ color: palette.darkAccent }}
                />
                {lang === "en" ? "हिन्दी" : "English"}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main
        className={`mx-auto max-w-[1220px] px-4 sm:px-6 ${
          isCompactMobile ? "space-y-6 py-4" : "space-y-10 py-6"
        }`}
      >
        {/* HERO BANNER */}
        <section
          style={{
            background: `linear-gradient(135deg, ${palette.heroFrom}, ${palette.heroTo})`,
          }}
          className={`relative overflow-hidden shadow-sm ${
            isCompactMobile
              ? "rounded-2xl p-4 sm:p-6"
              : "rounded-[28px] p-6 sm:p-10"
          }`}
        >
          {/* Decorative soft circles matching reference */}
          <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-white/15" />
          <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/15" />

          <div
            className={`relative grid items-center ${
              isCompactMobile ? "gap-4 lg:grid-cols-12" : "gap-8 lg:grid-cols-12"
            }`}
          >
            {/* Left Copy */}
            <div className="lg:col-span-7">
              <span
                style={{ color: palette.heroText }}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/10 px-3.5 py-1.5 text-xs font-bold"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {t.heroPill}
              </span>

              <h2
                style={{ color: palette.heroText }}
                className={`font-black tracking-tight ${
                  isCompactMobile
                    ? "mt-3 text-2xl sm:text-4xl"
                    : "mt-5 text-5xl sm:text-6xl"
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
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-white p-5 shadow-xl shadow-[#143310]/10 sm:p-6">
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
                  <div className="mt-4 flex items-start gap-4">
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
                  <div className="mt-3 flex gap-1.5">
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
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          pharmacistIdx === idx
                            ? ""
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {ph.fullName.split(" ")[0]}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mt-5 flex gap-2.5">
                  <a
                    href="#licences"
                    style={{ backgroundColor: palette.darkAccent }}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition hover:opacity-90"
                  >
                    <FileBadge2 className="h-4 w-4" />
                    {t.viewLicences}
                  </a>
                  <button
                    type="button"
                    onClick={() => setQrModalOpen(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <QrCode className="h-4 w-4" />
                    {t.scanQr}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* AVAILABLE STOCKS */}
        <ScrollReveal>
        <section id="stock" className="scroll-mt-4 space-y-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-2xl font-black tracking-tight text-slate-900">
                {t.stockTitle}
              </h2>
              <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
                <span>
                  {t.showing}{" "}
                  <strong className="text-slate-900">
                    {startItem}–{endItem}
                  </strong>{" "}
                  {t.ofLabel}{" "}
                  <strong className="text-slate-900">{totalItems}</strong>{" "}
                  {t.medicines} • {t.updatedEvery7}
                </span>
                {loadingPage && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-500" />
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-72">
                <div className="flex w-full items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1.5">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onFocus={() => setSuggestTarget("stock")}
                    onBlur={() => setTimeout(() => setSuggestTarget(null), 150)}
                    onChange={(e) => {
                      handleQueryChange(e.target.value);
                      setSuggestTarget("stock");
                    }}
                    placeholder={t.searchPlaceholder}
                    className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label="Clear medicine search"
                      onClick={() => handleQueryChange("")}
                      className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {suggestTarget === "stock" && suggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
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

              <div className="inline-flex rounded-full border border-slate-200 bg-[#F8FAFC] p-1">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    viewMode === "grid"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  {t.gridCards}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    viewMode === "table"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Table2 className="h-3.5 w-3.5" />
                  {t.complianceTable}
                </button>
              </div>
              {totalItems > pageSize && (
                <button
                  type="button"
                  onClick={() =>
                    handlePageSizeToggle(
                      activePageSize === pageSize ? 200 : pageSize
                    )
                  }
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {activePageSize === pageSize
                    ? "Virtual Table (200)"
                    : `Paginate (${pageSize})`}
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleCategoryChange("ALL")}
              style={
                selectedCategory === "ALL"
                  ? { backgroundColor: palette.darkAccent, color: "#ffffff" }
                  : undefined
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === "ALL"
                  ? ""
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.all}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                style={
                  selectedCategory === cat
                    ? { backgroundColor: palette.darkAccent, color: "#ffffff" }
                    : undefined
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === cat
                    ? ""
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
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
            <div className="grid gap-2.5 md:grid-cols-2">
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
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/85 bg-[#F8FAFC] px-3.5 py-2.5 transition hover:bg-white hover:shadow-sm"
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
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
                  className="flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 transition hover:border-[#9AE655] hover:bg-white hover:shadow-md"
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
            /* COMPLIANCE TABLE VIEW (Supports Virtual Scrolling for large pages) */
            <div
              onScroll={publicTableVirtual.onScroll}
              className={`rounded-2xl border border-slate-200 bg-white ${
                publicTableVirtual.isVirtualized
                  ? "max-h-[520px] overflow-auto"
                  : "overflow-x-auto"
              }`}
            >
              <table className="w-full border-collapse text-left text-sm">
                <thead className="sticky top-0 z-10 bg-[#F8FAFC]">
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
                  {publicTableVirtual.topSpacer > 0 && (
                    <tr aria-hidden="true">
                      <td
                        colSpan={
                          (isHospital ? 8 : 6) + publicCustomFields.length
                        }
                        style={{
                          height: `${publicTableVirtual.topSpacer}px`,
                          padding: 0,
                        }}
                      />
                    </tr>
                  )}
                  {displayedMedicines
                    .slice(
                      publicTableVirtual.startIndex,
                      publicTableVirtual.endIndex
                    )
                    .map((med) => (
                    <tr
                      key={med._id}
                      onClick={() => setSelectedMedicine(med)}
                      className="cursor-pointer hover:bg-[#F7FEE7]/70"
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
                  {publicTableVirtual.bottomSpacer > 0 && (
                    <tr aria-hidden="true">
                      <td
                        colSpan={
                          (isHospital ? 8 : 6) + publicCustomFields.length
                        }
                        style={{
                          height: `${publicTableVirtual.bottomSpacer}px`,
                          padding: 0,
                        }}
                      />
                    </tr>
                  )}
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

              <div className="flex items-center gap-1.5">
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
            <div className="rounded-2xl bg-[#EEF5FF] p-4">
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
                  className={`rounded-2xl p-4 ${tone.bg}`}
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
            <div className="rounded-2xl bg-[#EFEFFE] p-4">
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
            <div className="rounded-2xl bg-[#EAF8EE] p-4">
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
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 transition hover:border-[#9AE655] hover:bg-white"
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
      </main>

      {/* FOOTER */}
      <footer className="mt-10 border-t border-slate-200/80 bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <div className="text-xs text-slate-500">
            <p className="font-bold text-slate-700">{t.footerTitle}</p>
            <p className="mt-1">
              {t.footerSub}{" "}
              <a
                href="https://fsdaup.gov.in"
                target="_blank"
                rel="noreferrer"
                style={{ color: palette.badgeText }}
                className="font-bold underline"
              >
                fsdaup.gov.in
              </a>
              {" • "}
              <button
                type="button"
                onClick={() => {
                  setPdfLoading(true);
                  setActiveDoc({
                    title: "UP FSDA Circular / Pharmacy Order (PDF)",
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
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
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
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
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
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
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
            className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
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

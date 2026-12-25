"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  Loader2,
  LogOut,
  Plus,
  QrCode,
  Save,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import type {
  ComplianceDocCategory,
  ComplianceDocItem,
  CustomMedicineFieldItem,
  LicenceItem,
  MedicineDTO,
  PharmacistItem,
  PharmacyDTO,
  StockLogDTO,
} from "@/types/pharmacy";
import { UP_DISTRICTS } from "@/lib/up-districts";
import { computeFreshness, formatIstDateTime } from "@/lib/date-format";
import { toViewableDocumentUrl } from "@/lib/media-url";
import { CloudinaryUploadButton } from "@/components/CloudinaryUploadButton";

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

const PushReminderWidget = dynamic(
  () =>
    import("@/components/PushReminderWidget").then(
      (mod) => mod.PushReminderWidget
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-28 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-500">
        Loading Push Notification Controls...
      </div>
    ),
  }
);

interface PharmacyDashboardProps {
  initialPharmacy: PharmacyDTO;
  initialMedicines: MedicineDTO[];
  initialLogs: StockLogDTO[];
  officialUrl: string;
  previewUrl: string;
  publicHref: string;
  isSuperAdmin: boolean;
}

type TabKey = "stock" | "profile" | "qr" | "reminders";

interface ParsedRow {
  brandName: string;
  genericSalt: string;
  manufacturer: string;
  packSize: string;
  category: string;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  quantity: number;
  ptr: number | null;
  ptc: number | null;
  mrp: number | null;
  customFields: Record<string, string>;
}

function toFieldKey(label: string): string {
  return label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function getColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const match = keys.find(
      (k) => k.toLowerCase().replace(/[^a-z0-9]/g, "") === candidate
    );
    if (match && row[match] !== undefined && row[match] !== "") {
      return row[match];
    }
  }
  return undefined;
}

function parseExcelNumber(raw: unknown): number | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const n = Number(String(raw).replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

function parseStockStatus(raw: unknown): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" {
  const val = String(raw || "IN_STOCK").toUpperCase().trim();
  if (val.includes("OUT") || val === "0" || val === "UNAVAILABLE") {
    return "OUT_OF_STOCK";
  }
  if (val.includes("LOW") || val.includes("LIMITED")) {
    return "LOW_STOCK";
  }
  return "IN_STOCK";
}

function getComplianceBadge(iso: string | null, referenceNowMs: number) {
  const { state, days } = computeFreshness(iso, referenceNowMs);
  if (!iso || days === null) {
    return {
      label: "Never Updated — Upload Stock Immediately",
      tone: "bg-rose-50 border-rose-200 text-rose-800",
      isOverdue: true,
    };
  }
  if (state === "overdue") {
    return {
      label: `Overdue (${days} days since update) — 7-Day Notice Risk`,
      tone: "bg-rose-50 border-rose-200 text-rose-800",
      isOverdue: true,
    };
  }
  if (state === "dueSoon") {
    return {
      label: `Due Soon (${7 - days} day(s) remaining)`,
      tone: "bg-amber-50 border-amber-200 text-amber-800",
      isOverdue: false,
    };
  }
  return {
    label: `Compliant — Updated ${days} day(s) ago (${7 - days} days left)`,
    tone: "bg-emerald-50 border-emerald-200 text-emerald-800",
    isOverdue: false,
  };
}

export function PharmacyDashboard({
  initialPharmacy,
  initialMedicines,
  initialLogs,
  officialUrl,
  previewUrl,
  publicHref,
  isSuperAdmin,
}: PharmacyDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("stock");
  const [pharmacy, setPharmacy] = useState<PharmacyDTO>(initialPharmacy);
  const [medicines, setMedicines] = useState<MedicineDTO[]>(initialMedicines);
  const [logs] = useState<StockLogDTO[]>(initialLogs);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");

  // Excel/CSV Upload State
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [importMode, setImportMode] = useState<"replace" | "append">("replace");
  const [importing, setImporting] = useState(false);

  // Quick Add Single Medicine
  const [newMed, setNewMed] = useState({
    brandName: "",
    genericSalt: "",
    manufacturer: "",
    packSize: "",
    category: "General",
    stockStatus: "IN_STOCK" as "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK",
    quantity: "",
    ptr: "",
    ptc: "",
    mrp: "",
    customFields: {} as Record<string, string>,
  });

  // Custom Medicine Field Builder
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<"text" | "number" | "date">(
    "text"
  );
  const [newFieldRequired, setNewFieldRequired] = useState(false);
  const [newFieldPublic, setNewFieldPublic] = useState(true);
  const [savingFields, setSavingFields] = useState(false);

  const isHospital = pharmacy.storeType === "hospital";
  const badge = getComplianceBadge(
    pharmacy.lastStockUpdatedAt,
    pharmacy.lastStockUpdatedAt
      ? new Date(pharmacy.lastStockUpdatedAt).getTime()
      : 0
  );

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const refreshMedicines = async () => {
    const res = await fetch(`/api/pharmacies/${pharmacy._id}/medicines`);
    if (res.ok) {
      const data = await res.json();
      setMedicines(data.medicines || []);
    }
  };

  const handleSpreadsheetSelect = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const buffer = await file.arrayBuffer();
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
      defval: "",
    });

    const normalized: ParsedRow[] = rawRows
      .map((row) => {
        const brandName = String(
          getColumnValue(row, [
            "brandname",
            "medicine",
            "medicinename",
            "itemname",
            "productname",
            "name",
          ]) || ""
        ).trim();

        const customValues: Record<string, string> = {};
        for (const field of pharmacy.medicineFields || []) {
          const normKey = field.key.toLowerCase().replace(/[^a-z0-9]/g, "");
          const normLabel = field.label.toLowerCase().replace(/[^a-z0-9]/g, "");
          const val = getColumnValue(row, [normKey, normLabel]);
          if (val !== undefined && val !== "") {
            customValues[field.key] = String(val).trim();
          }
        }

        return {
          brandName,
          genericSalt: String(
            getColumnValue(row, [
              "genericsalt",
              "salt",
              "molecule",
              "composition",
              "generic",
            ]) || ""
          ).trim(),
          manufacturer: String(
            getColumnValue(row, [
              "manufacturer",
              "company",
              "mfg",
              "maker",
            ]) || ""
          ).trim(),
          packSize: String(
            getColumnValue(row, ["packsize", "pack", "packing", "unit"]) || ""
          ).trim(),
          category: String(
            getColumnValue(row, ["category", "type", "group"]) || "General"
          ).trim(),
          stockStatus: parseStockStatus(
            getColumnValue(row, ["stockstatus", "status", "availability"])
          ),
          quantity:
            parseExcelNumber(
              getColumnValue(row, ["quantity", "qty", "stock"])
            ) ?? 0,
          ptr: parseExcelNumber(getColumnValue(row, ["ptr", "pricetoretailer"])),
          ptc: parseExcelNumber(getColumnValue(row, ["ptc", "pricetoconsumer"])),
          mrp: parseExcelNumber(getColumnValue(row, ["mrp", "maxretailprice"])),
          customFields: customValues,
        };
      })
      .filter((r) => r.brandName.length > 0);

    setParsedRows(normalized);
    setToast(
      normalized.length > 0
        ? `Parsed ${normalized.length} medicines from ${file.name}. Click "Publish Weekly Stock" to update your public site.`
        : "No valid medicine rows found. Check that your file has a BrandName or Medicine column."
    );
    e.target.value = "";
  };

  const handleBulkPublish = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setToast("");
    try {
      const res = await fetch(`/api/pharmacies/${pharmacy._id}/medicines`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: parsedRows, mode: importMode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Failed to publish stock.");
        return;
      }
      setPharmacy((prev) => ({
        ...prev,
        lastStockUpdatedAt: data.lastStockUpdatedAt,
      }));
      setParsedRows([]);
      await refreshMedicines();
      setToast(
        `Published ${data.insertedCount} medicines! Weekly compliance timer reset.`
      );
    } finally {
      setImporting(false);
    }
  };

  const handleAddSingleMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMed.brandName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/pharmacies/${pharmacy._id}/medicines`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newMed),
      });
      const data = await res.json();
      if (res.ok) {
        setMedicines((prev) => [data.medicine, ...prev]);
        setPharmacy((prev) => ({
          ...prev,
          lastStockUpdatedAt: data.lastStockUpdatedAt,
        }));
        setNewMed({
          brandName: "",
          genericSalt: "",
          manufacturer: "",
          packSize: "",
          category: "General",
          stockStatus: "IN_STOCK",
          quantity: "",
          ptr: "",
          ptc: "",
          mrp: "",
          customFields: {},
        });
        setToast("Medicine added & weekly timestamp updated.");
      }
    } finally {
      setSaving(false);
    }
  };

  const persistMedicineFields = async (nextFields: CustomMedicineFieldItem[]) => {
    setSavingFields(true);
    setToast("");
    try {
      const res = await fetch(`/api/pharmacies/${pharmacy._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medicineFields: nextFields }),
      });
      if (!res.ok) {
        setToast("Failed to save custom fields.");
        return;
      }
      const data = await res.json();
      setPharmacy((prev) => ({
        ...prev,
        medicineFields: data.pharmacy?.medicineFields || nextFields,
      }));
      setToast(
        "Custom medicine fields saved! Your Excel (.xlsx) template and input form are updated."
      );
    } finally {
      setSavingFields(false);
    }
  };

  const handleAddCustomField = async (preset?: {
    label: string;
    type: "text" | "number" | "date";
  }) => {
    const label = (preset ? preset.label : newFieldLabel).trim();
    if (!label) return;
    const key = toFieldKey(label);
    if (!key) return;
    const existing = pharmacy.medicineFields || [];
    if (existing.some((f) => f.key === key)) {
      setToast(`Field "${label}" is already added.`);
      return;
    }
    const nextFields: CustomMedicineFieldItem[] = [
      ...existing,
      {
        key,
        label,
        type: preset ? preset.type : newFieldType,
        required: preset ? false : newFieldRequired,
        showOnPublic: preset ? true : newFieldPublic,
      },
    ];
    if (!preset) {
      setNewFieldLabel("");
      setNewFieldType("text");
      setNewFieldRequired(false);
      setNewFieldPublic(true);
    }
    await persistMedicineFields(nextFields);
  };

  const handleRemoveCustomField = async (key: string) => {
    const nextFields = (pharmacy.medicineFields || []).filter(
      (f) => f.key !== key
    );
    await persistMedicineFields(nextFields);
  };

  const handleStatusChange = async (
    medId: string,
    stockStatus: MedicineDTO["stockStatus"]
  ) => {
    const res = await fetch(
      `/api/pharmacies/${pharmacy._id}/medicines/${medId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stockStatus }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      setMedicines((prev) =>
        prev.map((m) => (m._id === medId ? { ...m, stockStatus } : m))
      );
      setPharmacy((prev) => ({
        ...prev,
        lastStockUpdatedAt: data.lastStockUpdatedAt,
      }));
    }
  };

  const handleQuantitySave = async (medId: string, quantity: number) => {
    const cleanQty = Math.max(0, Math.floor(Number(quantity) || 0));
    const res = await fetch(
      `/api/pharmacies/${pharmacy._id}/medicines/${medId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity: cleanQty }),
      }
    );
    if (res.ok) {
      const data = await res.json();
      setMedicines((prev) =>
        prev.map((m) => (m._id === medId ? { ...m, quantity: cleanQty } : m))
      );
      setPharmacy((prev) => ({
        ...prev,
        lastStockUpdatedAt: data.lastStockUpdatedAt,
      }));
      setToast("Stock count updated.");
    }
  };

  const handleDeleteMedicine = async (medId: string) => {
    const res = await fetch(
      `/api/pharmacies/${pharmacy._id}/medicines/${medId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setMedicines((prev) => prev.filter((m) => m._id !== medId));
    }
  };

  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    setToast("");
    try {
      const res = await fetch(`/api/pharmacies/${pharmacy._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: pharmacy.name,
          tagline: pharmacy.tagline,
          themeColor: pharmacy.themeColor,
          logoUrl: pharmacy.logoUrl,
          proprietorName: pharmacy.proprietorName,
          address: pharmacy.address,
          district: pharmacy.district,
          pincode: pharmacy.pincode,
          phone: pharmacy.phone,
          email: pharmacy.email,
          googleMapsUrl: pharmacy.googleMapsUrl,
          licences: pharmacy.licences,
          pharmacists: pharmacy.pharmacists,
          documents: pharmacy.documents || [],
          reminderEmail: pharmacy.reminderEmail,
          reminderWhatsappNumber: pharmacy.reminderWhatsappNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Failed to save profile.");
        return;
      }
      setToast("Pharmacy profile, licences & pharmacist details saved!");
    } finally {
      setSaving(false);
    }
  };

  const addLicence = () => {
    const item: LicenceItem = {
      formType: "Form 20",
      licenceNumber: "",
      validFrom: "",
      validUpto: "",
      documentUrl: "",
    };
    setPharmacy((prev) => ({
      ...prev,
      licences: [...prev.licences, item],
    }));
  };

  const addPharmacist = () => {
    const item: PharmacistItem = {
      fullName: "",
      qualification: "D.Pharm",
      uppcRegNumber: "",
      dutyTimings: "09:00 AM - 09:00 PM",
      isOnDuty: true,
      photoUrl: "",
      certificateUrl: "",
    };
    setPharmacy((prev) => ({
      ...prev,
      pharmacists: [...prev.pharmacists, item],
    }));
  };

  const addDocument = () => {
    const item: ComplianceDocItem = {
      title: "",
      category: "Drug Licence",
      fileUrl: "",
      fileType: "image",
    };
    setPharmacy((prev) => ({
      ...prev,
      documents: [...(prev.documents || []), item],
    }));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="print:hidden border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-bold text-teal-800 ring-1 ring-teal-200">
                {isHospital ? "Hospital Pharmacy Mode" : "Retail Medical Store"}
              </span>
              <span className="text-xs text-slate-500">
                {pharmacy.district}, UP
              </span>
            </div>
            <h1 className="mt-1 text-xl font-extrabold text-slate-900">
              {pharmacy.name} — Dashboard
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Shield className="h-3.5 w-3.5" />
                Super-Admin
              </Link>
            )}
            <Link
              href={publicHref}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
            >
              View Public Website <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Compliance Status Banner */}
        <div
          className={`print:hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${badge.tone}`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {badge.isOverdue ? (
              <AlertTriangle className="h-5 w-5 shrink-0" />
            ) : (
              <CheckCircle2 className="h-5 w-5 shrink-0" />
            )}
            <span>{badge.label}</span>
          </div>
          <span className="text-xs font-medium">
            Public URL:{" "}
            <strong className="font-mono">{officialUrl}</strong>
          </span>
        </div>

        {toast && (
          <div className="print:hidden rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
            {toast}
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="print:hidden flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab("stock")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === "stock"
                ? "bg-teal-700 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Weekly Stock ({medicines.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("profile")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === "profile"
                ? "bg-teal-700 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <Building2 className="h-4 w-4" />
            Licences & Pharmacist
          </button>
          <button
            type="button"
            onClick={() => setTab("qr")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === "qr"
                ? "bg-teal-700 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <QrCode className="h-4 w-4" />
            Counter QR Standee
          </button>
          <button
            type="button"
            onClick={() => setTab("reminders")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${
              tab === "reminders"
                ? "bg-teal-700 text-white"
                : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            <Bell className="h-4 w-4" />
            Phone, Mail & WhatsApp Reminders
          </button>
        </div>

        {/* TAB 1: WEEKLY STOCK */}
        {tab === "stock" && (
          <div className="space-y-6">
            {/* Stock Count Summary Cards */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total Medicines
                </p>
                <p className="mt-1 text-2xl font-black text-slate-900">
                  {medicines.length}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Total Stock Count (Units)
                </p>
                <p className="mt-1 text-2xl font-black text-teal-700">
                  {medicines.reduce((sum, m) => sum + (m.quantity || 0), 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  In Stock Items
                </p>
                <p className="mt-1 text-2xl font-black text-emerald-900">
                  {medicines.filter((m) => m.stockStatus === "IN_STOCK").length}
                </p>
              </div>
              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                  Low / Out of Stock
                </p>
                <p className="mt-1 text-2xl font-black text-amber-900">
                  {medicines.filter((m) => m.stockStatus !== "IN_STOCK").length}
                </p>
              </div>
            </div>

            {/* Bulk Excel/CSV Importer */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    1-Click Weekly Stock Excel / CSV Upload
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    {isHospital
                      ? "Hospital Mode active: include Manufacturer, BrandName, GenericSalt, PTR, PTC, and MRP columns."
                      : "Retail Mode active: export from Marg ERP / Vyapar / Excel and upload here."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/pharmacies/${pharmacy._id}/template`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4" />
                    Download {isHospital ? "Hospital" : "Retail"} Template (.xlsx)
                  </a>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800">
                    <Upload className="h-4 w-4" />
                    Upload CSV / Excel
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleSpreadsheetSelect}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {parsedRows.length > 0 && (
                <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="text-sm font-semibold text-teal-900">
                      Ready to publish {parsedRows.length} medicines
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={importMode}
                        onChange={(e) =>
                          setImportMode(
                            e.target.value === "append" ? "append" : "replace"
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
                      >
                        <option value="replace">
                          Replace Entire Stock List (Recommended)
                        </option>
                        <option value="append">Append to Existing Stock</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleBulkPublish}
                        disabled={importing}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
                      >
                        {importing ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Publish Weekly Stock
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Custom Medicine Input Fields & Excel Template Columns */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <SlidersHorizontal className="h-4 w-4 text-teal-700" />
                    Custom Medicine Inputs &amp; Excel Template Columns (Saved
                    Per Store)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Add any extra fields your {isHospital ? "hospital" : "retail"}{" "}
                    store needs (e.g., Batch No, Expiry Date, Rack No, HSN,
                    Schedule). Saved automatically until changed and included in
                    your downloadable Excel template.
                  </p>
                </div>
                {savingFields && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                  </span>
                )}
              </div>

              {/* Quick Presets */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[
                  { label: "Batch No", type: "text" as const },
                  { label: "Expiry Date", type: "date" as const },
                  { label: "Rack No", type: "text" as const },
                  { label: "Schedule", type: "text" as const },
                  { label: "GST %", type: "number" as const },
                  { label: "HSN Code", type: "number" as const },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={savingFields}
                    onClick={() => handleAddCustomField(preset)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>

              {/* Custom Field Creator */}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  placeholder="Custom Field Name (e.g. Storage Temp)"
                  value={newFieldLabel}
                  onChange={(e) => setNewFieldLabel(e.target.value)}
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
                <select
                  value={newFieldType}
                  onChange={(e) =>
                    setNewFieldType(
                      e.target.value as "text" | "number" | "date"
                    )
                  }
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="date">Date</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={newFieldRequired}
                    onChange={(e) => setNewFieldRequired(e.target.checked)}
                  />
                  Required
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={newFieldPublic}
                    onChange={(e) => setNewFieldPublic(e.target.checked)}
                  />
                  Show to Visitors
                </label>
                <button
                  type="button"
                  disabled={savingFields || !newFieldLabel.trim()}
                  onClick={() => handleAddCustomField()}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Field
                </button>
              </div>

              {/* Active Saved Custom Fields */}
              {(pharmacy.medicineFields || []).length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {(pharmacy.medicineFields || []).map((field) => (
                    <span
                      key={field.key}
                      className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-900"
                    >
                      <span>
                        {field.label}{" "}
                        <span className="font-normal text-teal-700">
                          ({field.type}
                          {field.required ? ", req" : ""}
                          {field.showOnPublic ? "" : ", private"})
                        </span>
                      </span>
                      <button
                        type="button"
                        disabled={savingFields}
                        onClick={() => handleRemoveCustomField(field.key)}
                        aria-label={`Remove ${field.label}`}
                        className="rounded-full text-teal-700 hover:text-rose-700"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Add Single Medicine */}
            <form
              onSubmit={handleAddSingleMedicine}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="text-sm font-bold text-slate-900">
                Quick Add Single Medicine
              </h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  required
                  placeholder="Brand Name *"
                  value={newMed.brandName}
                  onChange={(e) =>
                    setNewMed({ ...newMed, brandName: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Generic Salt / Molecule"
                  value={newMed.genericSalt}
                  onChange={(e) =>
                    setNewMed({ ...newMed, genericSalt: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Manufacturer"
                  value={newMed.manufacturer}
                  onChange={(e) =>
                    setNewMed({ ...newMed, manufacturer: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Pack Size (e.g. Strip of 15 tablets)"
                  value={newMed.packSize}
                  onChange={(e) =>
                    setNewMed({ ...newMed, packSize: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Category (e.g. Fever & Pain)"
                  value={newMed.category}
                  onChange={(e) =>
                    setNewMed({ ...newMed, category: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Stock Count (Qty)"
                  value={newMed.quantity}
                  onChange={(e) =>
                    setNewMed({ ...newMed, quantity: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="MRP (₹)"
                  value={newMed.mrp}
                  onChange={(e) =>
                    setNewMed({ ...newMed, mrp: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {isHospital && (
                  <>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="PTR (₹)"
                      value={newMed.ptr}
                      onChange={(e) =>
                        setNewMed({ ...newMed, ptr: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="PTC (₹)"
                      value={newMed.ptc}
                      onChange={(e) =>
                        setNewMed({ ...newMed, ptc: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </>
                )}
                {(pharmacy.medicineFields || []).map((field) => (
                  <input
                    key={field.key}
                    type={field.type}
                    required={field.required}
                    placeholder={`${field.label}${field.required ? " *" : ""}`}
                    value={newMed.customFields[field.key] || ""}
                    onChange={(e) =>
                      setNewMed({
                        ...newMed,
                        customFields: {
                          ...newMed.customFields,
                          [field.key]: e.target.value,
                        },
                      })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                ))}
                <div className="flex gap-2">
                  <select
                    value={newMed.stockStatus}
                    onChange={(e) =>
                      setNewMed({
                        ...newMed,
                        stockStatus: e.target.value as MedicineDTO["stockStatus"],
                      })
                    }
                    className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="IN_STOCK">In Stock</option>
                    <option value="LOW_STOCK">Low Stock</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                  </select>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </div>
              </div>
            </form>

            {/* Current Inventory Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Brand</th>
                    <th className="py-2.5 pr-3">Category</th>
                    <th className="py-2.5 pr-3">Salt</th>
                    <th className="py-2.5 pr-3">Manufacturer</th>
                    {isHospital && (
                      <>
                        <th className="py-2.5 pr-3 text-right">PTR</th>
                        <th className="py-2.5 pr-3 text-right">PTC</th>
                      </>
                    )}
                    <th className="py-2.5 pr-3 text-right">MRP</th>
                    <th className="py-2.5 pr-3 text-right">Stock Count</th>
                    {(pharmacy.medicineFields || []).map((f) => (
                      <th key={f.key} className="py-2.5 pr-3">
                        {f.label}
                      </th>
                    ))}
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medicines.map((m) => (
                    <tr key={m._id}>
                      <td className="py-2.5 pr-3 font-semibold text-slate-900">
                        {m.brandName}
                      </td>
                      <td className="py-2.5 pr-3 text-xs text-slate-500">
                        {m.category || "General"}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {m.genericSalt || "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">
                        {m.manufacturer || "—"}
                      </td>
                      {isHospital && (
                        <>
                          <td className="py-2.5 pr-3 text-right font-mono">
                            {m.ptr !== null ? `₹${m.ptr}` : "—"}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono">
                            {m.ptc !== null ? `₹${m.ptc}` : "—"}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold">
                        {m.mrp !== null ? `₹${m.mrp}` : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <input
                          type="number"
                          min="0"
                          aria-label={`Stock count for ${m.brandName}`}
                          value={m.quantity ?? 0}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setMedicines((prev) =>
                              prev.map((item) =>
                                item._id === m._id
                                  ? { ...item, quantity: val }
                                  : item
                              )
                            );
                          }}
                          onBlur={(e) =>
                            handleQuantitySave(
                              m._id,
                              Number(e.target.value) || 0
                            )
                          }
                          className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-right font-mono text-xs font-semibold"
                        />
                      </td>
                      {(pharmacy.medicineFields || []).map((f) => (
                        <td key={f.key} className="py-2.5 pr-3 text-xs text-slate-600">
                          {m.customFields?.[f.key] || "—"}
                        </td>
                      ))}
                      <td className="py-2.5 pr-3">
                        <select
                          value={m.stockStatus}
                          onChange={(e) =>
                            handleStatusChange(
                              m._id,
                              e.target.value as MedicineDTO["stockStatus"]
                            )
                          }
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold"
                        >
                          <option value="IN_STOCK">In Stock</option>
                          <option value="LOW_STOCK">Low Stock</option>
                          <option value="OUT_OF_STOCK">Out of Stock</option>
                        </select>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteMedicine(m._id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {medicines.length === 0 && (
                    <tr>
                      <td
                        colSpan={
                          (isHospital ? 9 : 7) +
                          (pharmacy.medicineFields || []).length
                        }
                        className="py-8 text-center text-slate-500"
                      >
                        No medicines listed yet. Upload your weekly CSV/Excel
                        above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: PROFILE, LICENCES & PHARMACISTS */}
        {tab === "profile" && (
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">
                Licensed Store & Branding Details
              </h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Pharmacy / Firm Name
                  </label>
                  <input
                    required
                    value={pharmacy.name}
                    onChange={(e) =>
                      setPharmacy({ ...pharmacy, name: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Proprietor Name
                  </label>
                  <input
                    required
                    value={pharmacy.proprietorName}
                    onChange={(e) =>
                      setPharmacy({
                        ...pharmacy,
                        proprietorName: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    District (UP)
                  </label>
                  <select
                    value={pharmacy.district}
                    onChange={(e) =>
                      setPharmacy({ ...pharmacy, district: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    {UP_DISTRICTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Pincode
                  </label>
                  <input
                    value={pharmacy.pincode}
                    onChange={(e) =>
                      setPharmacy({ ...pharmacy, pincode: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">
                    Licensed Store Address
                  </label>
                  <input
                    required
                    value={pharmacy.address}
                    onChange={(e) =>
                      setPharmacy({ ...pharmacy, address: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Phone Number
                  </label>
                  <input
                    value={pharmacy.phone}
                    onChange={(e) =>
                      setPharmacy({ ...pharmacy, phone: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Theme Accent Color
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={pharmacy.themeColor || "#0f766e"}
                      onChange={(e) =>
                        setPharmacy({ ...pharmacy, themeColor: e.target.value })
                      }
                      className="h-9 w-12 cursor-pointer rounded border border-slate-300"
                    />
                    <span className="font-mono text-xs text-slate-600">
                      {pharmacy.themeColor}
                    </span>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-600">
                    Store Logo (Cloudinary Upload or URL)
                  </label>
                  <div className="mt-1 flex flex-wrap items-center gap-3">
                    <input
                      value={pharmacy.logoUrl}
                      onChange={(e) =>
                        setPharmacy({ ...pharmacy, logoUrl: e.target.value })
                      }
                      placeholder="https://res.cloudinary.com/..."
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                    <CloudinaryUploadButton
                      label="Upload Logo"
                      onUploaded={(url) =>
                        setPharmacy({ ...pharmacy, logoUrl: url })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Drug Licences */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-slate-900">
                  Drug Licences (Form 20 / 21 / 20B / 21B)
                </h2>
                <button
                  type="button"
                  onClick={addLicence}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Licence
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {pharmacy.licences.map((lic, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                  >
                    <div className="grid gap-3 sm:grid-cols-5">
                      <select
                        value={lic.formType}
                        onChange={(e) => {
                          const next = [...pharmacy.licences];
                          next[idx] = {
                            ...next[idx],
                            formType: e.target.value as LicenceItem["formType"],
                          };
                          setPharmacy({ ...pharmacy, licences: next });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm"
                      >
                        <option value="Form 20">Form 20</option>
                        <option value="Form 21">Form 21</option>
                        <option value="Form 20B">Form 20B</option>
                        <option value="Form 21B">Form 21B</option>
                        <option value="Form 20C">Form 20C</option>
                        <option value="Form 21C">Form 21C</option>
                      </select>
                      <input
                        placeholder="Licence Number"
                        value={lic.licenceNumber}
                        onChange={(e) => {
                          const next = [...pharmacy.licences];
                          next[idx] = {
                            ...next[idx],
                            licenceNumber: e.target.value,
                          };
                          setPharmacy({ ...pharmacy, licences: next });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
                      />
                      <input
                        placeholder="Valid Upto (e.g. 31-Dec-2029)"
                        value={lic.validUpto}
                        onChange={(e) => {
                          const next = [...pharmacy.licences];
                          next[idx] = { ...next[idx], validUpto: e.target.value };
                          setPharmacy({ ...pharmacy, licences: next });
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setPharmacy({
                            ...pharmacy,
                            licences: pharmacy.licences.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        placeholder="Licence Scan URL (Image/PDF) or upload via Cloudinary"
                        value={lic.documentUrl || ""}
                        onChange={(e) => {
                          const next = [...pharmacy.licences];
                          next[idx] = {
                            ...next[idx],
                            documentUrl: e.target.value,
                          };
                          setPharmacy({ ...pharmacy, licences: next });
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <CloudinaryUploadButton
                        label="Upload Licence Scan"
                        allowPdf
                        onUploaded={(url) => {
                          const next = [...pharmacy.licences];
                          next[idx] = { ...next[idx], documentUrl: url };
                          setPharmacy({ ...pharmacy, licences: next });
                        }}
                      />
                      {lic.documentUrl && (
                        <a
                          href={toViewableDocumentUrl(lic.documentUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                        >
                          View <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* UPPC Pharmacists */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                  <UserCheck className="h-5 w-5 text-teal-700" />
                  UPPC Registered Pharmacists
                </h2>
                <button
                  type="button"
                  onClick={addPharmacist}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Pharmacist
                </button>
              </div>
              <div className="mt-4 space-y-4">
                {pharmacy.pharmacists.map((ph, idx) => (
                  <div
                    key={idx}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
                  >
                    <input
                      placeholder="Full Name"
                      value={ph.fullName}
                      onChange={(e) => {
                        const next = [...pharmacy.pharmacists];
                        next[idx] = { ...next[idx], fullName: e.target.value };
                        setPharmacy({ ...pharmacy, pharmacists: next });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Qualification (e.g. D.Pharm)"
                      value={ph.qualification}
                      onChange={(e) => {
                        const next = [...pharmacy.pharmacists];
                        next[idx] = {
                          ...next[idx],
                          qualification: e.target.value,
                        };
                        setPharmacy({ ...pharmacy, pharmacists: next });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="UPPC Reg Number"
                      value={ph.uppcRegNumber}
                      onChange={(e) => {
                        const next = [...pharmacy.pharmacists];
                        next[idx] = {
                          ...next[idx],
                          uppcRegNumber: e.target.value,
                        };
                        setPharmacy({ ...pharmacy, pharmacists: next });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <input
                      placeholder="Duty Timings"
                      value={ph.dutyTimings}
                      onChange={(e) => {
                        const next = [...pharmacy.pharmacists];
                        next[idx] = {
                          ...next[idx],
                          dutyTimings: e.target.value,
                        };
                        setPharmacy({ ...pharmacy, pharmacists: next });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                    <div className="flex items-center gap-2 sm:col-span-2">
                      <input
                        placeholder="Photo URL (or upload via Cloudinary)"
                        value={ph.photoUrl}
                        onChange={(e) => {
                          const next = [...pharmacy.pharmacists];
                          next[idx] = { ...next[idx], photoUrl: e.target.value };
                          setPharmacy({ ...pharmacy, pharmacists: next });
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <CloudinaryUploadButton
                        label="Upload Photo"
                        onUploaded={(url) => {
                          const next = [...pharmacy.pharmacists];
                          next[idx] = { ...next[idx], photoUrl: url };
                          setPharmacy({ ...pharmacy, pharmacists: next });
                        }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:col-span-3">
                      <input
                        placeholder="UPPC Registration Certificate URL (Image/PDF)"
                        value={ph.certificateUrl || ""}
                        onChange={(e) => {
                          const next = [...pharmacy.pharmacists];
                          next[idx] = {
                            ...next[idx],
                            certificateUrl: e.target.value,
                          };
                          setPharmacy({ ...pharmacy, pharmacists: next });
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <CloudinaryUploadButton
                        label="Upload UPPC Certificate"
                        allowPdf
                        onUploaded={(url) => {
                          const next = [...pharmacy.pharmacists];
                          next[idx] = { ...next[idx], certificateUrl: url };
                          setPharmacy({ ...pharmacy, pharmacists: next });
                        }}
                      />
                      {ph.certificateUrl && (
                        <a
                          href={toViewableDocumentUrl(ph.certificateUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                        >
                          View <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <div className="flex items-center justify-between sm:col-span-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                        <input
                          type="checkbox"
                          checked={ph.isOnDuty}
                          onChange={(e) => {
                            const next = [...pharmacy.pharmacists];
                            next[idx] = {
                              ...next[idx],
                              isOnDuty: e.target.checked,
                            };
                            setPharmacy({ ...pharmacy, pharmacists: next });
                          }}
                        />
                        Currently On Duty
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setPharmacy({
                            ...pharmacy,
                            pharmacists: pharmacy.pharmacists.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Remove Pharmacist
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Additional Public Compliance Documents */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                    <FileText className="h-5 w-5 text-teal-700" />
                    Public Compliance Documents (Viewable by Visitors)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Upload any official PDF or image (Drug Licences, Pharmacist
                    Certificates, Premises Photos, Hospital Authorizations) to
                    display on your public website.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addDocument}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Document
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {(pharmacy.documents || []).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No extra documents uploaded yet. Click &ldquo;Add
                    Document&rdquo; above.
                  </p>
                ) : (
                  (pharmacy.documents || []).map((doc, idx) => (
                    <div
                      key={idx}
                      className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="grid gap-3 sm:grid-cols-4">
                        <input
                          placeholder="Document Title (e.g. Form 20 Renewal 2026)"
                          value={doc.title}
                          onChange={(e) => {
                            const next = [...(pharmacy.documents || [])];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setPharmacy({ ...pharmacy, documents: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2"
                        />
                        <select
                          value={doc.category}
                          onChange={(e) => {
                            const next = [...(pharmacy.documents || [])];
                            next[idx] = {
                              ...next[idx],
                              category: e.target.value as ComplianceDocCategory,
                            };
                            setPharmacy({ ...pharmacy, documents: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="Drug Licence">Drug Licence</option>
                          <option value="Pharmacist Certificate">
                            Pharmacist Certificate
                          </option>
                          <option value="Premises / Shop Photo">
                            Premises / Shop Photo
                          </option>
                          <option value="Hospital Authorization">
                            Hospital Authorization
                          </option>
                          <option value="Other Compliance">
                            Other Compliance
                          </option>
                        </select>
                        <select
                          value={doc.fileType}
                          onChange={(e) => {
                            const next = [...(pharmacy.documents || [])];
                            next[idx] = {
                              ...next[idx],
                              fileType:
                                e.target.value === "pdf" ? "pdf" : "image",
                            };
                            setPharmacy({ ...pharmacy, documents: next });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="image">Image (JPG/PNG)</option>
                          <option value="pdf">PDF Document</option>
                        </select>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          placeholder="File URL (or upload Image/PDF via Cloudinary)"
                          value={doc.fileUrl}
                          onChange={(e) => {
                            const next = [...(pharmacy.documents || [])];
                            next[idx] = {
                              ...next[idx],
                              fileUrl: e.target.value,
                            };
                            setPharmacy({ ...pharmacy, documents: next });
                          }}
                          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <CloudinaryUploadButton
                          label="Upload Image / PDF"
                          allowPdf
                          onUploaded={(url, fileType) => {
                            const next = [...(pharmacy.documents || [])];
                            next[idx] = {
                              ...next[idx],
                              fileUrl: url,
                              fileType,
                              title:
                                next[idx].title ||
                                `${next[idx].category} (${fileType.toUpperCase()})`,
                            };
                            setPharmacy({ ...pharmacy, documents: next });
                          }}
                        />
                        {doc.fileUrl && (
                          <a
                            href={toViewableDocumentUrl(doc.fileUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                          >
                            Preview <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setPharmacy({
                              ...pharmacy,
                              documents: (pharmacy.documents || []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-bold text-white hover:bg-teal-800"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save All Profile & Licence Changes
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: QR STANDEE */}
        {tab === "qr" && (
          <QrStandeeGenerator
            pharmacy={pharmacy}
            officialUrl={officialUrl}
            previewUrl={previewUrl}
          />
        )}

        {/* TAB 4: REMINDERS & LOGS */}
        {tab === "reminders" && (
          <div className="space-y-6">
            <PushReminderWidget pharmacyId={pharmacy._id} />

            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <h3 className="text-base font-bold text-slate-900">
                Email & WhatsApp Weekly Reminder Targets
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                Automated reminders fire on Day 5 and Day 7 if weekly stock is
                not refreshed.
              </p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    Reminder Email
                  </label>
                  <input
                    type="email"
                    value={pharmacy.reminderEmail}
                    onChange={(e) =>
                      setPharmacy({
                        ...pharmacy,
                        reminderEmail: e.target.value,
                      })
                    }
                    placeholder="owner@pharmacy.in"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">
                    WhatsApp Number (with 91 country code)
                  </label>
                  <input
                    value={pharmacy.reminderWhatsappNumber}
                    onChange={(e) =>
                      setPharmacy({
                        ...pharmacy,
                        reminderWhatsappNumber: e.target.value,
                      })
                    }
                    placeholder="9198XXXXXXXX"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
              >
                <Save className="h-4 w-4" />
                Save Reminder Channels
              </button>
            </form>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <History className="h-5 w-5 text-slate-600" />
                Weekly Update Audit Log
              </h3>
              <div className="mt-3 space-y-2 text-xs">
                {logs.length === 0 ? (
                  <p className="text-slate-500">No update history yet.</p>
                ) : (
                  logs.map((log) => (
                    <div
                      key={log._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2"
                    >
                      <span>
                        <strong>{log.itemCount} items</strong> ({log.source}) —{" "}
                        {log.notes}
                      </span>
                      <span className="text-slate-500">
                        {formatIstDateTime(log.createdAt)} by {log.updatedBy}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

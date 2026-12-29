"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Shield,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
  UserCheck,
  UserCircle2,
  Users,
  Lock,
  X,
} from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import type {
  ActivityLogDTO,
  ComplianceDocCategory,
  ComplianceDocItem,
  CustomMedicineFieldItem,
  LicenceItem,
  MedicineDTO,
  PharmacistItem,
  PharmacyDTO,
  ReviewDTO,
  StockLogDTO,
  StoreUserDTO,
} from "@/types/pharmacy";
import { UP_DISTRICTS } from "@/lib/up-districts";
import { computeFreshness, formatIstDateTime } from "@/lib/date-format";
import { toViewableDocumentUrl } from "@/lib/media-url";
import {
  LAYOUT_VARIANTS,
  resolvePharmacyPalette,
  THEME_PRESETS,
} from "@/lib/theme-presets";
import {
  DEFAULT_PLANS,
  formatInr,
  hasPlanFeature,
  PLAN_FEATURE_META,
  type PlanDTO,
} from "@/lib/plans";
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
  initialActivities?: ActivityLogDTO[];
  activePlan?: PlanDTO;
  allPlans?: PlanDTO[];
  officialUrl: string;
  previewUrl: string;
  publicHref: string;
  isSuperAdmin: boolean;
  currentUserId?: string;
  currentUserName?: string;
  currentUserEmail?: string;
  currentUserRole?: "superadmin" | "owner" | "staff";
  currentAccessLevel?: "admin" | "stock_only";
  referenceNowMs?: number;
}

type TabKey =
  | "stock"
  | "profile"
  | "qr"
  | "reminders"
  | "users"
  | "reviews"
  | "activity"
  | "account";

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
  initialActivities = [],
  activePlan,
  officialUrl,
  previewUrl,
  publicHref,
  isSuperAdmin,
  currentUserId = "",
  currentUserName = "",
  currentUserEmail = "",
  currentUserRole = "owner",
  currentAccessLevel = "admin",
  referenceNowMs: initialNowMs,
}: PharmacyDashboardProps) {
  const canManageUsers =
    currentUserRole === "superadmin" || currentUserRole === "owner";
  const canEditProfile =
    currentUserRole === "superadmin" || currentAccessLevel !== "stock_only";

  const roleTitle =
    currentUserRole === "superadmin"
      ? "Platform Super-Admin"
      : currentUserRole === "owner"
        ? "Store Admin (Owner)"
        : currentAccessLevel === "stock_only"
          ? "Store Staff (Stock & QR Only)"
          : "Store Staff (Full Store)";

  const roleScopeDescription =
    currentUserRole === "superadmin"
      ? "Full platform & store access (all tabs, themes, and team access)"
      : currentUserRole === "owner"
        ? "Full store control including team user management"
        : currentAccessLevel === "stock_only"
          ? "Restricted to Weekly Stock updates, QR Standee, and Activity Log"
          : "Full store operations (Stock, Licences, Pharmacist, Docs, Reminders); cannot manage Team Access";

  const roleBadgeStyle =
    currentUserRole === "superadmin"
      ? "bg-purple-50 text-purple-800 ring-purple-200"
      : currentUserRole === "owner"
        ? "bg-teal-50 text-teal-800 ring-teal-200"
        : currentAccessLevel === "stock_only"
          ? "bg-amber-50 text-amber-800 ring-amber-200"
          : "bg-blue-50 text-blue-800 ring-blue-200";

  const router = useRouter();
  const [tab, setTab] = useState<TabKey>("stock");
  const [pharmacy, setPharmacy] = useState<PharmacyDTO>(initialPharmacy);
  const resolvedPlan = activePlan || DEFAULT_PLANS[0];
  const allowCustomFields =
    isSuperAdmin ||
    hasPlanFeature(resolvedPlan, "customMedicineFields", pharmacy.planStatus);
  const allowDocumentVault =
    isSuperAdmin ||
    hasPlanFeature(resolvedPlan, "documentVault", pharmacy.planStatus);
  const allowTeamAccess =
    isSuperAdmin ||
    hasPlanFeature(resolvedPlan, "teamAccess", pharmacy.planStatus);
  const allowWhatsapp =
    isSuperAdmin ||
    hasPlanFeature(resolvedPlan, "whatsappReminders", pharmacy.planStatus);

  const supportWhatsapp =
    process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP || "918299821825";
  const buildUpgradeUrl = (featureLabel: string) =>
    `https://wa.me/${supportWhatsapp.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
      `Hi Support, I want to upgrade "${pharmacy.name}" (${pharmacy.slug}) from ${resolvedPlan.name} to unlock ${featureLabel}.`
    )}`;

  const renderPlanLockCard = (
    title: string,
    description: string,
    requiredPlan = "Retail Pro"
  ) => (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 shadow-xs">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
              <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-950">
                Locked on {resolvedPlan.name}
                {pharmacy.planStatus === "expired" ? " (Expired)" : ""}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-700">{description}</p>
            <p className="mt-1 text-[11px] font-semibold text-amber-900">
              Upgrade to {requiredPlan} (via Super-Admin / Support) to unlock
              immediately.
            </p>
          </div>
        </div>
        <a
          href={buildUpgradeUrl(title)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
        >
          Request Upgrade
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
  const [medicines, setMedicines] = useState<MedicineDTO[]>(initialMedicines);
  const [inventoryQuery, setInventoryQuery] = useState("");
  const [inventoryPage, setInventoryPage] = useState(1);
  const INVENTORY_PAGE_SIZE = 15;
  const filteredMedicines = inventoryQuery.trim()
    ? medicines.filter((m) => {
        const q = inventoryQuery.trim().toLowerCase();
        return (
          m.brandName.toLowerCase().includes(q) ||
          (m.genericSalt || "").toLowerCase().includes(q) ||
          (m.manufacturer || "").toLowerCase().includes(q) ||
          (m.category || "").toLowerCase().includes(q)
        );
      })
    : medicines;
  const totalInventoryPages = Math.max(
    1,
    Math.ceil(filteredMedicines.length / INVENTORY_PAGE_SIZE)
  );
  const safeInventoryPage = Math.min(inventoryPage, totalInventoryPages);
  const pagedMedicines = filteredMedicines.slice(
    (safeInventoryPage - 1) * INVENTORY_PAGE_SIZE,
    safeInventoryPage * INVENTORY_PAGE_SIZE
  );
  const invStartItem =
    filteredMedicines.length === 0
      ? 0
      : (safeInventoryPage - 1) * INVENTORY_PAGE_SIZE + 1;
  const invEndItem = Math.min(
    safeInventoryPage * INVENTORY_PAGE_SIZE,
    filteredMedicines.length
  );
  const [editingMed, setEditingMed] = useState<MedicineDTO | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    brandName: "",
    genericSalt: "",
    manufacturer: "",
    packSize: "",
    category: "General",
    stockStatus: "IN_STOCK" as MedicineDTO["stockStatus"],
    quantity: "0",
    mrp: "",
    ptr: "",
    ptc: "",
    customFields: {} as Record<string, string>,
  });
  const [logs] = useState<StockLogDTO[]>(initialLogs);
  const [activities, setActivities] =
    useState<ActivityLogDTO[]>(initialActivities);
  const [activityCategory, setActivityCategory] = useState("all");
  const [activityQuery, setActivityQuery] = useState("");
  const [activityPage, setActivityPage] = useState(1);
  const [activityTotalPages, setActivityTotalPages] = useState(1);
  const [loadingActivity, setLoadingActivity] = useState(false);

  // Store Reviews Management
  const [storeReviews, setStoreReviews] = useState<ReviewDTO[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<
    "all" | "pending" | "approved" | "hidden"
  >("all");

  // Store Team Access Management
  const [storeUsers, setStoreUsers] = useState<StoreUserDTO[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [addingUser, setAddingUser] = useState(false);
  const [userFormError, setUserFormError] = useState("");
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "owner" as "owner" | "staff",
    accessLevel: "admin" as "admin" | "stock_only",
  });

  const [saving, setSaving] = useState(false);
  const [accountName, setAccountName] = useState(currentUserName);
  const [currentPasswordInput, setCurrentPasswordInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [passwordOtpInput, setPasswordOtpInput] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSentTo, setOtpSentTo] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [savingAccount, setSavingAccount] = useState(false);
  const globalToast = useToast();

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [otpCooldown]);

  const setToast = (msg: string) => {
    if (!msg) return;
    if (/fail|error|could not|already|denied|missing|invalid/i.test(msg)) {
      globalToast.error(msg, 3000);
    } else {
      globalToast.success(msg, 3000);
    }
  };

  const fetchStoreReviews = async () => {
    if (!canEditProfile) return;
    setLoadingReviews(true);
    try {
      const res = await fetch(
        `/api/reviews?mode=manage&pharmacyId=${pharmacy._id}`
      );
      if (res.ok) {
        const data = await res.json();
        setStoreReviews(data.reviews || []);
      } else {
        setToast("Could not load store reviews.");
      }
    } catch {
      setToast("Network error while loading reviews.");
    } finally {
      setLoadingReviews(false);
    }
  };

  const handleUpdateReviewStatus = async (
    reviewId: string,
    status: "pending" | "approved" | "hidden"
  ) => {
    const res = await fetch(`/api/reviews/${reviewId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      setToast("Failed to update review.");
      return;
    }
    const data = await res.json();
    setStoreReviews((prev) =>
      prev.map((r) => (r._id === reviewId ? data.review : r))
    );
    setToast(`Review ${status}.`);
  };

  const handleDeleteReview = async (reviewId: string) => {
    const res = await fetch(`/api/reviews/${reviewId}`, { method: "DELETE" });
    if (!res.ok) {
      setToast("Failed to delete review.");
      return;
    }
    setStoreReviews((prev) => prev.filter((r) => r._id !== reviewId));
    setToast("Review deleted.");
  };

  const fetchStoreUsers = async () => {
    if (!canManageUsers) return;
    setLoadingUsers(true);
    try {
      const res = await fetch(`/api/pharmacies/${pharmacy._id}/users`);
      if (res.ok) {
        const data = await res.json();
        setStoreUsers(data.users || []);
      } else {
        const data = await res.json().catch(() => ({}));
        setToast(data.error || "Could not load store users.");
      }
    } catch {
      setToast("Network error while loading store users.");
    } finally {
      setLoadingUsers(false);
    }
  };

  const handleAddStoreUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingUser(true);
    setUserFormError("");
    setToast("");
    try {
      const res = await fetch(`/api/pharmacies/${pharmacy._id}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUserForm),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const err = data.error || `Failed to add user (status ${res.status}).`;
        setUserFormError(err);
        setToast(err);
        return;
      }
      setStoreUsers((prev) => [data.user, ...prev]);
      setNewUserForm({
        name: "",
        email: "",
        password: "",
        role: "owner",
        accessLevel: "admin",
      });
      setToast(
        data.welcomeEmailSent
          ? `Added store access for ${data.user.email} & sent credentials email.`
          : `Added store access for ${data.user.email}.`
      );
    } catch {
      const err = "Network error while adding store user.";
      setUserFormError(err);
      setToast(err);
    } finally {
      setAddingUser(false);
    }
  };

  const handleUpdateStoreUser = async (
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) => {
    setToast("");
    try {
      const res = await fetch(
        `/api/pharmacies/${pharmacy._id}/users/${userId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast(data.error || "Could not update user access.");
        return;
      }
      setStoreUsers((prev) =>
        prev.map((u) => (u._id === userId ? data.user : u))
      );
      setToast(successMsg);
    } catch {
      setToast("Network error while updating user access.");
    }
  };

  const handleRemoveStoreUser = async (user: StoreUserDTO) => {
    if (!window.confirm(`Remove dashboard access for ${user.name} (${user.email})?`)) {
      return;
    }
    try {
      const res = await fetch(
        `/api/pharmacies/${pharmacy._id}/users/${user._id}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast(data.error || "Failed to remove user.");
        return;
      }
      setStoreUsers((prev) => prev.filter((u) => u._id !== user._id));
      setToast(`Removed access for ${user.email}.`);
    } catch {
      setToast("Network error while removing user.");
    }
  };

  const fetchActivities = async (
    nextPage = activityPage,
    nextCategory = activityCategory,
    nextQuery = activityQuery
  ) => {
    setLoadingActivity(true);
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "20",
        category: nextCategory,
      });
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      const res = await fetch(
        `/api/pharmacies/${pharmacy._id}/activity?${params.toString()}`
      );
      if (res.ok) {
        const data = await res.json();
        setActivities(data.activities || []);
        setActivityTotalPages(data.totalPages || 1);
      }
    } finally {
      setLoadingActivity(false);
    }
  };

  const handleSendPasswordOtp = async () => {
    setSendingOtp(true);
    try {
      const res = await fetch("/api/account/password-otp", {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        globalToast.error(data.error || "Could not send verification OTP.");
        return;
      }
      setOtpSentTo(data.maskedEmail || currentUserEmail);
      setOtpCooldown(60);
      globalToast.success(
        `6-digit OTP sent to ${data.maskedEmail || currentUserEmail}. Valid for ${data.expiresInMinutes || 10} min.`
      );
    } catch {
      globalToast.error("Network error while sending OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleSaveMyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPasswordInput && !/^\d{6}$/.test(passwordOtpInput.trim())) {
      globalToast.error(
        "Please generate and enter the 6-digit OTP sent to your email."
      );
      return;
    }
    setSavingAccount(true);
    setToast("");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: accountName,
          currentPassword: currentPasswordInput || undefined,
          newPassword: newPasswordInput || undefined,
          otp: newPasswordInput ? passwordOtpInput.trim() : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast(data.error || "Could not update your profile.");
        return;
      }
      if (data.user?.name) {
        setAccountName(data.user.name);
      }
      setCurrentPasswordInput("");
      setNewPasswordInput("");
      setPasswordOtpInput("");
      setOtpSentTo("");
      setToast(
        newPasswordInput
          ? "Password verified via OTP and profile updated!"
          : "Your profile settings have been updated."
      );
      router.refresh();
    } catch {
      setToast("Network error while updating your profile.");
    } finally {
      setSavingAccount(false);
    }
  };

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
  const [referenceNowMs, setReferenceNowMs] = useState<number>(
    () =>
      initialNowMs ??
      (initialPharmacy.lastStockUpdatedAt
        ? new Date(initialPharmacy.lastStockUpdatedAt).getTime()
        : 0)
  );

  const markStockUpdated = (iso: string) => {
    setPharmacy((prev) => ({
      ...prev,
      lastStockUpdatedAt: iso,
    }));
    const ms = new Date(iso).getTime();
    if (!Number.isNaN(ms)) {
      setReferenceNowMs(ms);
    }
  };

  const isHospital = pharmacy.storeType === "hospital";
  const badge = getComplianceBadge(pharmacy.lastStockUpdatedAt, referenceNowMs);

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
      if (data.lastStockUpdatedAt) {
        markStockUpdated(data.lastStockUpdatedAt);
      }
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
        if (data.lastStockUpdatedAt) {
          markStockUpdated(data.lastStockUpdatedAt);
        }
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
      if (data.lastStockUpdatedAt) {
        markStockUpdated(data.lastStockUpdatedAt);
      }
      globalToast.success("Stock status updated.");
    } else {
      globalToast.error("Could not update stock status.");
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
      if (data.lastStockUpdatedAt) {
        markStockUpdated(data.lastStockUpdatedAt);
      }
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
      globalToast.info("Medicine deleted.");
    } else {
      globalToast.error("Failed to delete medicine.");
    }
  };

  const openEditMedicine = (med: MedicineDTO) => {
    setEditingMed(med);
    setEditForm({
      brandName: med.brandName || "",
      genericSalt: med.genericSalt || "",
      manufacturer: med.manufacturer || "",
      packSize: med.packSize || "",
      category: med.category || "General",
      stockStatus: med.stockStatus,
      quantity: String(med.quantity ?? 0),
      mrp: med.mrp !== null && med.mrp !== undefined ? String(med.mrp) : "",
      ptr: med.ptr !== null && med.ptr !== undefined ? String(med.ptr) : "",
      ptc: med.ptc !== null && med.ptc !== undefined ? String(med.ptc) : "",
      customFields: { ...(med.customFields || {}) },
    });
  };

  const handleSaveEditMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMed || !editForm.brandName.trim()) return;
    setSavingEdit(true);
    try {
      const res = await fetch(
        `/api/pharmacies/${pharmacy._id}/medicines/${editingMed._id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brandName: editForm.brandName.trim(),
            genericSalt: editForm.genericSalt.trim(),
            manufacturer: editForm.manufacturer.trim(),
            packSize: editForm.packSize.trim(),
            category: editForm.category.trim() || "General",
            stockStatus: editForm.stockStatus,
            quantity: Math.max(0, Math.floor(Number(editForm.quantity) || 0)),
            mrp: editForm.mrp === "" ? null : editForm.mrp,
            ptr: isHospital ? (editForm.ptr === "" ? null : editForm.ptr) : editingMed.ptr,
            ptc: isHospital ? (editForm.ptc === "" ? null : editForm.ptc) : editingMed.ptc,
            customFields: editForm.customFields,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setToast(data.error || "Could not update medicine.");
        return;
      }
      setMedicines((prev) =>
        prev.map((m) => (m._id === editingMed._id ? data.medicine : m))
      );
      if (data.lastStockUpdatedAt) {
        markStockUpdated(data.lastStockUpdatedAt);
      }
      setEditingMed(null);
      setToast(`Updated "${data.medicine.brandName}" successfully.`);
    } finally {
      setSavingEdit(false);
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
    <div className="min-h-screen overflow-x-clip bg-slate-100/80 text-xs text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Flush Attached Left Sidebar (Right Border Only on Desktop) */}
        <aside className="print:hidden w-full shrink-0 border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:border-b-0 lg:border-r">
          <div className="custom-scrollbar flex h-full flex-col overflow-y-auto p-3">
            <nav aria-label="Dashboard sections">
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Store Navigation
              </p>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:flex lg:flex-col lg:gap-0.5">
                <button
                  type="button"
                  onClick={() => setTab("stock")}
                  aria-current={tab === "stock" ? "page" : undefined}
                  className={`inline-flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    tab === "stock"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Weekly Stock</span>
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      tab === "stock"
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {medicines.length}
                  </span>
                </button>

                {canEditProfile && (
                  <button
                    type="button"
                    onClick={() => setTab("profile")}
                    aria-current={tab === "profile" ? "page" : undefined}
                    className={`inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                      tab === "profile"
                        ? "bg-teal-700 text-white shadow-xs"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Licences &amp; Staff</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTab("qr")}
                  aria-current={tab === "qr" ? "page" : undefined}
                  className={`inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    tab === "qr"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <QrCode className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Counter QR</span>
                </button>

                {canEditProfile && (
                  <button
                    type="button"
                    onClick={() => setTab("reminders")}
                    aria-current={tab === "reminders" ? "page" : undefined}
                    className={`inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                      tab === "reminders"
                        ? "bg-teal-700 text-white shadow-xs"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <Bell className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Reminders</span>
                  </button>
                )}

                {canManageUsers && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab("users");
                      if (allowTeamAccess) {
                        void fetchStoreUsers();
                      }
                    }}
                    aria-current={tab === "users" ? "page" : undefined}
                    className={`inline-flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                      tab === "users"
                        ? "bg-teal-700 text-white shadow-xs"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      {allowTeamAccess ? (
                        <Users className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                      )}
                      <span className="truncate">Team Access</span>
                    </span>
                    {!allowTeamAccess && (
                      <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Pro
                      </span>
                    )}
                  </button>
                )}

                {canEditProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab("reviews");
                      void fetchStoreReviews();
                    }}
                    aria-current={tab === "reviews" ? "page" : undefined}
                    className={`inline-flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                      tab === "reviews"
                        ? "bg-teal-700 text-white shadow-xs"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Star className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">Reviews</span>
                    </span>
                    {storeReviews.filter((r) => r.status === "pending").length >
                      0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          tab === "reviews"
                            ? "bg-white/20 text-white"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {
                          storeReviews.filter((r) => r.status === "pending")
                            .length
                        }
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setTab("activity");
                    void fetchActivities(1, activityCategory, activityQuery);
                  }}
                  aria-current={tab === "activity" ? "page" : undefined}
                  className={`inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    tab === "activity"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <History className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Activity Log</span>
                </button>

                <button
                  type="button"
                  onClick={() => setTab("account")}
                  aria-current={tab === "account" ? "page" : undefined}
                  className={`inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    tab === "account"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <UserCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">My Profile</span>
                </button>
              </div>
            </nav>

            <div className="mt-4 space-y-0.5 border-t border-slate-100 pt-3 lg:mt-auto lg:pt-3">
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Quick Links
              </p>
              <Link
                href={publicHref}
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-teal-700" />
                Back to Store Site
              </Link>
              <Link
                href={publicHref}
                target="_blank"
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
              >
                <ExternalLink className="h-3.5 w-3.5 text-teal-700" />
                Open Public Site
              </Link>
              {isSuperAdmin && (
                <Link
                  href="/admin"
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Shield className="h-3.5 w-3.5 text-slate-600" />
                  Super-Admin
                </Link>
              )}
              <Link
                href="/"
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-slate-400" />
                Platform Home
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1">
          {/* Sticky Compact Header */}
          <header className="print:hidden sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-3 py-2 shadow-2xs backdrop-blur-sm sm:px-5">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800 ring-1 ring-teal-200">
                    {isHospital
                      ? "Hospital Mode"
                      : "Retail Mode"}
                  </span>
                  <span className="text-[11px] font-medium text-slate-500">
                    {pharmacy.district}, UP
                  </span>
                </div>
                <h1 className="mt-0.5 truncate text-sm font-extrabold text-slate-900 sm:text-base">
                  {pharmacy.name} — Dashboard
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab("account")}
                  title="View your profile, compliance status & role permissions"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-left transition hover:border-teal-300 hover:bg-teal-50/40"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[10px] font-extrabold text-white">
                    {(accountName || currentUserEmail || "U")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <span className="leading-tight">
                    <span className="block text-[11px] font-bold text-slate-900">
                      {accountName || currentUserEmail || "Logged-in User"}
                    </span>
                    <span
                      className={`mt-0.5 inline-block rounded-full px-1.5 py-0.2 text-[9px] font-bold ring-1 ${roleBadgeStyle}`}
                    >
                      {roleTitle}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Logout
                </button>
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-6xl space-y-4 px-3 py-3.5 sm:px-5 sm:py-4">
        <div key={tab} className="animate-tab-slide space-y-4">
        {/* TAB 1: WEEKLY STOCK */}
        {tab === "stock" && (
          <div className="space-y-4">
            {/* Stock Count Summary Cards */}
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="hover-card-lift rounded-xl border border-slate-200 border-l-4 border-l-slate-700 bg-white px-3 py-2.5 shadow-2xs hover:shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Total Medicines
                </p>
                <p className="mt-0.5 text-lg font-black text-slate-900">
                  {medicines.length}
                </p>
              </div>
              <div className="hover-card-lift rounded-xl border border-slate-200 border-l-4 border-l-teal-600 bg-white px-3 py-2.5 shadow-2xs hover:shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Total Stock Units
                </p>
                <p className="mt-0.5 text-lg font-black text-teal-700">
                  {medicines.reduce((sum, m) => sum + (m.quantity || 0), 0)}
                </p>
              </div>
              <div className="hover-card-lift rounded-xl border border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/70 px-3 py-2.5 shadow-2xs hover:shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  In Stock Items
                </p>
                <p className="mt-0.5 text-lg font-black text-emerald-900">
                  {medicines.filter((m) => m.stockStatus === "IN_STOCK").length}
                </p>
              </div>
              <div className="hover-card-lift rounded-xl border border-amber-200 border-l-4 border-l-amber-500 bg-amber-50/70 px-3 py-2.5 shadow-2xs hover:shadow-sm">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                  Low / Out of Stock
                </p>
                <p className="mt-0.5 text-lg font-black text-amber-900">
                  {medicines.filter((m) => m.stockStatus !== "IN_STOCK").length}
                </p>
              </div>
            </div>

            {/* Bulk Excel/CSV Importer */}
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-teal-600 bg-white shadow-2xs">
              <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                    1-Click Weekly Stock Excel / CSV Upload
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {isHospital
                      ? "Hospital Mode active: include Manufacturer, BrandName, GenericSalt, PTR, PTC, and MRP columns."
                      : "Retail Mode active: export from Marg ERP / Vyapar / Excel and upload here."}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <a
                    href={`/api/pharmacies/${pharmacy._id}/template`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download {isHospital ? "Hospital" : "Retail"} Template (.xlsx)
                  </a>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-800">
                    <Upload className="h-3.5 w-3.5" />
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
                <div className="m-3.5 rounded-xl border border-teal-200 bg-teal-50/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="text-xs font-semibold text-teal-900">
                      Ready to publish {parsedRows.length} medicines
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <select
                        value={importMode}
                        onChange={(e) =>
                          setImportMode(
                            e.target.value === "append" ? "append" : "replace"
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium"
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
            {canEditProfile && !allowCustomFields && (
              renderPlanLockCard(
                "Custom Medicine Inputs & Saved Excel Template",
                "Add custom columns (Batch No, Expiry Date, Rack No, HSN, Schedule) to your dashboard and Excel template.",
                "Retail Pro"
              )
            )}
            {canEditProfile && allowCustomFields && (
              <div className="rounded-xl border border-slate-200 border-t-2 border-t-indigo-500 bg-white p-3.5 shadow-2xs">
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
                    Custom Medicine Inputs &amp; Excel Template Columns
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Add extra {isHospital ? "hospital" : "retail"} columns (Batch, Expiry, Rack, HSN) synced into your Excel template.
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
            )}

            {/* Quick Add Single Medicine */}
            <form
              onSubmit={handleAddSingleMedicine}
              className="rounded-xl border border-slate-200 border-t-2 border-t-emerald-600 bg-white p-3.5 shadow-2xs"
            >
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                Quick Add Single Medicine
              </h3>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  required
                  placeholder="Brand Name *"
                  value={newMed.brandName}
                  onChange={(e) =>
                    setNewMed({ ...newMed, brandName: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="Generic Salt / Molecule"
                  value={newMed.genericSalt}
                  onChange={(e) =>
                    setNewMed({ ...newMed, genericSalt: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="Manufacturer"
                  value={newMed.manufacturer}
                  onChange={(e) =>
                    setNewMed({ ...newMed, manufacturer: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="Pack Size (e.g. Strip of 15)"
                  value={newMed.packSize}
                  onChange={(e) =>
                    setNewMed({ ...newMed, packSize: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  placeholder="Category (e.g. Fever & Pain)"
                  value={newMed.category}
                  onChange={(e) =>
                    setNewMed({ ...newMed, category: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Stock Count (Qty)"
                  value={newMed.quantity}
                  onChange={(e) =>
                    setNewMed({ ...newMed, quantity: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="number"
                  step="0.01"
                  placeholder="MRP (₹)"
                  value={newMed.mrp}
                  onChange={(e) =>
                    setNewMed({ ...newMed, mrp: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="PTC (₹)"
                      value={newMed.ptc}
                      onChange={(e) =>
                        setNewMed({ ...newMed, ptc: e.target.value })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                    className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="IN_STOCK">In Stock</option>
                    <option value="LOW_STOCK">Low Stock</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                  </select>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>
              </div>
            </form>

            {/* Current Inventory Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-slate-700 bg-white shadow-2xs">
              <div className="flex flex-col gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                    Current Medicine Inventory ({filteredMedicines.length}
                    {inventoryQuery.trim() ? ` of ${medicines.length}` : ""})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Adjust stock inline or click Edit to update brand, salt, pricing &amp; custom fields.
                  </p>
                </div>
                <div className="relative w-full sm:w-60">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={inventoryQuery}
                    onChange={(e) => {
                      setInventoryQuery(e.target.value);
                      setInventoryPage(1);
                    }}
                    placeholder="Filter brand, salt, maker..."
                    className="w-full rounded-lg border border-slate-300 bg-white py-1 pl-8 pr-2.5 text-[11px] focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto px-3.5 pb-3 pt-2">
              <table className="w-full border-collapse text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-2 pr-3">Brand</th>
                    <th className="py-2 pr-3">Category</th>
                    <th className="py-2 pr-3">Salt</th>
                    <th className="py-2 pr-3">Manufacturer</th>
                    {isHospital && (
                      <>
                        <th className="py-2 pr-3 text-right">PTR</th>
                        <th className="py-2 pr-3 text-right">PTC</th>
                      </>
                    )}
                    <th className="py-2 pr-3 text-right">MRP</th>
                    <th className="py-2 pr-3 text-right">Stock Count</th>
                    {(pharmacy.medicineFields || []).map((f) => (
                      <th key={f.key} className="py-2 pr-3">
                        {f.label}
                      </th>
                    ))}
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedMedicines.map((m) => (
                    <tr
                      key={m._id}
                      className="transition-colors hover:bg-teal-100/70"
                    >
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
                        <div className="inline-flex items-center justify-end gap-1">
                          {canEditProfile && (
                            <button
                              type="button"
                              onClick={() => openEditMedicine(m)}
                              title={`Edit ${m.brandName}`}
                              aria-label={`Edit ${m.brandName}`}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-teal-50 hover:text-teal-700"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteMedicine(m._id)}
                            title={`Delete ${m.brandName}`}
                            aria-label={`Delete ${m.brandName}`}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredMedicines.length === 0 && (
                    <tr>
                      <td
                        colSpan={
                          (isHospital ? 9 : 7) +
                          (pharmacy.medicineFields || []).length
                        }
                        className="py-8 text-center text-slate-500"
                      >
                        {medicines.length === 0
                          ? "No medicines listed yet. Upload your weekly CSV/Excel above."
                          : "No medicines match your filter query."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>

              {filteredMedicines.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">
                    Page <strong className="text-slate-900">{safeInventoryPage}</strong> of{" "}
                    <strong className="text-slate-900">{totalInventoryPages}</strong> • Showing{" "}
                    {invStartItem}–{invEndItem} of {filteredMedicines.length} medicines
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safeInventoryPage <= 1}
                      onClick={() =>
                        setInventoryPage(Math.max(1, safeInventoryPage - 1))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    {Array.from(
                      { length: totalInventoryPages },
                      (_, i) => i + 1
                    )
                      .filter(
                        (p) =>
                          p === 1 ||
                          p === totalInventoryPages ||
                          Math.abs(p - safeInventoryPage) <= 1
                      )
                      .map((p, idx, arr) => {
                        const prev = arr[idx - 1];
                        const showEllipsis = prev !== undefined && p - prev > 1;
                        return (
                          <span key={p} className="inline-flex items-center gap-1.5">
                            {showEllipsis && (
                              <span className="px-1 text-xs text-slate-400">
                                …
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setInventoryPage(p)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                                p === safeInventoryPage
                                  ? "bg-teal-700 text-white"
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
                      disabled={safeInventoryPage >= totalInventoryPages}
                      onClick={() =>
                        setInventoryPage(
                          Math.min(totalInventoryPages, safeInventoryPage + 1)
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: PROFILE, LICENCES & PHARMACISTS */}
        {tab === "profile" && (
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-teal-600 bg-white shadow-2xs">
              <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  Licensed Store &amp; Branding Details
                </h2>
              </div>
              <div className="grid gap-3 p-3.5 sm:grid-cols-2">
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
                    Store Theme &amp; Layout (Managed by Support)
                  </label>
                  <div className="mt-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        {pharmacy.themePreset === "custom"
                          ? "Custom Brand Palette"
                          : THEME_PRESETS[pharmacy.themePreset]?.label ||
                            "Signature Lime & Forest"}
                      </span>
                      <span className="flex items-center gap-1">
                        {(() => {
                          const pal = resolvePharmacyPalette(pharmacy);
                          return (
                            <>
                              <span
                                className="h-4 w-4 rounded-full border border-slate-300"
                                style={{ backgroundColor: pal.heroFrom }}
                              />
                              <span
                                className="h-4 w-4 rounded-full border border-slate-300"
                                style={{ backgroundColor: pal.darkAccent }}
                              />
                            </>
                          );
                        })()}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Layout:{" "}
                      <strong>
                        {LAYOUT_VARIANTS.find(
                          (l) => l.key === pharmacy.layoutVariant
                        )?.label || "Modern Cards"}
                      </strong>{" "}
                      • Contact support to request a custom theme or layout.
                    </p>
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
                <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Your Active Subscription Plan (Managed by Super-Admin)
                      </p>
                      <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                        {resolvedPlan.name} — {formatInr(resolvedPlan.priceInr)}{" "}
                        <span className="font-normal text-slate-500">
                          {resolvedPlan.billingCycle}
                        </span>
                        <span className="ml-1.5 text-xs font-semibold text-teal-800">
                          {resolvedPlan.showSetupFee === true
                            ? `(+ ${formatInr(resolvedPlan.setupFeeInr ?? 1999)} one-time setup • Physical QR Kit)`
                            : "• Physical QR Kit included"}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Status:{" "}
                        <strong className="uppercase">
                          {pharmacy.planStatus || "active"}
                        </strong>
                        {pharmacy.planValidUpto
                          ? ` • Valid upto: ${pharmacy.planValidUpto}`
                          : ""}
                      </p>
                    </div>
                    <a
                      href={buildUpgradeUrl("Plan Upgrade")}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700 bg-white px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50"
                    >
                      Request Upgrade
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>

            {/* Drug Licences */}
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-amber-500 bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  Drug Licences (Form 20 / 21 / 20B / 21B)
                </h2>
                <button
                  type="button"
                  onClick={addLicence}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Licence
                </button>
              </div>
              <div className="space-y-2.5 p-3.5">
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
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-indigo-600 bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  <UserCheck className="h-4 w-4 text-indigo-600" />
                  UPPC Registered Pharmacists
                </h2>
                <button
                  type="button"
                  onClick={addPharmacist}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Pharmacist
                </button>
              </div>
              <div className="space-y-3 p-3.5">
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
            {!allowDocumentVault ? (
              renderPlanLockCard(
                "Official Compliance Document Vault (PDF & Images)",
                "Upload Form 20/21 licences, UPPC pharmacist certificates, and shop authorization documents for public visitor inspection.",
                "Retail Pro"
              )
            ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-emerald-600 bg-white shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <div>
                  <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                    <FileText className="h-4 w-4 text-emerald-600" />
                    Public Compliance Documents (Viewable by Visitors)
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Upload PDFs or images (Licences, UPPC Certificates, Premises Photos, Hospital Authorizations).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addDocument}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Document
                </button>
              </div>

              <div className="space-y-2.5 p-3.5">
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
            )}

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
          <div className="space-y-4">
            <PushReminderWidget pharmacyId={pharmacy._id} />

            <form
              onSubmit={handleSaveProfile}
              className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-teal-600 bg-white shadow-2xs"
            >
              <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  Email &amp; WhatsApp Weekly Reminder Targets
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Automated reminders fire on Day 5 and Day 7 if weekly stock is not refreshed.
                </p>
              </div>
              <div className="p-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-600">
                    WhatsApp Number (with 91 country code)
                  </label>
                  <input
                    disabled={!allowWhatsapp}
                    value={pharmacy.reminderWhatsappNumber}
                    onChange={(e) =>
                      setPharmacy({
                        ...pharmacy,
                        reminderWhatsappNumber: e.target.value,
                      })
                    }
                    placeholder="9198XXXXXXXX"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs disabled:bg-slate-100 disabled:text-slate-400"
                  />
                  {!allowWhatsapp && (
                    <p className="mt-1 text-[11px] font-semibold text-amber-800">
                      WhatsApp alerts are locked on {resolvedPlan.name}.{" "}
                      <a
                        href={buildUpgradeUrl("WhatsApp Weekly Reminders")}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        Request upgrade
                      </a>{" "}
                      (Free Push &amp; Email reminders remain active).
                    </p>
                  )}
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-teal-800"
              >
                <Save className="h-3.5 w-3.5" />
                Save Reminder Channels
              </button>
              </div>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-slate-600 bg-white shadow-2xs">
              <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  <History className="h-3.5 w-3.5 text-slate-600" />
                  Weekly Update Audit Log
                </h3>
              </div>
              <div className="space-y-1.5 p-3.5 text-[11px]">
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

        {/* TAB 5: FULL OWNER ACTIVITY LOG */}
        {tab === "activity" && (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-teal-600 bg-white shadow-2xs">
              <div className="flex flex-col gap-2.5 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                    <History className="h-4 w-4 text-teal-700" />
                    Full Store Activity &amp; Change Log
                  </h2>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Tracks stock edits, Excel uploads, profile updates, licences, documents &amp; admin actions.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={activityQuery}
                      onChange={(e) => {
                        const val = e.target.value;
                        setActivityQuery(val);
                        setActivityPage(1);
                        void fetchActivities(1, activityCategory, val);
                      }}
                      placeholder="Search changes or user..."
                      className="rounded-xl border border-slate-300 py-1.5 pl-8 pr-3 text-xs focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loadingActivity}
                    onClick={() =>
                      void fetchActivities(
                        activityPage,
                        activityCategory,
                        activityQuery
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${loadingActivity ? "animate-spin" : ""}`}
                    />
                    Refresh
                  </button>
                </div>
              </div>

              {/* Category Filters */}
              <div className="flex flex-wrap gap-1.5 px-3.5 pt-3">
                {[
                  { key: "all", label: "All Changes" },
                  { key: "stock", label: "Stock" },
                  { key: "profile", label: "Profile" },
                  { key: "licence", label: "Licences" },
                  { key: "pharmacist", label: "Pharmacists" },
                  { key: "document", label: "Documents" },
                  { key: "fields", label: "Custom Fields" },
                  { key: "reminders", label: "Reminders" },
                  { key: "users", label: "Team Access" },
                  { key: "admin", label: "Admin" },
                ].map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => {
                      setActivityCategory(cat.key);
                      setActivityPage(1);
                      void fetchActivities(1, cat.key, activityQuery);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      activityCategory === cat.key
                        ? "bg-teal-700 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              {/* Activity Timeline Table */}
              <div className="mt-2 divide-y divide-slate-100 px-3.5 pb-3">
                {activities.length === 0 ? (
                  <p className="py-10 text-center text-sm text-slate-500">
                    No activity recorded for this filter yet. Any updates you
                    make will appear here automatically.
                  </p>
                ) : (
                  activities.map((act) => (
                    <div
                      key={act._id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800 ring-1 ring-teal-200">
                            {act.category}
                          </span>
                          <span className="font-mono text-[10px] font-semibold text-slate-400">
                            {act.action}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">
                          {act.summary}
                        </p>
                      </div>

                      <div className="shrink-0 text-left text-xs text-slate-500 sm:text-right">
                        <p className="font-semibold text-slate-700">
                          {formatIstDateTime(act.createdAt)}
                        </p>
                        <p>
                          by {act.actorEmail}{" "}
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                            {act.actorRole}
                          </span>
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {activityTotalPages > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="text-slate-500">
                    Page <strong>{activityPage}</strong> of{" "}
                    <strong>{activityTotalPages}</strong>
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={activityPage <= 1 || loadingActivity}
                      onClick={() => {
                        const p = activityPage - 1;
                        setActivityPage(p);
                        void fetchActivities(p, activityCategory, activityQuery);
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1 font-semibold text-slate-700 disabled:opacity-45"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={
                        activityPage >= activityTotalPages || loadingActivity
                      }
                      onClick={() => {
                        const p = activityPage + 1;
                        setActivityPage(p);
                        void fetchActivities(p, activityCategory, activityQuery);
                      }}
                      className="rounded-lg border border-slate-300 px-3 py-1 font-semibold text-slate-700 disabled:opacity-45"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 6: TEAM & ADMIN ACCESS MANAGEMENT */}
        {tab === "users" && canManageUsers && !allowTeamAccess && (
          renderPlanLockCard(
            "Team & Staff Access Management",
            "Create additional Store Admin and Stock-Only Staff dashboard logins for your pharmacists and billing operators.",
            "Retail Pro"
          )
        )}
        {tab === "users" && canManageUsers && allowTeamAccess && (
          <div className="space-y-4">
            <form
              onSubmit={handleAddStoreUser}
              className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-teal-600 bg-white shadow-2xs"
            >
              <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  <Users className="h-4 w-4 text-teal-700" />
                  Add Admin / Staff Access for {pharmacy.name}
                </h2>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Grant dashboard login access to co-owners, pharmacists, or stock operators for this store only.
                </p>
              </div>
              <div className="p-3.5">

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <input
                  required
                  placeholder="Full Name *"
                  value={newUserForm.name}
                  onChange={(e) =>
                    setNewUserForm({ ...newUserForm, name: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="email"
                  placeholder="Login Email *"
                  value={newUserForm.email}
                  onChange={(e) =>
                    setNewUserForm({ ...newUserForm, email: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="relative">
                  <input
                    required
                    minLength={6}
                    type={showNewUserPassword ? "text" : "password"}
                    placeholder="Password (min 6) *"
                    value={newUserForm.password}
                    onChange={(e) =>
                      setNewUserForm({
                        ...newUserForm,
                        password: e.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-9 text-sm"
                  />
                  <button
                    type="button"
                    aria-label={
                      showNewUserPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowNewUserPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showNewUserPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <select
                  value={newUserForm.role}
                  onChange={(e) => {
                    const role =
                      e.target.value === "owner" ? "owner" : "staff";
                    setNewUserForm({
                      ...newUserForm,
                      role,
                      accessLevel:
                        role === "owner" ? "admin" : newUserForm.accessLevel,
                    });
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  <option value="owner">Store Admin (Owner)</option>
                  <option value="staff">Store Staff</option>
                </select>
                <select
                  disabled={newUserForm.role === "owner"}
                  value={
                    newUserForm.role === "owner"
                      ? "admin"
                      : newUserForm.accessLevel
                  }
                  onChange={(e) =>
                    setNewUserForm({
                      ...newUserForm,
                      accessLevel:
                        e.target.value === "stock_only"
                          ? "stock_only"
                          : "admin",
                    })
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                >
                  <option value="admin">Full Store Access</option>
                  <option value="stock_only">Stock &amp; QR Only</option>
                </select>
              </div>

              <div className="mt-4 grid gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-3">
                <div>
                  <p className="font-bold text-teal-800">Store Admin (Owner)</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Full store access + can add, disable, reset passwords, or
                    remove Team Access users.
                  </p>
                </div>
                <div>
                  <p className="font-bold text-blue-800">
                    Store Staff — Full Store Access
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Can edit Stock, QR, Licences, Pharmacist, Documents,
                    Reminders &amp; Fields, but cannot manage Team Access.
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-800">
                    Store Staff — Stock &amp; QR Only
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Can only update Weekly Stock, print QR Standee &amp; view
                    Activity Log. Cannot edit Licences or Team.
                  </p>
                </div>
              </div>

              {userFormError && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  {userFormError}
                </div>
              )}

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={addingUser}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {addingUser ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Add User Access
                </button>
              </div>
              </div>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-slate-700 bg-white shadow-2xs">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  Authorized Store Users ({storeUsers.length})
                </h3>
                <button
                  type="button"
                  disabled={loadingUsers}
                  onClick={() => void fetchStoreUsers()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingUsers ? "animate-spin" : ""}`}
                  />
                  Refresh
                </button>
              </div>

              <div className="divide-y divide-slate-100 px-3.5 py-2">
                {storeUsers.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">
                    {loadingUsers
                      ? "Loading store users..."
                      : "No users found for this store."}
                  </p>
                ) : (
                  storeUsers.map((u) => {
                    const isSelf = u._id === currentUserId;
                    return (
                      <div
                        key={u._id}
                        className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">
                              {u.name}
                            </span>
                            {isSelf && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                You
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                u.role === "owner"
                                  ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                                  : "bg-blue-50 text-blue-800 ring-1 ring-blue-200"
                              }`}
                            >
                              {u.role === "owner" ? "Store Admin" : "Staff"}
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              {u.accessLevel === "stock_only"
                                ? "Stock & QR Only"
                                : "Full Store Access"}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                u.isActive
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-700"
                              }`}
                            >
                              {u.isActive ? "Active" : "Disabled"}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-xs text-slate-500">
                            {u.email}
                            {u.createdBy ? ` • added by ${u.createdBy}` : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            disabled={isSelf}
                            value={`${u.role}:${u.accessLevel}`}
                            onChange={(e) => {
                              const [role, accessLevel] =
                                e.target.value.split(":");
                              void handleUpdateStoreUser(
                                u._id,
                                { role, accessLevel },
                                `Updated permissions for ${u.email}.`
                              );
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                          >
                            <option value="owner:admin">
                              Store Admin (Full)
                            </option>
                            <option value="staff:admin">
                              Staff (Full Store)
                            </option>
                            <option value="staff:stock_only">
                              Staff (Stock &amp; QR Only)
                            </option>
                          </select>

                          <button
                            type="button"
                            onClick={() => {
                              const np = window.prompt(
                                `Enter new password for ${u.email} (min 6 chars):`
                              );
                              if (np && np.length >= 6) {
                                void handleUpdateStoreUser(
                                  u._id,
                                  { newPassword: np },
                                  `Password reset for ${u.email}.`
                                );
                              } else if (np !== null) {
                                setToast(
                                  "Password must be at least 6 characters."
                                );
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Reset Password
                          </button>

                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  void handleUpdateStoreUser(
                                    u._id,
                                    { isActive: !u.isActive },
                                    `${u.isActive ? "Disabled" : "Enabled"} access for ${u.email}.`
                                  )
                                }
                                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                  u.isActive
                                    ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                                }`}
                              >
                                {u.isActive ? "Disable" : "Enable"}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleRemoveStoreUser(u)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: STORE REVIEWS MANAGEMENT */}
        {tab === "reviews" && canEditProfile && (
          <div className="overflow-hidden rounded-xl border border-slate-200 border-t-2 border-t-amber-500 bg-white shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  Customer Reviews ({storeReviews.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Approve, hide, or remove visitor reviews before they appear on your public store page.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(["all", "pending", "approved", "hidden"] as const).map(
                  (statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setReviewFilter(statusKey)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                        reviewFilter === statusKey
                          ? "bg-teal-700 text-white"
                          : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {statusKey}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="p-3.5">
            {loadingReviews ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading reviews...
              </div>
            ) : storeReviews.filter((r) =>
                reviewFilter === "all" ? true : r.status === reviewFilter
              ).length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-500">
                No reviews in this filter yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {storeReviews
                  .filter((r) =>
                    reviewFilter === "all" ? true : r.status === reviewFilter
                  )
                  .map((rev) => (
                    <div
                      key={rev._id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {rev.reviewerName}
                          </span>
                          {rev.reviewerSubtitle && (
                            <span className="text-xs text-slate-500">
                              • {rev.reviewerSubtitle}
                            </span>
                          )}
                          <span className="font-mono text-xs font-bold text-amber-600">
                            {"★".repeat(rev.rating)}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              rev.status === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : rev.status === "pending"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-200 text-slate-700"
                            }`}
                          >
                            {rev.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">{rev.comment}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {rev.status !== "approved" && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateReviewStatus(rev._id, "approved")
                            }
                            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
                          >
                            Approve
                          </button>
                        )}
                        {rev.status !== "hidden" && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleUpdateReviewStatus(rev._id, "hidden")
                            }
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Hide
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeleteReview(rev._id)}
                          aria-label={`Delete review by ${rev.reviewerName}`}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
            </div>
          </div>
        )}

        {/* TAB 7: MY PROFILE & ROLE PERMISSIONS */}
        {tab === "account" && (
          <div className="space-y-4">
            {/* Compliance Status & Public URL (Profile Only) */}
            <div
              className={`print:hidden flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-l-4 px-3.5 py-2.5 text-xs shadow-2xs ${badge.tone}`}
            >
              <div className="flex items-center gap-2 font-bold">
                {badge.isOverdue ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{badge.label}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                <span>
                  Public URL:{" "}
                  <strong className="font-mono break-all">{officialUrl}</strong>
                </span>
                <Link
                  href={publicHref}
                  target="_blank"
                  className="inline-flex items-center gap-1 rounded-md border border-current/25 bg-white/80 px-2 py-0.5 text-[10px] font-bold hover:bg-white"
                >
                  Open <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-12">
            {/* Profile Summary & Permissions */}
            <div className="space-y-3.5 rounded-xl border border-slate-200 border-t-2 border-t-teal-600 bg-white p-4 shadow-2xs lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-lg font-black text-white">
                    {(accountName || currentUserEmail || "U")
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      {accountName || "Logged-in Account"}
                    </h2>
                    <p className="font-mono text-xs text-slate-500">
                      {currentUserEmail || "Email unavailable"}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${roleBadgeStyle}`}
                      >
                        {roleTitle}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                        Active Session
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Assigned Pharmacy
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {pharmacy.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {pharmacy.district}, UP •{" "}
                    {isHospital ? "Hospital Mode" : "Retail Mode"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Access Scope
                  </p>
                  <p className="mt-0.5 text-xs font-semibold leading-relaxed text-slate-800">
                    {roleScopeDescription}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Store Subscription Plan (Administered by Super-Admin)
                    </p>
                    <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                      {resolvedPlan.name} (
                      {resolvedPlan.showSetupFee === true
                        ? `${formatInr(resolvedPlan.setupFeeInr ?? 1999)} setup + `
                        : ""}
                      {formatInr(resolvedPlan.priceInr)}{" "}
                      {resolvedPlan.billingCycle} • Physical QR Kit)
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      pharmacy.planStatus === "expired"
                        ? "bg-rose-100 text-rose-700"
                        : pharmacy.planStatus === "trial"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {pharmacy.planStatus || "active"}
                    {pharmacy.planValidUpto ? ` • ${pharmacy.planValidUpto}` : ""}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {PLAN_FEATURE_META.map((f) => {
                    const enabled = Boolean(
                      resolvedPlan.features[f.key] &&
                        pharmacy.planStatus !== "expired"
                    );
                    return (
                      <span
                        key={f.key}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          enabled
                            ? "bg-white text-emerald-800 ring-1 ring-emerald-200"
                            : "bg-slate-100 text-slate-400 line-through"
                        }`}
                      >
                        {enabled ? "✓" : "✕"} {f.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Your Role Permissions
                </h3>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {[
                    {
                      label: "Weekly Medicine Stock & Excel Upload",
                      allowed: true,
                    },
                    {
                      label: "Print & Download Counter QR Standee",
                      allowed: true,
                    },
                    {
                      label: "View Store Activity Log",
                      allowed: true,
                    },
                    {
                      label: "Edit Licences, Pharmacist & Documents",
                      allowed: canEditProfile,
                    },
                    {
                      label: "Custom Medicine Columns & Reminders",
                      allowed: canEditProfile,
                    },
                    {
                      label: "Manage Team Access (Add/Remove Users)",
                      allowed: canManageUsers,
                    },
                  ].map((perm) => (
                    <div
                      key={perm.label}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold ${
                        perm.allowed
                          ? "border-emerald-200 bg-emerald-50/70 text-emerald-900"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      {perm.allowed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span>{perm.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Self Profile & Password Update */}
            <form
              onSubmit={handleSaveMyAccount}
              className="space-y-3.5 rounded-xl border border-slate-200 border-t-2 border-t-slate-800 bg-white p-4 shadow-2xs lg:col-span-5"
            >
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-900">
                  Update My Profile &amp; Password
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Keep your display name and login password up to date.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Display Name
                </label>
                <input
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Your Full Name"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Login Email (Read-only)
                </label>
                <input
                  readOnly
                  value={currentUserEmail}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs text-slate-600"
                />
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-slate-800">
                  Change Password (Email OTP Required)
                </p>
                <div className="mt-2 space-y-2.5">
                  <div className="relative">
                    <input
                      type={showCurrentPassword ? "text" : "password"}
                      value={currentPasswordInput}
                      onChange={(e) => setCurrentPasswordInput(e.target.value)}
                      placeholder="Current password"
                      className="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-9 text-sm"
                    />
                    <button
                      type="button"
                      aria-label={
                        showCurrentPassword
                          ? "Hide current password"
                          : "Show current password"
                      }
                      onClick={() => setShowCurrentPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showCurrentPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showNewPassword ? "text" : "password"}
                      minLength={6}
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="w-full rounded-xl border border-slate-300 py-2 pl-3 pr-9 text-sm"
                    />
                    <button
                      type="button"
                      aria-label={
                        showNewPassword ? "Hide new password" : "Show new password"
                      }
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showNewPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>

                  <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-teal-900">
                        Verify via Email OTP
                      </span>
                      <button
                        type="button"
                        disabled={sendingOtp || otpCooldown > 0}
                        onClick={() => void handleSendPasswordOtp()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1 text-[11px] font-bold text-white transition hover:bg-teal-800 disabled:opacity-55"
                      >
                        {sendingOtp ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Mail className="h-3 w-3" />
                        )}
                        {otpCooldown > 0
                          ? `Resend (${otpCooldown}s)`
                          : otpSentTo
                            ? "Resend OTP"
                            : "Send OTP to Email"}
                      </button>
                    </div>
                    {otpSentTo && (
                      <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                        OTP sent to {otpSentTo} (valid for 10 min)
                      </p>
                    )}
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required={Boolean(newPasswordInput)}
                      value={passwordOtpInput}
                      onChange={(e) =>
                        setPasswordOtpInput(e.target.value.replace(/\D/g, ""))
                      }
                      placeholder="Enter 6-digit OTP from your email"
                      className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs tracking-widest focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingAccount}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingAccount ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save My Profile
              </button>
            </form>
            </div>
          </div>
        )}
        </div>
          </div>
        </main>
      </div>

      {editingMed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingMed.brandName}`}
        >
          <form
            onSubmit={handleSaveEditMedicine}
            className="animate-modal-pop max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Edit Medicine Details
                </h3>
                <p className="text-xs text-slate-500">
                  Update medicine fields, pricing, stock count &amp; compliance status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMed(null)}
                aria-label="Close edit medicine dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Brand Name *
                </label>
                <input
                  required
                  value={editForm.brandName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, brandName: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Generic Salt / Molecule
                </label>
                <input
                  value={editForm.genericSalt}
                  onChange={(e) =>
                    setEditForm({ ...editForm, genericSalt: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Manufacturer
                </label>
                <input
                  value={editForm.manufacturer}
                  onChange={(e) =>
                    setEditForm({ ...editForm, manufacturer: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Pack Size
                </label>
                <input
                  value={editForm.packSize}
                  onChange={(e) =>
                    setEditForm({ ...editForm, packSize: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Category
                </label>
                <input
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm({ ...editForm, category: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Stock Count (Qty)
                </label>
                <input
                  type="number"
                  min="0"
                  value={editForm.quantity}
                  onChange={(e) =>
                    setEditForm({ ...editForm, quantity: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  MRP (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editForm.mrp}
                  onChange={(e) =>
                    setEditForm({ ...editForm, mrp: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Stock Status
                </label>
                <select
                  value={editForm.stockStatus}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      stockStatus: e.target.value as MedicineDTO["stockStatus"],
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="IN_STOCK">In Stock</option>
                  <option value="LOW_STOCK">Low Stock</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                </select>
              </div>
              {isHospital && (
                <>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      PTR (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.ptr}
                      onChange={(e) =>
                        setEditForm({ ...editForm, ptr: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">
                      PTC (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={editForm.ptc}
                      onChange={(e) =>
                        setEditForm({ ...editForm, ptc: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}
              {(pharmacy.medicineFields || []).map((field) => (
                <div key={field.key}>
                  <label className="text-xs font-semibold text-slate-600">
                    {field.label}
                    {field.required ? " *" : ""}
                  </label>
                  <input
                    type={field.type}
                    required={field.required}
                    value={editForm.customFields[field.key] || ""}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        customFields: {
                          ...editForm.customFields,
                          [field.key]: e.target.value,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditingMed(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingEdit ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  BookmarkPlus,
  Building2,
  Check,
  CreditCard,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Inbox,
  Loader2,
  LogOut,
  Minus,
  Palette,
  PhoneCall,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type { ComplianceStatus } from "@/lib/tenant";
import type {
  OnboardingLeadDTO,
  PharmacyDTO,
  ReviewDTO,
  StoreType,
} from "@/types/pharmacy";
import { UP_DISTRICTS } from "@/lib/up-districts";
import {
  DEFAULT_PLANS,
  DEFAULT_PRICING_DISPLAY_SETTINGS,
  formatInr,
  PLAN_FEATURE_META,
  type PlanDTO,
  type PlanStatusKey,
  type PlanTierKey,
  type PricingDisplaySettingsDTO,
} from "@/lib/plans";
import { useToast } from "@/components/ToastProvider";
import {
  LAYOUT_VARIANTS,
  THEME_PRESETS,
  resolvePharmacyPalette,
  type LayoutVariantKey,
  type ThemePalette,
  type ThemePresetKey,
} from "@/lib/theme-presets";

export interface AdminPharmacyRow extends PharmacyDTO {
  medicineCount: number;
  compliance: ComplianceStatus;
  publicUrl: string;
}

export interface SavedPresetItem {
  _id: string;
  name: string;
  layoutVariant: LayoutVariantKey;
  palette: ThemePalette;
}

interface SuperAdminConsoleProps {
  initialPharmacies: AdminPharmacyRow[];
  initialPresets?: SavedPresetItem[];
  initialPlans?: PlanDTO[];
  initialPricingDisplaySettings?: PricingDisplaySettingsDTO;
  initialLeads?: OnboardingLeadDTO[];
  initialReviews?: ReviewDTO[];
}

export function SuperAdminConsole({
  initialPharmacies,
  initialPresets = [],
  initialPlans = DEFAULT_PLANS,
  initialPricingDisplaySettings = DEFAULT_PRICING_DISPLAY_SETTINGS,
  initialLeads = [],
  initialReviews = [],
}: SuperAdminConsoleProps) {
  const router = useRouter();
  const showToast = useToast();
  const [pharmacies, setPharmacies] =
    useState<AdminPharmacyRow[]>(initialPharmacies);
  const [plans, setPlans] = useState<PlanDTO[]>(initialPlans);
  const [leads, setLeads] = useState<OnboardingLeadDTO[]>(initialLeads);
  const [reviews, setReviews] = useState<ReviewDTO[]>(initialReviews);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<
    "all" | "pending" | "approved" | "hidden"
  >("all");
  const [reviewScopeFilter, setReviewScopeFilter] = useState<
    "all" | "platform" | "store"
  >("all");
  const [newReviewForm, setNewReviewForm] = useState({
    reviewerName: "",
    reviewerSubtitle: "",
    rating: 5,
    comment: "",
  });
  const [savingReview, setSavingReview] = useState(false);
  const [adminTab, setAdminTab] = useState<
    "stores" | "leads" | "plans" | "reviews"
  >("stores");
  const [storeSearch, setStoreSearch] = useState("");
  const [planEditRow, setPlanEditRow] = useState<AdminPharmacyRow | null>(null);
  const [storePlanForm, setStorePlanForm] = useState<{
    planTier: PlanTierKey;
    planStatus: PlanStatusKey;
    planValidUpto: string;
    planNotes: string;
  }>({
    planTier: "retail_basic",
    planStatus: "active",
    planValidUpto: "",
    planNotes: "",
  });
  const [savingStorePlan, setSavingStorePlan] = useState(false);
  const [savingPlanTier, setSavingPlanTier] = useState<PlanTierKey | null>(null);
  const [hoveredTableCol, setHoveredTableCol] = useState<PlanTierKey | null>(
    null
  );
  const [displaySettings, setDisplaySettings] =
    useState<PricingDisplaySettingsDTO>(initialPricingDisplaySettings);
  const [savingDisplaySettings, setSavingDisplaySettings] = useState(false);
  const [newCoreRowLabel, setNewCoreRowLabel] = useState("");
  const [trialResultBanner, setTrialResultBanner] = useState<{
    name: string;
    slug: string;
    publicUrl: string;
    email: string;
    password: string;
  } | null>(null);
  const [savedPresets, setSavedPresets] =
    useState<SavedPresetItem[]>(initialPresets);
  const [newPresetName, setNewPresetName] = useState("");
  const [savingPreset, setSavingPreset] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [runningCron, setRunningCron] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingTypeSwitch, setPendingTypeSwitch] = useState<{
    row: AdminPharmacyRow;
    nextType: StoreType;
  } | null>(null);
  const [switchingType, setSwitchingType] = useState(false);
  const [themeEditRow, setThemeEditRow] = useState<AdminPharmacyRow | null>(null);
  const [themeForm, setThemeForm] = useState<{
    themePreset: ThemePresetKey;
    layoutVariant: LayoutVariantKey;
    customPalette: ThemePalette;
  }>({
    themePreset: "lime",
    layoutVariant: "modern-cards",
    customPalette: { ...THEME_PRESETS.lime.palette },
  });
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeError, setThemeError] = useState("");
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    slugAffixMode: "suffix" as "prefix" | "suffix",
    slugAffixValue: "medical",
    storeType: "retail" as StoreType,
    planTier: "retail_basic" as PlanTierKey,
    planStatus: "active" as PlanStatusKey,
    planValidUpto: "31-Dec-2027",
    seedSampleTrial: false,
    leadId: "",
    themePreset: "lime" as ThemePresetKey,
    layoutVariant: "modern-cards" as LayoutVariantKey,
    customPalette: { ...THEME_PRESETS.lime.palette } as ThemePalette,
    proprietorName: "",
    district: "Lucknow",
    address: "",
    phone: "",
    ownerEmail: "",
    ownerPassword: "",
    licenceNumber: "",
    licenceValidUpto: "31-Dec-2030",
    pharmacistName: "",
    uppcRegNumber: "",
  });

  useEffect(() => {
    if (!trialResultBanner) return;
    const t = window.setTimeout(() => setTrialResultBanner(null), 5000);
    return () => window.clearTimeout(t);
  }, [trialResultBanner]);

  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(() => setMessage(""), 5000);
    return () => window.clearTimeout(t);
  }, [message]);

  const normalizeSlugPart = (raw: string) =>
    raw
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

  const baseSlug = normalizeSlugPart(form.slug);
  const affixSlug = normalizeSlugPart(form.slugAffixValue);
  const effectiveSlug = !baseSlug
    ? ""
    : form.slugAffixMode === "prefix" && affixSlug
      ? baseSlug.startsWith(`${affixSlug}-`)
        ? baseSlug
        : `${affixSlug}-${baseSlug}`
      : form.slugAffixMode === "suffix" && affixSlug
        ? baseSlug.endsWith(`-${affixSlug}`)
          ? baseSlug
          : `${baseSlug}-${affixSlug}`
        : baseSlug;

  const previewRootDomain = (
    process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost:3000"
  )
    .toLowerCase()
    .trim();
  const previewProtocol =
    previewRootDomain.startsWith("localhost") ||
    previewRootDomain.startsWith("127.0.0.1")
      ? "http"
      : "https";

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const reloadPharmacies = async () => {
    const res = await fetch("/api/admin/pharmacies");
    if (res.ok) {
      const data = await res.json();
      setPharmacies(data.pharmacies || []);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setMessage("");
    try {
      const payload = {
        name: form.name,
        slug: effectiveSlug,
        storeType: form.storeType,
        planTier: form.planTier,
        planStatus: form.planStatus,
        planValidUpto: form.planValidUpto,
        seedSampleTrial: form.seedSampleTrial,
        leadId: form.leadId || undefined,
        themePreset: form.themePreset,
        layoutVariant: form.layoutVariant,
        themeColor:
          form.themePreset === "custom"
            ? form.customPalette.heroFrom
            : THEME_PRESETS[form.themePreset].palette.heroFrom,
        customPalette:
          form.themePreset === "custom" ? form.customPalette : undefined,
        proprietorName: form.proprietorName,
        district: form.district,
        address: form.address,
        phone: form.phone,
        ownerEmail: form.ownerEmail,
        ownerPassword: form.ownerPassword,
        licences: form.licenceNumber
          ? [
              {
                formType: "Form 20",
                licenceNumber: form.licenceNumber,
                validFrom: "",
                validUpto: form.licenceValidUpto,
              },
            ]
          : [],
        pharmacists: form.pharmacistName
          ? [
              {
                fullName: form.pharmacistName,
                qualification: "D.Pharm",
                uppcRegNumber: form.uppcRegNumber || "UPPC-PENDING",
                dutyTimings: "09:00 AM - 09:00 PM",
                isOnDuty: true,
                photoUrl: "",
              },
            ]
          : [],
      };

      const res = await fetch("/api/admin/pharmacies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const err = data.error || "Could not create pharmacy.";
        setMessage(err);
        showToast.error(err);
        return;
      }
      setShowCreate(false);
      if (form.leadId) {
        setLeads((prev) =>
          prev.map((l) =>
            l._id === form.leadId
              ? {
                  ...l,
                  status:
                    form.planStatus === "trial" ? "trial_launched" : "onboarded",
                  linkedPharmacySlug: data.pharmacy.slug,
                }
              : l
          )
        );
      }
      if (form.seedSampleTrial) {
        setTrialResultBanner({
          name: data.pharmacy.name,
          slug: data.pharmacy.slug,
          publicUrl: data.pharmacy.publicUrl || `/p/${data.pharmacy.slug}`,
          email: form.ownerEmail,
          password: form.ownerPassword,
        });
      }
      const okMsg = data.welcomeEmailSent
        ? `Created ${data.pharmacy.name} (${data.pharmacy.storeType} mode). Welcome credentials email sent to ${form.ownerEmail}.`
        : `Created ${data.pharmacy.name} (${data.pharmacy.storeType} mode). Owner can log in now.`;
      setForm({
        name: "",
        slug: "",
        slugAffixMode: "suffix",
        slugAffixValue: "medical",
        storeType: "retail",
        planTier: "retail_basic",
        planStatus: "active",
        planValidUpto: "31-Dec-2027",
        seedSampleTrial: false,
        leadId: "",
        themePreset: "lime",
        layoutVariant: "modern-cards",
        customPalette: { ...THEME_PRESETS.lime.palette },
        proprietorName: "",
        district: "Lucknow",
        address: "",
        phone: "",
        ownerEmail: "",
        ownerPassword: "",
        licenceNumber: "",
        licenceValidUpto: "31-Dec-2030",
        pharmacistName: "",
        uppcRegNumber: "",
      });
      setMessage(okMsg);
      showToast.success(okMsg);
      await reloadPharmacies();
    } finally {
      setCreating(false);
    }
  };

  const handleToggleType = (row: AdminPharmacyRow) => {
    const nextType: StoreType =
      row.storeType === "hospital" ? "retail" : "hospital";
    setPendingTypeSwitch({ row, nextType });
  };

  const confirmToggleType = async () => {
    if (!pendingTypeSwitch) return;
    const { row, nextType } = pendingTypeSwitch;
    setSwitchingType(true);
    try {
      const res = await fetch(`/api/admin/pharmacies/${row._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeType: nextType }),
      });
      if (res.ok) {
        setPharmacies((prev) =>
          prev.map((p) =>
            p._id === row._id ? { ...p, storeType: nextType } : p
          )
        );
        const okMsg = `Switched ${row.name} to ${nextType.toUpperCase()} mode.`;
        setMessage(okMsg);
        showToast.success(okMsg);
        setPendingTypeSwitch(null);
      } else {
        const errMsg = `Failed to switch ${row.name} mode.`;
        setMessage(errMsg);
        showToast.error(errMsg);
      }
    } finally {
      setSwitchingType(false);
    }
  };

  const handleUpdateDomain = async (row: AdminPharmacyRow) => {
    const nextDomain = window.prompt(
      `Enter custom domain for ${row.name} (leave empty to clear):`,
      row.customDomain || ""
    );
    if (nextDomain === null) return;
    const res = await fetch(`/api/admin/pharmacies/${row._id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ customDomain: nextDomain }),
    });
    if (res.ok) {
      await reloadPharmacies();
      const okMsg = `Updated domain settings for ${row.name}.`;
      setMessage(okMsg);
      showToast.success(okMsg);
    } else {
      showToast.error(`Could not update domain for ${row.name}.`);
    }
  };

  const handleDelete = async (row: AdminPharmacyRow) => {
    if (!window.confirm(`Delete ${row.name} and all its medicines/users?`)) {
      return;
    }
    const res = await fetch(`/api/admin/pharmacies/${row._id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setPharmacies((prev) => prev.filter((p) => p._id !== row._id));
      const okMsg = `Deleted ${row.name}.`;
      setMessage(okMsg);
      showToast.info(okMsg);
    } else {
      showToast.error(`Failed to delete ${row.name}.`);
    }
  };

  const handleRunReminders = async () => {
    setRunningCron(true);
    setMessage("");
    try {
      const res = await fetch("/api/cron/weekly-reminders", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        const err = data.error || "Reminder run failed.";
        setMessage(err);
        showToast.error(err);
        return;
      }
      const okMsg = `Processed ${data.processed} due/overdue pharmacies across VAPID Push, Email & WhatsApp.`;
      setMessage(okMsg);
      showToast.success(okMsg);
    } finally {
      setRunningCron(false);
    }
  };

  const openThemeEditor = (row: AdminPharmacyRow) => {
    const resolved = resolvePharmacyPalette({
      themePreset: row.themePreset,
      themeColor: row.themeColor,
      customPalette: row.customPalette,
    });
    setThemeForm({
      themePreset: (row.themePreset as ThemePresetKey) || "lime",
      layoutVariant: (row.layoutVariant as LayoutVariantKey) || "modern-cards",
      customPalette: resolved,
    });
    setThemeError("");
    setNewPresetName("");
    setThemeEditRow(row);
  };

  const handleSaveCustomPreset = async () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) {
      const err = "Enter a preset name before saving.";
      setThemeError(err);
      showToast.warning(err);
      return;
    }
    setSavingPreset(true);
    setThemeError("");
    try {
      const res = await fetch("/api/admin/presets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          layoutVariant: themeForm.layoutVariant,
          palette: themeForm.customPalette,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const err = data.error || "Could not save custom preset.";
        setThemeError(err);
        showToast.error(err);
        return;
      }
      if (data.preset) {
        setSavedPresets((prev) => [data.preset, ...prev]);
      }
      setNewPresetName("");
      const okMsg = `Saved custom preset "${trimmed}".`;
      setMessage(okMsg);
      showToast.success(okMsg);
    } catch {
      const err = "Network error while saving custom preset.";
      setThemeError(err);
      showToast.error(err);
    } finally {
      setSavingPreset(false);
    }
  };

  const handleDeleteSavedPreset = async (id: string) => {
    const res = await fetch(`/api/admin/presets/${id}`, { method: "DELETE" });
    if (res.ok) {
      setSavedPresets((prev) => prev.filter((item) => item._id !== id));
      showToast.info("Custom preset deleted.");
    } else {
      showToast.error("Could not delete custom preset.");
    }
  };

  const buildPreviewPageUrl = () => {
    if (!themeEditRow) return "/";
    const params = new URLSearchParams({
      previewTheme: themeForm.themePreset,
      previewLayout: themeForm.layoutVariant,
    });
    if (themeForm.themePreset === "custom") {
      params.set("previewPalette", JSON.stringify(themeForm.customPalette));
    }
    return `/p/${themeEditRow.slug}?${params.toString()}`;
  };

  const handleSaveTheme = async (openSiteAfter = false) => {
    if (!themeEditRow) return;
    const targetSlug = themeEditRow.slug;
    const targetName = themeEditRow.name;
    setSavingTheme(true);
    setThemeError("");
    setMessage("");
    try {
      const activePalette =
        themeForm.themePreset === "custom"
          ? themeForm.customPalette
          : THEME_PRESETS[themeForm.themePreset].palette;
      const res = await fetch(`/api/admin/pharmacies/${themeEditRow._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themePreset: themeForm.themePreset,
          layoutVariant: themeForm.layoutVariant,
          themeColor: activePalette.heroFrom,
          customPalette:
            themeForm.themePreset === "custom"
              ? themeForm.customPalette
              : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const err = data.error || "Could not save theme & layout.";
        setThemeError(err);
        setMessage(err);
        showToast.error(err);
        return;
      }
      if (data.pharmacy) {
        setPharmacies((prev) =>
          prev.map((item) =>
            item._id === themeEditRow._id
              ? { ...item, ...data.pharmacy }
              : item
          )
        );
      }
      await reloadPharmacies();
      router.refresh();
      const okMsg = `Updated theme & layout for ${targetName} (${themeForm.themePreset} / ${themeForm.layoutVariant}).`;
      setMessage(okMsg);
      showToast.success(okMsg);
      setThemeEditRow(null);
      if (openSiteAfter) {
        window.open(`/p/${targetSlug}`, "_blank", "noopener,noreferrer");
      }
    } catch {
      const err = "Network error while saving theme & layout.";
      setThemeError(err);
      showToast.error(err);
    } finally {
      setSavingTheme(false);
    }
  };

  const openStorePlanModal = (row: AdminPharmacyRow) => {
    setStorePlanForm({
      planTier: row.planTier || "retail_basic",
      planStatus: row.planStatus || "active",
      planValidUpto: row.planValidUpto || "",
      planNotes: row.planNotes || "",
    });
    setPlanEditRow(row);
  };

  const handleSaveStorePlan = async () => {
    if (!planEditRow) return;
    setSavingStorePlan(true);
    try {
      const res = await fetch(`/api/admin/pharmacies/${planEditRow._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(storePlanForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast.error(data.error || "Could not update store plan.");
        return;
      }
      if (data.pharmacy) {
        setPharmacies((prev) =>
          prev.map((item) =>
            item._id === planEditRow._id ? { ...item, ...data.pharmacy } : item
          )
        );
      }
      await reloadPharmacies();
      router.refresh();
      showToast.success(`Updated plan for ${planEditRow.name}.`);
      setPlanEditRow(null);
    } finally {
      setSavingStorePlan(false);
    }
  };

  const updatePlanLocal = (
    tier: PlanTierKey,
    updater: (current: PlanDTO) => PlanDTO
  ) => {
    setPlans((prev) => prev.map((p) => (p.tier === tier ? updater(p) : p)));
  };

  const handleSaveSinglePlan = async (plan: PlanDTO) => {
    setSavingPlanTier(plan.tier);
    try {
      const res = await fetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plan),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast.error(data.error || "Could not save plan configuration.");
        return;
      }
      if (Array.isArray(data.plans)) {
        setPlans(data.plans);
      }
      if (data.displaySettings) {
        setDisplaySettings(data.displaySettings);
      }
      router.refresh();
      showToast.success(
        `Saved "${plan.name}" (${displaySettings.showSetupCharges === true && plan.showSetupFee === true ? `${formatInr(plan.setupFeeInr ?? 1999)} setup + ` : ""}${formatInr(plan.priceInr)} ${plan.billingCycle}).`
      );
    } finally {
      setSavingPlanTier(null);
    }
  };

  const handleSaveAllPlansAndTable = async () => {
    setSavingDisplaySettings(true);
    try {
      let latestPlans = plans;
      let latestDisplay = displaySettings;

      for (const pl of plans) {
        const res = await fetch("/api/admin/plans", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pl),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast.error(data.error || `Could not save ${pl.name}.`);
          return;
        }
        if (Array.isArray(data.plans)) latestPlans = data.plans;
      }

      const dsRes = await fetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displaySettings }),
      });
      const dsData = await dsRes.json();
      if (!dsRes.ok) {
        showToast.error(dsData.error || "Could not save comparison table settings.");
        return;
      }
      if (Array.isArray(dsData.plans)) latestPlans = dsData.plans;
      if (dsData.displaySettings) latestDisplay = dsData.displaySettings;

      setPlans(latestPlans);
      setDisplaySettings(latestDisplay);
      router.refresh();
      showToast.success("Saved all pricing cards & comparison table changes.");
    } finally {
      setSavingDisplaySettings(false);
    }
  };

  const handleUpdateLeadStatus = async (
    leadId: string,
    status: OnboardingLeadDTO["status"]
  ) => {
    const res = await fetch(`/api/leads/${leadId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) => (l._id === leadId ? { ...l, status } : l))
      );
      showToast.success(`Marked inquiry as ${status.replace("_", " ")}.`);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    const res = await fetch(`/api/leads/${leadId}`, { method: "DELETE" });
    if (res.ok) {
      setLeads((prev) => prev.filter((l) => l._id !== leadId));
      showToast.info("Removed inquiry.");
    }
  };

  const handleLaunchTrialFromLead = async (lead: OnboardingLeadDTO) => {
    const baseSlug = lead.storeName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24);
    const randomSuffix = lead._id.slice(-4).toLowerCase();
    const slug = `${baseSlug || "store"}-trial-${randomSuffix}`;
    const email =
      lead.email || `${slug.replace(/[^a-z0-9]/g, "")}@trial-store.in`;
    const password = `Trial@${randomSuffix}9`;

    setMessage("");
    const res = await fetch("/api/admin/pharmacies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: lead.storeName,
        slug,
        storeType: lead.storeType,
        planTier: lead.plan,
        planStatus: "trial",
        planValidUpto: "7-Day Trial",
        seedSampleTrial: true,
        leadId: lead._id,
        proprietorName: lead.contactName,
        district: lead.district,
        address: `${lead.district}, Uttar Pradesh`,
        phone: lead.phone,
        ownerEmail: email,
        ownerPassword: password,
        themePreset: lead.storeType === "hospital" ? "clinical-blue" : "lime",
        layoutVariant:
          lead.storeType === "hospital" ? "clinical-table" : "modern-cards",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const err = data.error || "Failed to launch trial subdomain.";
      setMessage(err);
      showToast.error(err);
      return;
    }

    setLeads((prev) =>
      prev.map((l) =>
        l._id === lead._id
          ? {
              ...l,
              status: "trial_launched",
              linkedPharmacySlug: data.pharmacy.slug,
            }
          : l
      )
    );
    setTrialResultBanner({
      name: data.pharmacy.name,
      slug: data.pharmacy.slug,
      publicUrl: data.pharmacy.publicUrl || `/p/${data.pharmacy.slug}`,
      email,
      password,
    });
    await reloadPharmacies();
    showToast.success(
      data.welcomeEmailSent
        ? `Live trial subdomain launched (/p/${data.pharmacy.slug}) & credentials sent to ${email}.`
        : `Live trial subdomain launched: /p/${data.pharmacy.slug}`
    );
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-slate-50 text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        {/* Flush Attached Left Sidebar (Right Border Only on Desktop) */}
        <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:h-screen lg:w-56 lg:border-b-0 lg:border-r">
          <div className="custom-scrollbar flex h-full flex-col overflow-y-auto p-3">
            <nav aria-label="Super-Admin navigation">
              <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Platform Controls
              </p>
              <div className="grid grid-cols-2 gap-1 sm:grid-cols-4 lg:flex lg:flex-col lg:gap-0.5">
                <button
                  type="button"
                  onClick={() => setAdminTab("stores")}
                  aria-current={adminTab === "stores" ? "page" : undefined}
                  className={`inline-flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    adminTab === "stores"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Pharmacies</span>
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      adminTab === "stores"
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {pharmacies.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdminTab("leads")}
                  aria-current={adminTab === "leads" ? "page" : undefined}
                  className={`inline-flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    adminTab === "leads"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Inbox className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Requests</span>
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      adminTab === "leads"
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {leads.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdminTab("plans")}
                  aria-current={adminTab === "plans" ? "page" : undefined}
                  className={`inline-flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    adminTab === "plans"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <CreditCard className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Plans &amp; Pricing</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAdminTab("reviews")}
                  aria-current={adminTab === "reviews" ? "page" : undefined}
                  className={`inline-flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition ${
                    adminTab === "reviews"
                      ? "bg-teal-700 text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Star className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Reviews</span>
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      adminTab === "reviews"
                        ? "bg-white/20 text-white"
                        : reviews.some((r) => r.status === "pending")
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {reviews.length}
                  </span>
                </button>
              </div>
            </nav>

            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 lg:mt-auto lg:pt-3">
              <p className="px-2 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Actions &amp; Links
              </p>
              <button
                type="button"
                onClick={() => {
                  setAdminTab("stores");
                  setShowCreate(!showCreate);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-[11px] font-bold text-white hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                New Store
              </button>
              <button
                type="button"
                onClick={handleRunReminders}
                disabled={runningCron}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900 hover:bg-amber-100"
              >
                {runningCron ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <BellRing className="h-3.5 w-3.5" />
                )}
                Send Reminders
              </button>
              <Link
                href="/"
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-teal-700" />
                Back to Website
              </Link>
              <Link
                href="/"
                target="_blank"
                className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-50"
              >
                <ExternalLink className="h-3.5 w-3.5 text-teal-700" />
                Public Portal
              </Link>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-5">
          <div className="mx-auto max-w-6xl space-y-4">
            {/* Compact Header */}
            <header className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-2xs sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-teal-700">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      Super-Admin Console
                    </span>
                  </div>
                  <h1 className="mt-0.5 truncate text-base font-extrabold text-slate-900 sm:text-lg">
                    UP FSDA Multi-Tenant Pharmacy Manager
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              </div>
            </header>
            {/* Overview KPI Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="hover-card-lift rounded-xl border border-slate-200 bg-white p-3 shadow-2xs hover:border-teal-300 hover:shadow-md">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Total Stores
                </p>
                <p className="mt-0.5 text-xl font-black text-slate-900">
                  {pharmacies.length}
                </p>
              </div>
              <div className="hover-card-lift rounded-xl border border-slate-200 bg-white p-3 shadow-2xs hover:border-blue-300 hover:shadow-md">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Hospital Mode
                </p>
                <p className="mt-0.5 text-xl font-black text-blue-700">
                  {pharmacies.filter((p) => p.storeType === "hospital").length}
                </p>
              </div>
              <div className="hover-card-lift rounded-xl border border-slate-200 bg-white p-3 shadow-2xs hover:border-amber-300 hover:shadow-md">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Due / Overdue
                </p>
                <p className="mt-0.5 text-xl font-black text-amber-700">
                  {
                    pharmacies.filter((p) => p.compliance.state !== "compliant")
                      .length
                  }
                </p>
              </div>
              <div className="hover-card-lift rounded-xl border border-slate-200 bg-white p-3 shadow-2xs hover:border-teal-300 hover:shadow-md">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  New Requests
                </p>
                <p className="mt-0.5 text-xl font-black text-teal-700">
                  {leads.filter((l) => l.status === "new").length}
                </p>
              </div>
            </div>

        {trialResultBanner && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 shadow-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold">
                  Live Trial Subdomain Provisioned: {trialResultBanner.name}
                </p>
                <p className="mt-1">
                  Preview Link:{" "}
                  <Link
                    href={`/p/${trialResultBanner.slug}`}
                    target="_blank"
                    className="font-mono font-bold underline"
                  >
                    /p/{trialResultBanner.slug}
                  </Link>{" "}
                  • Subdomain:{" "}
                  <strong className="font-mono">
                    {trialResultBanner.publicUrl}
                  </strong>
                </p>
                <p className="mt-1 font-mono">
                  Owner Demo Login: <strong>{trialResultBanner.email}</strong>{" "}
                  | Password: <strong>{trialResultBanner.password}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrialResultBanner(null)}
                className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {message && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-900">
            {message}
          </div>
        )}

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">
              Onboard Standalone Pharmacy / Hospital
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Each licensed store gets its own independent subdomain (with your store slug on either the prefix or suffix side), public page, QR standee, and owner dashboard.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <input
                required
                placeholder="Pharmacy / Hospital Name *"
                value={form.name}
                onChange={(e) => {
                  const name = e.target.value;
                  const autoSlug = name
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-|-$/g, "");
                  setForm({ ...form, name, slug: form.slug || autoSlug });
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Subdomain Base Slug (e.g. krishna) *"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm sm:col-span-2"
              />
              <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3 sm:col-span-3">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700">
                      Subdomain Position:
                    </label>
                    <select
                      value={form.slugAffixMode}
                      onChange={(e) => {
                        const mode = e.target.value as "prefix" | "suffix";
                        setForm({
                          ...form,
                          slugAffixMode: mode,
                          slugAffixValue:
                            mode === "prefix"
                              ? form.slugAffixValue &&
                                ["rx", "my", "med", "trial"].includes(
                                  form.slugAffixValue
                                )
                                ? form.slugAffixValue
                                : "rx"
                              : form.slugAffixValue &&
                                  [
                                    "medical",
                                    "pharmacy",
                                    "store",
                                    "hospital",
                                    "trial",
                                  ].includes(form.slugAffixValue)
                                ? form.slugAffixValue
                                : "medical",
                        });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                    >
                      <option value="suffix">
                        Slug on Prefix Side (slug-suffix, e.g. krishna-medical)
                      </option>
                      <option value="prefix">
                        Slug on Suffix Side (prefix-slug, e.g. rx-krishna)
                      </option>
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      required
                      placeholder={
                        form.slugAffixMode === "prefix"
                          ? "Prefix word (e.g. rx, my, med) *"
                          : "Suffix word (e.g. medical, pharmacy) *"
                      }
                      value={form.slugAffixValue}
                      onChange={(e) =>
                        setForm({ ...form, slugAffixValue: e.target.value })
                      }
                      className="w-48 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                    <div className="flex flex-wrap gap-1">
                      {(form.slugAffixMode === "prefix"
                        ? ["rx", "my", "med", "trial"]
                        : ["medical", "pharmacy", "store", "hospital", "trial"]
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setForm({ ...form, slugAffixValue: preset })
                          }
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                            affixSlug === preset
                              ? "bg-teal-700 text-white"
                              : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {form.slugAffixMode === "prefix"
                            ? `${preset}-`
                            : `-${preset}`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/80 pt-2 text-xs">
                  <span className="font-semibold text-slate-600">
                    Slug Preview:{" "}
                    <strong className="font-mono text-slate-900">
                      {effectiveSlug || "your-slug"}
                    </strong>
                  </span>
                  <span className="font-semibold text-slate-600">
                    Subdomain:{" "}
                    <strong className="font-mono text-teal-800">
                      {previewProtocol}://{effectiveSlug || "your-slug"}.
                      {previewRootDomain}
                    </strong>
                  </span>
                  <span className="font-semibold text-slate-600">
                    Path:{" "}
                    <strong className="font-mono text-slate-800">
                      /p/{effectiveSlug || "your-slug"}
                    </strong>
                  </span>
                </div>
              </div>
              <select
                value={form.storeType}
                onChange={(e) =>
                  setForm({ ...form, storeType: e.target.value as StoreType })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="retail">Retail Medical Store Mode</option>
                <option value="hospital">
                  Hospital Pharmacy Mode (PTR / PTC / MRP)
                </option>
              </select>
              <select
                value={form.planTier}
                onChange={(e) =>
                  setForm({ ...form, planTier: e.target.value as PlanTierKey })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                {plans.map((pl) => (
                  <option key={pl.tier} value={pl.tier}>
                    Plan: {pl.name} ({displaySettings.showSetupCharges === true && pl.showSetupFee === true ? `${formatInr(pl.setupFeeInr ?? 1999)} setup + ` : ""}{formatInr(pl.priceInr)}/{pl.billingCycle})
                  </option>
                ))}
              </select>
              <select
                value={form.planStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    planStatus: e.target.value as PlanStatusKey,
                  })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="active">Plan Status: Active (Paid)</option>
                <option value="trial">Plan Status: Trial Subdomain</option>
                <option value="expired">Plan Status: Expired</option>
              </select>
              <input
                placeholder="Valid Upto (e.g. 31-Dec-2027 or 7-Day Trial)"
                value={form.planValidUpto}
                onChange={(e) =>
                  setForm({ ...form, planValidUpto: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.seedSampleTrial}
                  onChange={(e) =>
                    setForm({ ...form, seedSampleTrial: e.target.checked })
                  }
                />
                Seed sample medicines, licence &amp; pharmacist (for instant trial subdomain preview)
              </label>
              <select
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                {UP_DISTRICTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Proprietor Name *"
                value={form.proprietorName}
                onChange={(e) =>
                  setForm({ ...form, proprietorName: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                placeholder="Licensed Address *"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                required
                placeholder="Phone / WhatsApp *"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Form 20 Licence No."
                value={form.licenceNumber}
                onChange={(e) =>
                  setForm({ ...form, licenceNumber: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Pharmacist Full Name"
                value={form.pharmacistName}
                onChange={(e) =>
                  setForm({ ...form, pharmacistName: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="UPPC Registration No."
                value={form.uppcRegNumber}
                onChange={(e) =>
                  setForm({ ...form, uppcRegNumber: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Owner Login Email *"
                value={form.ownerEmail}
                onChange={(e) =>
                  setForm({ ...form, ownerEmail: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="relative">
                <input
                  required
                  type={showOwnerPassword ? "text" : "password"}
                  placeholder="Owner Password *"
                  value={form.ownerPassword}
                  onChange={(e) =>
                    setForm({ ...form, ownerPassword: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-9 text-sm"
                />
                <button
                  type="button"
                  aria-label={
                    showOwnerPassword ? "Hide password" : "Show password"
                  }
                  onClick={() => setShowOwnerPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                >
                  {showOwnerPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <select
                value={form.themePreset}
                onChange={(e) => {
                  const key = e.target.value as ThemePresetKey;
                  setForm({
                    ...form,
                    themePreset: key,
                    customPalette:
                      key === "custom"
                        ? form.customPalette
                        : { ...THEME_PRESETS[key].palette },
                  });
                }}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                {Object.entries(THEME_PRESETS).map(([key, item]) => (
                  <option key={key} value={key}>
                    Theme: {item.label}
                  </option>
                ))}
                <option value="custom">Theme: Custom Color Palette</option>
              </select>
              <select
                value={form.layoutVariant}
                onChange={(e) =>
                  setForm({
                    ...form,
                    layoutVariant: e.target.value as LayoutVariantKey,
                  })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold sm:col-span-2"
              >
                {LAYOUT_VARIANTS.map((v) => (
                  <option key={v.key} value={v.key}>
                    Layout: {v.label} — {v.description}
                  </option>
                ))}
              </select>
            </div>

            {form.themePreset === "custom" && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs font-bold text-slate-700">
                  Custom Color Palette (Super-Admin Only)
                </p>
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                  {(
                    [
                      ["heroFrom", "Hero Start"],
                      ["heroTo", "Hero End"],
                      ["heroText", "Hero Text"],
                      ["darkAccent", "Dark Accent"],
                      ["softBg", "Soft Tint Bg"],
                      ["softBorder", "Soft Border"],
                      ["badgeText", "Badge Text"],
                    ] as [keyof ThemePalette, string][]
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex flex-col gap-1 text-[11px] font-semibold text-slate-600"
                    >
                      <span>{label}</span>
                      <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
                        <input
                          type="color"
                          value={form.customPalette[field]}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              customPalette: {
                                ...form.customPalette,
                                [field]: e.target.value,
                              },
                            })
                          }
                          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px] text-slate-700">
                          {form.customPalette[field]}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creating}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800"
              >
                {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                Create Pharmacy & Owner Account
              </button>
            </div>
          </form>
        )}

        {/* Pharmacies Table */}
        {adminTab === "stores" && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Registered Pharmacies &amp; Hospitals
              </h2>
              <p className="text-xs text-slate-500">
                Manage store mode, active plan, custom domain, and theme/layout.
              </p>
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                placeholder="Search store, slug, district..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-800 focus:border-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="py-3 pr-3">Pharmacy</th>
                <th className="py-3 pr-3">Mode</th>
                <th className="py-3 pr-3">Plan &amp; Status</th>
                <th className="py-3 pr-3">Theme &amp; Layout</th>
                <th className="py-3 pr-3">Subdomain / Domain</th>
                <th className="py-3 pr-3">Compliance</th>
                <th className="py-3 pr-3 text-right">Meds</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pharmacies
                .filter((p) => {
                  const q = storeSearch.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    p.name.toLowerCase().includes(q) ||
                    p.slug.toLowerCase().includes(q) ||
                    p.district.toLowerCase().includes(q) ||
                    p.email.toLowerCase().includes(q) ||
                    (p.customDomain || "").toLowerCase().includes(q)
                  );
                })
                .map((p) => (
                <tr key={p._id} className="hover:bg-slate-50/80">
                  <td className="py-3 pr-3">
                    <div className="font-bold text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      {p.district} • {p.email}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => handleToggleType(p)}
                      title="Click to switch between Retail and Hospital mode"
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                        p.storeType === "hospital"
                          ? "bg-blue-50 text-blue-800 ring-1 ring-blue-200"
                          : "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                      }`}
                    >
                      <Building2 className="h-3 w-3" />
                      {p.storeType === "hospital" ? "Hospital" : "Retail"}
                      <RefreshCw className="ml-1 h-3 w-3 opacity-60" />
                    </button>
                  </td>
                  <td className="py-3 pr-3">
                    {(() => {
                      const pl =
                        plans.find((x) => x.tier === p.planTier) || plans[0];
                      const statusTone =
                        p.planStatus === "expired"
                          ? "bg-rose-50 text-rose-700"
                          : p.planStatus === "trial"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-emerald-50 text-emerald-700";
                      return (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Crown className="h-3.5 w-3.5 text-amber-600" />
                            <span className="text-xs font-bold text-slate-900">
                              {pl?.name || "Retail Basic"}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${statusTone}`}
                            >
                              {p.planStatus || "active"}
                            </span>
                            {p.planValidUpto && (
                              <span className="text-[10px] text-slate-500">
                                {p.planValidUpto}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => openStorePlanModal(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                          >
                            <CreditCard className="h-3 w-3" />
                            Manage Plan
                          </button>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-3 pr-3">
                    {(() => {
                      const pal = resolvePharmacyPalette({
                        themePreset: p.themePreset,
                        themeColor: p.themeColor,
                        customPalette: p.customPalette,
                      });
                      return (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="inline-block h-3.5 w-3.5 rounded-full border border-slate-300"
                              style={{ backgroundColor: pal.heroFrom }}
                            />
                            <span
                              className="inline-block h-3.5 w-3.5 rounded-full border border-slate-300"
                              style={{ backgroundColor: pal.darkAccent }}
                            />
                            <span className="text-xs font-semibold capitalize text-slate-800">
                              {(p.themePreset || "lime").replace("-", " ")}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {LAYOUT_VARIANTS.find(
                              (v) => v.key === (p.layoutVariant || "modern-cards")
                            )?.label || "Modern Cards"}
                          </div>
                          <button
                            type="button"
                            onClick={() => openThemeEditor(p)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                          >
                            <Palette className="h-3 w-3" />
                            Customize
                          </button>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-3 pr-3 font-mono text-xs">
                    <div>sub: {p.slug}</div>
                    {p.customDomain ? (
                      <div className="text-teal-700">{p.customDomain}</div>
                    ) : (
                      <div className="text-slate-400">no custom domain</div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleUpdateDomain(p)}
                      className="mt-1 inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-slate-600 hover:text-teal-700"
                    >
                      <Globe className="h-3 w-3" /> Set Custom Domain
                    </button>
                  </td>
                  <td className="py-3 pr-3 text-xs">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        p.compliance.state === "compliant"
                          ? "bg-emerald-50 text-emerald-700"
                          : p.compliance.state === "due_soon"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {p.compliance.state.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-right font-mono font-semibold">
                    {p.medicineCount}
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/p/${p.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Site <ExternalLink className="h-3 w-3" />
                      </Link>
                      <Link
                        href={`/p/${p.slug}/dashboard`}
                        className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        Dashboard
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {pharmacies.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No pharmacies yet. Click &ldquo;New Pharmacy / Hospital&rdquo;
                    or run <code>npm run seed</code>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>
        </div>
        )}

        {/* Preview & Onboarding Requests Tab */}
        {adminTab === "leads" && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Preview &amp; Onboarding Requests
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Trial subdomains are private and only launched by Super-Admin
                after contacting the pharmacy owner.
              </p>
            </div>

            {leads.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No preview or onboarding inquiries submitted yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {leads.map((lead) => {
                  const requestedPlan =
                    plans.find((pl) => pl.tier === lead.plan) || plans[0];
                  return (
                    <div
                      key={lead._id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {lead.storeName}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-700">
                            {lead.storeType}
                          </span>
                          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-bold text-teal-800">
                            {requestedPlan?.name} ({displaySettings.showSetupCharges === true && requestedPlan?.showSetupFee === true ? `${formatInr(requestedPlan?.setupFeeInr ?? 1999)} setup + ` : ""}{formatInr(requestedPlan?.priceInr ?? 199)}/{requestedPlan?.billingCycle || "per month"})
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              lead.status === "onboarded"
                                ? "bg-emerald-50 text-emerald-700"
                                : lead.status === "trial_launched"
                                  ? "bg-purple-50 text-purple-700"
                                  : lead.status === "contacted"
                                    ? "bg-blue-50 text-blue-700"
                                    : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            {lead.status.replace("_", " ")}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          Contact: <strong>{lead.contactName}</strong> •{" "}
                          <span className="font-mono">{lead.phone}</span> •{" "}
                          {lead.district}, UP
                          {lead.notes ? ` • Note: ${lead.notes}` : ""}
                        </p>
                        {lead.linkedPharmacySlug && (
                          <p className="text-xs text-emerald-700">
                            Launched Store:{" "}
                            <Link
                              href={`/p/${lead.linkedPharmacySlug}`}
                              target="_blank"
                              className="font-mono font-bold underline"
                            >
                              /p/{lead.linkedPharmacySlug}
                            </Link>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                        >
                          <PhoneCall className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                        {!lead.linkedPharmacySlug && (
                          <button
                            type="button"
                            onClick={() => void handleLaunchTrialFromLead(lead)}
                            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Launch Trial Subdomain
                          </button>
                        )}
                        <select
                          value={lead.status}
                          onChange={(e) =>
                            void handleUpdateLeadStatus(
                              lead._id,
                              e.target.value as OnboardingLeadDTO["status"]
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="trial_launched">Trial Launched</option>
                          <option value="onboarded">Onboarded</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => void handleDeleteLead(lead._id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Reviews Moderation Tab */}
        {adminTab === "reviews" && (
          <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Reviews Manager ({reviews.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Approve, hide, or delete visitor reviews from the main portal
                  and pharmacy storefronts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={reviewScopeFilter}
                  onChange={(e) =>
                    setReviewScopeFilter(
                      e.target.value as "all" | "platform" | "store"
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="all">All Sources</option>
                  <option value="platform">Main Portal</option>
                  <option value="store">Pharmacy Stores</option>
                </select>
                <select
                  value={reviewStatusFilter}
                  onChange={(e) =>
                    setReviewStatusFilter(
                      e.target.value as "all" | "pending" | "approved" | "hidden"
                    )
                  }
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="hidden">Hidden</option>
                </select>
              </div>
            </div>

            {/* Quick Add Platform Review */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingReview(true);
                try {
                  const res = await fetch("/api/reviews", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      ...newReviewForm,
                      autoApprove: true,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    showToast.error(data.error || "Could not add review.");
                    return;
                  }
                  setReviews((prev) => [data.review, ...prev]);
                  setNewReviewForm({
                    reviewerName: "",
                    reviewerSubtitle: "",
                    rating: 5,
                    comment: "",
                  });
                  showToast.success("Platform review added & published.");
                } finally {
                  setSavingReview(false);
                }
              }}
              className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-4"
            >
              <input
                required
                placeholder="Reviewer Name *"
                value={newReviewForm.reviewerName}
                onChange={(e) =>
                  setNewReviewForm({
                    ...newReviewForm,
                    reviewerName: e.target.value,
                  })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <input
                placeholder="Store / City"
                value={newReviewForm.reviewerSubtitle}
                onChange={(e) =>
                  setNewReviewForm({
                    ...newReviewForm,
                    reviewerSubtitle: e.target.value,
                  })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
              />
              <select
                value={newReviewForm.rating}
                onChange={(e) =>
                  setNewReviewForm({
                    ...newReviewForm,
                    rating: Number(e.target.value),
                  })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <option value={5}>5 Stars</option>
                <option value={4}>4 Stars</option>
                <option value={3}>3 Stars</option>
                <option value={2}>2 Stars</option>
                <option value={1}>1 Star</option>
              </select>
              <button
                type="submit"
                disabled={savingReview}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingReview ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add Main Review
              </button>
              <input
                required
                placeholder="Review quote / comment *"
                value={newReviewForm.comment}
                onChange={(e) =>
                  setNewReviewForm({
                    ...newReviewForm,
                    comment: e.target.value,
                  })
                }
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs sm:col-span-4"
              />
            </form>

            {(() => {
              const filtered = reviews.filter((r) => {
                if (
                  reviewStatusFilter !== "all" &&
                  r.status !== reviewStatusFilter
                ) {
                  return false;
                }
                if (reviewScopeFilter === "platform" && r.pharmacyId !== null) {
                  return false;
                }
                if (reviewScopeFilter === "store" && r.pharmacyId === null) {
                  return false;
                }
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <p className="py-8 text-center text-xs text-slate-500">
                    No reviews match the selected filters.
                  </p>
                );
              }

              return (
                <div className="space-y-3">
                  {filtered.map((rev) => (
                    <div
                      key={rev._id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4 sm:flex-row sm:items-center"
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
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                            {rev.pharmacyName || "Main Portal"}
                          </span>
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
                            onClick={async () => {
                              const res = await fetch(
                                `/api/reviews/${rev._id}`,
                                {
                                  method: "PATCH",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({ status: "approved" }),
                                }
                              );
                              if (res.ok) {
                                const data = await res.json();
                                setReviews((prev) =>
                                  prev.map((item) =>
                                    item._id === rev._id
                                      ? { ...item, status: data.review.status }
                                      : item
                                  )
                                );
                                showToast.success("Review approved.");
                              }
                            }}
                            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
                          >
                            Approve
                          </button>
                        )}
                        {rev.status !== "hidden" && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch(
                                `/api/reviews/${rev._id}`,
                                {
                                  method: "PATCH",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({ status: "hidden" }),
                                }
                              );
                              if (res.ok) {
                                const data = await res.json();
                                setReviews((prev) =>
                                  prev.map((item) =>
                                    item._id === rev._id
                                      ? { ...item, status: data.review.status }
                                      : item
                                  )
                                );
                                showToast.info("Review hidden.");
                              }
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Hide
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch(`/api/reviews/${rev._id}`, {
                              method: "DELETE",
                            });
                            if (res.ok) {
                              setReviews((prev) =>
                                prev.filter((item) => item._id !== rev._id)
                              );
                              showToast.info("Review deleted.");
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
        )}

        {/* Plans, Pricing Cards Preview & Live Comparison Table Editor */}
        {adminTab === "plans" && (
          <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Live Pricing Cards &amp; Comparison Table Manager
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Preview and edit cards or comparison table cells directly right here, then save to publish live.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[
                  { key: "showSection" as const, label: "Section Visible" },
                  { key: "showPricingCards" as const, label: "Show Cards" },
                  { key: "showComparisonTable" as const, label: "Show Table" },
                  { key: "showSetupCharges" as const, label: "Setup Charges" },
                ].map((toggle) => (
                  <button
                    key={toggle.key}
                    type="button"
                    onClick={() =>
                      setDisplaySettings({
                        ...displaySettings,
                        [toggle.key]: !displaySettings[toggle.key],
                      })
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-bold transition ${
                      displaySettings[toggle.key]
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-200 bg-slate-100 text-slate-500"
                    }`}
                  >
                    {displaySettings[toggle.key] ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                    {toggle.label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={savingDisplaySettings || savingPlanTier !== null}
                  onClick={() => void handleSaveAllPlansAndTable()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingDisplaySettings ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save All Plans &amp; Table
                </button>
              </div>
            </div>

            {!displaySettings.showSection && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
                The entire Pricing &amp; Plans section is currently hidden on the public homepage. Toggle &ldquo;Section Visible&rdquo; above and Save to show it.
              </div>
            )}

            {/* LIVE SECTION HEADER TEXT PREVIEW + INLINE EDIT */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-center">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Section Header Preview (Click Text to Edit)
              </p>
              <div className="mx-auto flex max-w-xl flex-col items-center gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F7FEE7] px-3 py-1 text-xs font-bold text-[#15803D] ring-1 ring-[#BBF7D0]">
                  <Crown className="h-3.5 w-3.5 shrink-0" />
                  <input
                    value={
                      displaySettings.sectionBadgeText ??
                      "Monthly Plans + Physical QR Kit"
                    }
                    aria-label="Plans section badge text"
                    onChange={(e) =>
                      setDisplaySettings({
                        ...displaySettings,
                        sectionBadgeText: e.target.value,
                      })
                    }
                    placeholder="Section badge text..."
                    className="w-56 bg-transparent text-center text-xs font-bold text-[#15803D] focus:bg-white focus:outline-none sm:w-64"
                  />
                </div>
                <input
                  value={
                    displaySettings.sectionTitle ?? "Simple Monthly Plans"
                  }
                  aria-label="Plans section title"
                  onChange={(e) =>
                    setDisplaySettings({
                      ...displaySettings,
                      sectionTitle: e.target.value,
                    })
                  }
                  placeholder="Section heading..."
                  className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-center text-xl font-black tracking-tight text-slate-900 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none sm:text-2xl"
                />
                <input
                  value={
                    displaySettings.sectionSubtitle ??
                    "One-time onboarding setup (includes Physical QR Kit) + affordable monthly billing. Upgrade anytime."
                  }
                  aria-label="Plans section subtitle"
                  onChange={(e) =>
                    setDisplaySettings({
                      ...displaySettings,
                      sectionSubtitle: e.target.value,
                    })
                  }
                  placeholder="Section subtitle..."
                  className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-center text-xs text-slate-600 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* DIRECT LIVE PRICING CARDS PREVIEW + INLINE EDIT */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                  1. Live Pricing Cards Preview (Edit Fields &amp; Show/Hide Directly)
                </span>
                {!displaySettings.showPricingCards && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                    Cards Grid Hidden Publicly
                  </span>
                )}
              </div>

              <div
                className={`grid gap-5 lg:grid-cols-3 ${
                  !displaySettings.showPricingCards ? "opacity-55" : ""
                }`}
              >
                {plans.map((pl) => {
                  const isHidden = pl.isVisible === false;
                  const showSetup =
                    displaySettings.showSetupCharges === true &&
                    pl.showSetupFee === true;
                  const showTagline = pl.showTagline !== false;
                  const showHighlights = pl.showHighlights !== false;
                  const isSavingThis = savingPlanTier === pl.tier;

                  return (
                    <div
                      key={pl.tier}
                      className={`relative flex flex-col justify-between rounded-2xl border p-5 transition ${
                        isHidden
                          ? "border-dashed border-rose-300 bg-rose-50/30 opacity-75"
                          : pl.isPopular
                            ? "border-[#143310] bg-[#F7FEE7]/60 shadow-md ring-2 ring-[#84D83B]/40"
                            : "border-slate-200 bg-white shadow-xs"
                      }`}
                    >
                      {/* Top Card Controls Bar */}
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-200/70 pb-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            updatePlanLocal(pl.tier, (cur) => ({
                              ...cur,
                              isVisible: cur.isVisible === false,
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                            isHidden
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {isHidden ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                          {isHidden ? "Card Hidden" : "Card Visible"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            updatePlanLocal(pl.tier, (cur) => ({
                              ...cur,
                              isPopular: !cur.isPopular,
                            }))
                          }
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider transition ${
                            pl.isPopular
                              ? "bg-[#143310] text-[#A7EC68]"
                              : "border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100"
                          }`}
                        >
                          <Star className="h-3 w-3" />
                          {pl.isPopular ? "Most Popular" : "Mark Popular"}
                        </button>
                      </div>

                      <div className="space-y-3">
                        {/* Recommended For (inline) */}
                        <input
                          value={pl.recommendedFor}
                          aria-label={`${pl.name} recommended for`}
                          onChange={(e) =>
                            updatePlanLocal(pl.tier, (cur) => ({
                              ...cur,
                              recommendedFor: e.target.value,
                            }))
                          }
                          placeholder="Recommended for..."
                          className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#15803D] hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none"
                        />

                        {/* Plan Name (inline) */}
                        <input
                          value={pl.name}
                          aria-label={`${pl.tier} plan name`}
                          onChange={(e) =>
                            updatePlanLocal(pl.tier, (cur) => ({
                              ...cur,
                              name: e.target.value,
                            }))
                          }
                          className="w-full rounded-md border border-transparent bg-transparent px-1 py-0.5 text-xl font-black text-slate-900 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none"
                        />

                        {/* Monthly Price + Billing Cycle (inline) */}
                        <div className="flex flex-wrap items-baseline gap-1.5 px-1">
                          <span className="text-xl font-black text-slate-900">
                            ₹
                          </span>
                          <input
                            type="number"
                            min="0"
                            aria-label={`${pl.name} monthly price`}
                            value={pl.priceInr}
                            onChange={(e) =>
                              updatePlanLocal(pl.tier, (cur) => ({
                                ...cur,
                                priceInr: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              }))
                            }
                            className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-2xl font-black text-slate-900 focus:border-teal-600 focus:outline-none"
                          />
                          <span className="text-xs font-bold text-slate-400">
                            /
                          </span>
                          <input
                            value={pl.billingCycle}
                            aria-label={`${pl.name} billing cycle`}
                            onChange={(e) =>
                              updatePlanLocal(pl.tier, (cur) => ({
                                ...cur,
                                billingCycle: e.target.value,
                              }))
                            }
                            className="w-24 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 focus:border-teal-600 focus:outline-none"
                          />
                        </div>

                        {/* Physical QR Kit / Optional Setup Fee Toggle */}
                        {displaySettings.showSetupCharges === true ? (
                          <div
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                              showSetup
                                ? "border-[#BBF7D0] bg-[#F7FEE7] text-[#15803D]"
                                : "border-dashed border-slate-200 bg-slate-100 text-slate-400"
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                              <span>+ ₹</span>
                              <input
                                type="number"
                                min="0"
                                aria-label={`${pl.name} setup fee`}
                                value={pl.setupFeeInr ?? 1999}
                                onChange={(e) =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    setupFeeInr: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  }))
                                }
                                className="w-16 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[11px] font-extrabold text-slate-900"
                              />
                              <input
                                value={
                                  pl.setupFeeLabel ??
                                  "one-time setup • Physical QR Kit included"
                                }
                                aria-label={`${pl.name} setup & QR kit label`}
                                onChange={(e) =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    setupFeeLabel: e.target.value,
                                  }))
                                }
                                placeholder="one-time setup • Physical QR Kit"
                                className="min-w-[140px] flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] font-bold text-[#15803D] hover:border-slate-300 focus:border-teal-600 focus:bg-white focus:outline-none"
                              />
                            </div>
                            <button
                              type="button"
                              title={
                                showSetup
                                  ? "Hide setup badge on card"
                                  : "Show setup badge on card"
                              }
                              onClick={() =>
                                updatePlanLocal(pl.tier, (cur) => ({
                                  ...cur,
                                  showSetupFee: !(cur.showSetupFee === true),
                                }))
                              }
                              className="shrink-0 rounded p-0.5 hover:bg-white"
                            >
                              {showSetup ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        ) : (
                          <div
                            className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold transition ${
                              pl.showKitBadge !== false
                                ? "border-[#BBF7D0] bg-[#F7FEE7] text-[#15803D]"
                                : "border-dashed border-slate-200 bg-slate-100 text-slate-400"
                            }`}
                          >
                            <input
                              value={
                                pl.kitBadgeText ?? "Physical QR Kit included"
                              }
                              aria-label={`${pl.name} badge text`}
                              onChange={(e) =>
                                updatePlanLocal(pl.tier, (cur) => ({
                                  ...cur,
                                  kitBadgeText: e.target.value,
                                }))
                              }
                              placeholder="Badge text (e.g. Physical QR Kit included)"
                              className={`min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 text-[11px] font-bold hover:border-slate-300 focus:border-teal-600 focus:bg-white focus:outline-none ${
                                pl.showKitBadge !== false
                                  ? "text-[#15803D]"
                                  : "text-slate-400 line-through"
                              }`}
                            />
                            <button
                              type="button"
                              title={
                                pl.showKitBadge !== false
                                  ? "Hide badge on card"
                                  : "Show badge on card"
                              }
                              onClick={() =>
                                updatePlanLocal(pl.tier, (cur) => ({
                                  ...cur,
                                  showKitBadge: cur.showKitBadge === false,
                                }))
                              }
                              className="shrink-0 rounded p-0.5 hover:bg-white"
                            >
                              {pl.showKitBadge !== false ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        )}

                        {/* Tagline + Show/Hide Toggle */}
                        <div className="flex items-start gap-1.5">
                          <input
                            value={pl.tagline}
                            aria-label={`${pl.name} tagline`}
                            onChange={(e) =>
                              updatePlanLocal(pl.tier, (cur) => ({
                                ...cur,
                                tagline: e.target.value,
                              }))
                            }
                            placeholder="Plan tagline..."
                            className={`flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none ${
                              showTagline
                                ? "text-slate-700"
                                : "text-slate-400 line-through opacity-60"
                            }`}
                          />
                          <button
                            type="button"
                            title={
                              showTagline ? "Hide tagline" : "Show tagline"
                            }
                            onClick={() =>
                              updatePlanLocal(pl.tier, (cur) => ({
                                ...cur,
                                showTagline: cur.showTagline === false,
                              }))
                            }
                            className={`mt-1 rounded-md border p-1 ${
                              showTagline
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-slate-200 bg-slate-100 text-slate-400"
                            }`}
                          >
                            {showTagline ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {/* Highlights + Show/Hide Toggle */}
                        <div className="border-t border-slate-200/80 pt-3">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                              Card Bullet Points
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    highlights: [
                                      ...cur.highlights,
                                      "New feature point",
                                    ],
                                  }))
                                }
                                className="inline-flex items-center gap-0.5 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-50"
                              >
                                <Plus className="h-3 w-3" /> Add
                              </button>
                              <button
                                type="button"
                                title={
                                  showHighlights
                                    ? "Hide bullet list on card"
                                    : "Show bullet list on card"
                                }
                                onClick={() =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    showHighlights:
                                      cur.showHighlights === false,
                                  }))
                                }
                                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  showHighlights
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-400"
                                }`}
                              >
                                {showHighlights ? (
                                  <Eye className="h-3 w-3" />
                                ) : (
                                  <EyeOff className="h-3 w-3" />
                                )}
                                {showHighlights ? "Shown" : "Hidden"}
                              </button>
                            </div>
                          </div>

                          <ul
                            className={`space-y-1.5 text-xs ${
                              !showHighlights ? "opacity-45" : ""
                            }`}
                          >
                            {pl.highlights.map((item, hIdx) => (
                              <li
                                key={hIdx}
                                className="flex items-center gap-1.5"
                              >
                                <Check className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
                                <input
                                  value={item}
                                  onChange={(e) =>
                                    updatePlanLocal(pl.tier, (cur) => {
                                      const next = [...cur.highlights];
                                      next[hIdx] = e.target.value;
                                      return { ...cur, highlights: next };
                                    })
                                  }
                                  className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-[11px] text-slate-700 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    updatePlanLocal(pl.tier, (cur) => ({
                                      ...cur,
                                      highlights: cur.highlights.filter(
                                        (_, i) => i !== hIdx
                                      ),
                                    }))
                                  }
                                  aria-label="Remove bullet"
                                  className="rounded p-0.5 text-slate-400 hover:text-rose-600"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Editable Public Card Button Text + Save Button */}
                      <div className="mt-5 space-y-2">
                        <div
                          className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold ${
                            pl.isPopular
                              ? "bg-[#143310] text-white"
                              : "bg-slate-900 text-white"
                          }`}
                        >
                          <input
                            value={pl.ctaLabel ?? `Choose ${pl.name}`}
                            aria-label={`${pl.name} button text`}
                            onChange={(e) =>
                              updatePlanLocal(pl.tier, (cur) => ({
                                ...cur,
                                ctaLabel: e.target.value,
                              }))
                            }
                            placeholder={`Choose ${pl.name}`}
                            className="min-w-0 flex-1 rounded border border-white/20 bg-white/10 px-2 py-0.5 text-center text-xs font-bold text-white placeholder:text-white/60 focus:border-white focus:outline-none"
                          />
                          <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                        </div>

                        <button
                          type="button"
                          disabled={isSavingThis}
                          onClick={() => void handleSaveSinglePlan(pl)}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-4 py-1.5 text-[11px] font-bold text-teal-800 transition hover:bg-teal-100 disabled:opacity-60"
                        >
                          {isSavingThis ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Save className="h-3.5 w-3.5" />
                          )}
                          Save {pl.name} Card
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DIRECT LIVE COMPARISON TABLE PREVIEW + INLINE MATRIX EDITOR */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                    2. Live Comparison Table Preview (Click Checkmarks / Edit Rows Directly)
                  </span>
                  <p className="text-[11px] text-slate-500">
                    Click the eye icon on any row to show/hide it, edit labels inline, or click any ✓ / — cell to toggle plan features.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { key: "showCoreRows" as const, label: "Core Group" },
                    { key: "showProRows" as const, label: "Pro Group" },
                    {
                      key: "showFeatureDescriptions" as const,
                      label: "Descriptions",
                    },
                    {
                      key: "showTableFooterCta" as const,
                      label: "Footer Select Row",
                    },
                  ].map((toggle) => (
                    <button
                      key={toggle.key}
                      type="button"
                      onClick={() =>
                        setDisplaySettings({
                          ...displaySettings,
                          [toggle.key]: !displaySettings[toggle.key],
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                        displaySettings[toggle.key]
                          ? "border-teal-600 bg-teal-50 text-teal-800"
                          : "border-slate-200 bg-slate-100 text-slate-400"
                      }`}
                    >
                      {displaySettings[toggle.key] ? (
                        <Eye className="h-3 w-3" />
                      ) : (
                        <EyeOff className="h-3 w-3" />
                      )}
                      {toggle.label}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className={`overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs transition ${
                  !displaySettings.showComparisonTable ? "opacity-55" : ""
                }`}
              >
                <table
                  onMouseLeave={() => setHoveredTableCol(null)}
                  className="w-full min-w-[660px] border-separate border-spacing-0 text-left text-xs"
                >
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="sticky left-0 z-20 w-[230px] min-w-[230px] border-b border-r border-slate-200 bg-[#F8FAFC] px-3 py-3 text-slate-700 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.08)] sm:min-w-[270px]">
                        <input
                          value={
                            displaySettings.tableFeatureHeading ??
                            "Feature Comparison"
                          }
                          aria-label="Comparison table feature heading"
                          onChange={(e) =>
                            setDisplaySettings({
                              ...displaySettings,
                              tableFeatureHeading: e.target.value,
                            })
                          }
                          placeholder="Feature Comparison"
                          className="w-full rounded border border-transparent bg-transparent px-1.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-700 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none"
                        />
                      </th>
                      {plans.map((pl) => {
                        const isColActive = hoveredTableCol === pl.tier;
                        return (
                          <th
                            key={pl.tier}
                            onMouseEnter={() => setHoveredTableCol(pl.tier)}
                            className={`min-w-[165px] border-b border-l border-slate-200/80 px-2.5 py-2.5 text-center transition-colors ${
                              pl.isVisible === false
                                ? "bg-rose-50/70 text-rose-700"
                                : isColActive
                                  ? "bg-[#ECFCCB] text-slate-900"
                                  : pl.isPopular
                                    ? "bg-[#F7FEE7] text-slate-900"
                                    : "bg-[#F8FAFC]"
                            }`}
                          >
                            <div className="flex items-center justify-center gap-1">
                              <input
                                value={pl.name}
                                aria-label={`Table header ${pl.tier} name`}
                                onChange={(e) =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    name: e.target.value,
                                  }))
                                }
                                className="w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-slate-900 hover:border-slate-300 focus:border-teal-600 focus:bg-white focus:outline-none"
                              />
                              {pl.isVisible === false && (
                                <span className="shrink-0 rounded bg-rose-200 px-1 py-0.2 text-[9px] text-rose-800">
                                  Hidden
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex items-center justify-center gap-0.5 font-mono text-[11px] font-extrabold text-[#15803D]">
                              <span>₹</span>
                              <input
                                type="number"
                                min="0"
                                aria-label={`Table ${pl.name} monthly price`}
                                value={pl.priceInr}
                                onChange={(e) =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    priceInr: Math.max(
                                      0,
                                      Number(e.target.value) || 0
                                    ),
                                  }))
                                }
                                className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-center font-mono text-[11px] font-extrabold text-[#15803D] focus:border-teal-600 focus:outline-none"
                              />
                              <span>/</span>
                              <input
                                value={pl.billingCycle}
                                aria-label={`Table ${pl.name} billing cycle`}
                                onChange={(e) =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    billingCycle: e.target.value,
                                  }))
                                }
                                className="w-16 rounded border border-slate-200 bg-white px-1 py-0.5 text-center text-[10px] font-semibold normal-case text-slate-700 focus:border-teal-600 focus:outline-none"
                              />
                            </div>

                            {displaySettings.showSetupCharges === true &&
                              pl.showSetupFee === true && (
                                <div className="mt-1 flex items-center justify-center gap-0.5 text-[10px] font-semibold normal-case text-slate-600">
                                <span>+ ₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  aria-label={`Table ${pl.name} setup fee`}
                                  value={pl.setupFeeInr ?? 1999}
                                  onChange={(e) =>
                                    updatePlanLocal(pl.tier, (cur) => ({
                                      ...cur,
                                      setupFeeInr: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-center font-mono text-[10px] font-bold text-slate-800 focus:border-teal-600 focus:outline-none"
                                />
                                <input
                                  value={pl.tableSetupLabel ?? "setup"}
                                  aria-label={`Table ${pl.name} setup label`}
                                  onChange={(e) =>
                                    updatePlanLocal(pl.tier, (cur) => ({
                                      ...cur,
                                      tableSetupLabel: e.target.value,
                                    }))
                                  }
                                  className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-center text-[10px] font-semibold text-slate-600 focus:border-teal-600 focus:outline-none"
                                />
                              </div>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody>
                    {/* CORE COMPLIANCE ROWS */}
                    <tr className="bg-slate-100/80">
                      <td
                        colSpan={plans.length + 1}
                        className="border-b border-slate-200/70 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500"
                      >
                        <span className="sticky left-3.5 inline-block">
                          Core Compliance (Included in Every Plan){" "}
                          {!displaySettings.showCoreRows && "— Hidden Publicly"}
                        </span>
                      </td>
                    </tr>
                    {displaySettings.coreFeatures.map((row, idx) => (
                      <tr
                        key={row.id}
                        className={`group transition-colors hover:bg-[#ECFCCB] ${
                          row.visible === false || !displaySettings.showCoreRows
                            ? "opacity-45"
                            : ""
                        } ${idx % 2 === 1 ? "bg-[#F3FAE9]/80" : "bg-white"}`}
                      >
                        <td
                          className={`sticky left-0 z-10 w-[230px] min-w-[230px] border-b border-r border-slate-200/80 px-3 py-2 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.06)] transition-colors group-hover:bg-[#ECFCCB] sm:min-w-[270px] ${
                            idx % 2 === 1 ? "bg-[#F3FAE9]" : "bg-white"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              title={
                                row.visible !== false
                                  ? "Hide row"
                                  : "Show row"
                              }
                              onClick={() => {
                                const next = [...displaySettings.coreFeatures];
                                next[idx] = {
                                  ...row,
                                  visible: row.visible === false,
                                };
                                setDisplaySettings({
                                  ...displaySettings,
                                  coreFeatures: next,
                                });
                              }}
                              className={`rounded p-1 ${
                                row.visible !== false
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              {row.visible !== false ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <input
                              value={row.label}
                              aria-label={`Core feature ${row.label}`}
                              onChange={(e) => {
                                const next = [...displaySettings.coreFeatures];
                                next[idx] = { ...row, label: e.target.value };
                                setDisplaySettings({
                                  ...displaySettings,
                                  coreFeatures: next,
                                });
                              }}
                              className={`min-w-[200px] flex-1 rounded border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold text-slate-800 hover:border-slate-200 focus:border-teal-600 focus:bg-white focus:outline-none ${
                                row.visible === false ? "line-through" : ""
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDisplaySettings({
                                  ...displaySettings,
                                  coreFeatures:
                                    displaySettings.coreFeatures.filter(
                                      (r) => r.id !== row.id
                                    ),
                                })
                              }
                              aria-label={`Delete ${row.label}`}
                              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                        {plans.map((pl) => {
                          const isColActive = hoveredTableCol === pl.tier;
                          return (
                            <td
                              key={pl.tier}
                              onMouseEnter={() => setHoveredTableCol(pl.tier)}
                              className={`border-b border-l border-slate-100 px-3 py-2 text-center ${
                                isColActive
                                  ? "bg-[#D9F99D]/45"
                                  : pl.isPopular
                                    ? "bg-[#F7FEE7]/45"
                                    : ""
                              }`}
                            >
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                                <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}

                    {/* Add New Core Row Inline */}
                    <tr className="bg-slate-50/70">
                      <td
                        colSpan={plans.length + 1}
                        className="border-b border-slate-200 px-3 py-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            placeholder="Add new core row inside comparison table..."
                            value={newCoreRowLabel}
                            onChange={(e) => setNewCoreRowLabel(e.target.value)}
                            className="min-w-[220px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const clean = newCoreRowLabel.trim();
                              if (!clean) return;
                              setDisplaySettings({
                                ...displaySettings,
                                coreFeatures: [
                                  ...displaySettings.coreFeatures,
                                  {
                                    id: `core_${Date.now()}`,
                                    label: clean,
                                    visible: true,
                                  },
                                ],
                              });
                              setNewCoreRowLabel("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100"
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Core Row
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* PRO & HOSPITAL FEATURE ROWS */}
                    <tr className="bg-slate-100/80">
                      <td
                        colSpan={plans.length + 1}
                        className="border-b border-slate-200/70 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500"
                      >
                        <span className="sticky left-3.5 inline-block">
                          Pro &amp; Hospital Features (Click Any Cell to Toggle Plan Entitlement){" "}
                          {!displaySettings.showProRows && "— Hidden Publicly"}
                        </span>
                      </td>
                    </tr>
                    {PLAN_FEATURE_META.map((feat, idx) => {
                      const rowHidden =
                        displaySettings.hiddenProFeatureKeys.includes(feat.key);
                      return (
                        <tr
                          key={feat.key}
                          className={`group transition-colors hover:bg-[#ECFCCB] ${
                            rowHidden || !displaySettings.showProRows
                              ? "opacity-45"
                              : ""
                          } ${idx % 2 === 1 ? "bg-[#F3FAE9]/80" : "bg-white"}`}
                        >
                          <td
                            className={`sticky left-0 z-10 w-[230px] min-w-[230px] border-b border-r border-slate-200/80 px-3 py-2.5 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.06)] transition-colors group-hover:bg-[#ECFCCB] sm:min-w-[270px] ${
                              idx % 2 === 1 ? "bg-[#F3FAE9]" : "bg-white"
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <button
                                type="button"
                                title={
                                  rowHidden
                                    ? "Show row in table"
                                    : "Hide row from table"
                                }
                                onClick={() => {
                                  const nextHidden = rowHidden
                                    ? displaySettings.hiddenProFeatureKeys.filter(
                                        (k) => k !== feat.key
                                      )
                                    : [
                                        ...displaySettings.hiddenProFeatureKeys,
                                        feat.key,
                                      ];
                                  setDisplaySettings({
                                    ...displaySettings,
                                    hiddenProFeatureKeys: nextHidden,
                                  });
                                }}
                                className={`mt-0.5 rounded p-1 ${
                                  !rowHidden
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-400"
                                }`}
                              >
                                {!rowHidden ? (
                                  <Eye className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <div>
                                <div
                                  className={`font-bold text-slate-900 ${
                                    rowHidden ? "line-through" : ""
                                  }`}
                                >
                                  {feat.label}
                                </div>
                                {displaySettings.showFeatureDescriptions && (
                                  <div className="text-[11px] text-slate-500">
                                    {feat.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {plans.map((pl) => {
                            const isColActive = hoveredTableCol === pl.tier;
                            const included = Boolean(pl.features[feat.key]);
                            return (
                              <td
                                key={pl.tier}
                                onMouseEnter={() => setHoveredTableCol(pl.tier)}
                                className={`border-b border-l border-slate-100 px-3 py-2.5 text-center ${
                                  isColActive
                                    ? "bg-[#D9F99D]/45"
                                    : pl.isPopular
                                      ? "bg-[#F7FEE7]/45"
                                      : ""
                                }`}
                              >
                                <button
                                  type="button"
                                  title={`Toggle "${feat.label}" for ${pl.name}`}
                                  onClick={() =>
                                    updatePlanLocal(pl.tier, (cur) => ({
                                      ...cur,
                                      features: {
                                        ...cur.features,
                                        [feat.key]: !cur.features[feat.key],
                                      },
                                    }))
                                  }
                                  className={`inline-flex h-7 w-7 items-center justify-center rounded-full transition-all duration-200 hover:scale-110 ${
                                    included
                                      ? "bg-emerald-100 text-emerald-700 hover:bg-[#143310] hover:text-[#A7EC68]"
                                      : "bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                                  }`}
                                >
                                  {included ? (
                                    <Check className="h-3.5 w-3.5 stroke-[2.75]" />
                                  ) : (
                                    <Minus className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>

                  {displaySettings.showTableFooterCta && (
                    <tfoot>
                      <tr className="bg-[#F8FAFC]">
                        <td className="sticky left-0 z-10 w-[230px] min-w-[230px] border-r border-slate-200 bg-[#F8FAFC] px-3.5 py-3 text-[11px] font-bold text-slate-600 shadow-[4px_0_12px_-4px_rgba(15,23,42,0.06)] sm:min-w-[270px]">
                          Public Select CTA Preview:
                        </td>
                        {plans.map((pl) => (
                          <td
                            key={pl.tier}
                            className="border-l border-slate-200/80 px-3 py-3 text-center"
                          >
                            <span
                              className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold ${
                                pl.isPopular
                                  ? "bg-[#143310] text-white"
                                  : "border border-slate-300 bg-white text-slate-800"
                              }`}
                            >
                              <input
                                value={
                                  pl.tableCtaLabel ??
                                  `Select ${pl.name.split(" ")[0]}`
                                }
                                aria-label={`${pl.name} table button text`}
                                onChange={(e) =>
                                  updatePlanLocal(pl.tier, (cur) => ({
                                    ...cur,
                                    tableCtaLabel: e.target.value,
                                  }))
                                }
                                className={`w-28 rounded border border-transparent bg-transparent px-1 py-0.5 text-center text-[11px] font-bold focus:outline-none ${
                                  pl.isPopular
                                    ? "text-white focus:border-white/50 focus:bg-white/10"
                                    : "text-slate-800 focus:border-teal-600 focus:bg-white"
                                }`}
                              />
                              <ArrowRight className="h-3 w-3 shrink-0" />
                            </span>
                          </td>
                        ))}
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  disabled={savingDisplaySettings || savingPlanTier !== null}
                  onClick={() => void handleSaveAllPlansAndTable()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingDisplaySettings ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save All Pricing Cards &amp; Comparison Table
                </button>
              </div>
            </div>
          </div>
        )}
          </div>
        </main>
      </div>

      {/* PER-PHARMACY SUBSCRIPTION PLAN MODAL (SUPER-ADMIN ONLY) */}
      {planEditRow && (
        <div
          onClick={() => !savingStorePlan && setPlanEditRow(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-amber-800">
                  <Crown className="h-3.5 w-3.5" /> Super-Admin Plan Control
                </span>
                <h3 className="mt-1 text-lg font-extrabold text-slate-900">
                  {planEditRow.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Upgrading the plan unlocks Pro features in this store&apos;s
                  owner dashboard &amp; APIs immediately.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !savingStorePlan && setPlanEditRow(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700">
                  Assigned Plan Tier
                </label>
                <select
                  value={storePlanForm.planTier}
                  onChange={(e) =>
                    setStorePlanForm({
                      ...storePlanForm,
                      planTier: e.target.value as PlanTierKey,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  {plans.map((pl) => (
                    <option key={pl.tier} value={pl.tier}>
                      {pl.name} — {displaySettings.showSetupCharges === true && pl.showSetupFee === true ? `${formatInr(pl.setupFeeInr ?? 1999)} setup + ` : ""}{formatInr(pl.priceInr)} {pl.billingCycle}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700">
                    Plan Status
                  </label>
                  <select
                    value={storePlanForm.planStatus}
                    onChange={(e) =>
                      setStorePlanForm({
                        ...storePlanForm,
                        planStatus: e.target.value as PlanStatusKey,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                  >
                    <option value="active">Active (Paid)</option>
                    <option value="trial">Trial</option>
                    <option value="expired">Expired (Locked)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700">
                    Valid Upto
                  </label>
                  <input
                    placeholder="31-Dec-2027"
                    value={storePlanForm.planValidUpto}
                    onChange={(e) =>
                      setStorePlanForm({
                        ...storePlanForm,
                        planValidUpto: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700">
                  Admin Billing Notes
                </label>
                <input
                  placeholder="Optional invoice / UPI ref / renewal note"
                  value={storePlanForm.planNotes}
                  onChange={(e) =>
                    setStorePlanForm({
                      ...storePlanForm,
                      planNotes: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={savingStorePlan}
                onClick={() => setPlanEditRow(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingStorePlan}
                onClick={handleSaveStorePlan}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingStorePlan && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Save Plan Assignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRMATION MODAL FOR HOSPITAL <-> RETAIL MODE SWITCH */}
      {pendingTypeSwitch && (
        <div
          onClick={() => !switchingType && setPendingTypeSwitch(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Switch Store Mode to{" "}
                  {pendingTypeSwitch.nextType === "hospital"
                    ? "Hospital Pharmacy"
                    : "Retail Medical Store"}
                  ?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Store: <strong>{pendingTypeSwitch.row.name}</strong>
                </p>
                <p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                  {pendingTypeSwitch.nextType === "hospital"
                    ? "Hospital Mode enables UP FSDA Hospital / Indoor Pharmacy pricing disclosure (PTR, PTC, and MRP) on the public site, dashboard, and Excel template."
                    : "Retail Mode switches the store back to Retail Medical Store layout and hides PTR & PTC pricing columns on the public page and Excel template."}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={switchingType}
                onClick={() => setPendingTypeSwitch(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={switchingType}
                onClick={confirmToggleType}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#143310] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e4a18] disabled:opacity-60"
              >
                {switchingType && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Switch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THEME PRESET, CUSTOM PALETTE & LAYOUT VARIANT MODAL (SUPER-ADMIN ONLY) */}
      {themeEditRow && (
        <div
          onClick={() => !savingTheme && setThemeEditRow(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-teal-800">
                  <Palette className="h-3.5 w-3.5" /> Super-Admin Theme Control
                </span>
                <h3 className="mt-1 text-lg font-extrabold text-slate-900">
                  {themeEditRow.name}
                </h3>
                <p className="text-xs text-slate-500">
                  Owners cannot edit themes or layouts themselves. Changes apply
                  immediately to the public site and printed QR standee.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !savingTheme && setThemeEditRow(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Live Storefront Theme & Layout Mini-Preview */}
            {(() => {
              const previewPalette =
                themeForm.themePreset === "custom"
                  ? themeForm.customPalette
                  : THEME_PRESETS[themeForm.themePreset].palette;
              const isCompactPreview =
                themeForm.layoutVariant === "compact-mobile";
              const isTablePreview =
                themeForm.layoutVariant === "clinical-table";
              return (
                <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      Live Theme &amp; Layout Preview (
                      {LAYOUT_VARIANTS.find(
                        (v) => v.key === themeForm.layoutVariant
                      )?.label || "Modern Cards"}
                      )
                    </span>
                    <a
                      href={buildPreviewPageUrl()}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-teal-400 hover:text-teal-800"
                    >
                      <Eye className="h-3 w-3" />
                      Preview Full Storefront
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div
                    className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs transition-all ${
                      isCompactPreview ? "mx-auto max-w-xs" : "w-full"
                    }`}
                  >
                    {/* Mini Top Bar */}
                    <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="flex h-6 w-6 items-center justify-center rounded-md text-xs font-black"
                          style={{
                            backgroundColor: previewPalette.heroFrom,
                            color: previewPalette.heroText,
                          }}
                        >
                          +
                        </span>
                        <div>
                          <p className="text-xs font-extrabold leading-none text-slate-900">
                            {themeEditRow.name}
                          </p>
                          <p className="mt-0.5 text-[10px] text-slate-500">
                            {themeEditRow.district}, UP
                          </p>
                        </div>
                      </div>
                      <span
                        className="rounded-full px-2.5 py-1 text-[10px] font-bold"
                        style={{
                          backgroundColor: previewPalette.heroFrom,
                          color: previewPalette.heroText,
                        }}
                      >
                        Search
                      </span>
                    </div>

                    {/* Mini Hero */}
                    <div
                      className={isCompactPreview ? "p-3" : "p-4"}
                      style={{
                        background: `linear-gradient(135deg, ${previewPalette.heroFrom}, ${previewPalette.heroTo})`,
                        color: previewPalette.heroText,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span
                            className="inline-block rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider"
                            style={{
                              backgroundColor: previewPalette.softBg,
                              color: previewPalette.badgeText,
                              border: `1px solid ${previewPalette.softBorder}`,
                            }}
                          >
                            UP FSDA Verified
                          </span>
                          <p
                            className={`mt-1 font-black tracking-tight ${
                              isCompactPreview ? "text-sm" : "text-base"
                            }`}
                          >
                            {themeEditRow.storeType === "hospital"
                              ? "Hospital Pharmacy Portal"
                              : "Public Pharmacy Store"}
                          </p>
                        </div>
                        <span
                          className="rounded-lg px-2.5 py-1 text-[10px] font-bold text-white"
                          style={{
                            backgroundColor: previewPalette.darkAccent,
                          }}
                        >
                          View Licences
                        </span>
                      </div>
                    </div>

                    {/* Mini Layout Body Preview */}
                    <div className="p-3">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] font-extrabold text-slate-800">
                          Available Stocks
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[9px] font-bold text-white"
                          style={{
                            backgroundColor: previewPalette.darkAccent,
                          }}
                        >
                          All Categories
                        </span>
                      </div>

                      {isCompactPreview ? (
                        <div className="space-y-1.5">
                          {[
                            ["Dolo 650", "Paracetamol 650mg", "₹33.76"],
                            ["Augmentin 625", "Amoxycillin + Clav", "₹201.71"],
                          ].map(([brand, salt, mrp]) => (
                            <div
                              key={brand}
                              className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-[11px] font-bold text-slate-900">
                                  {brand}
                                </p>
                                <p className="truncate text-[9px] text-slate-500">
                                  {salt}
                                </p>
                              </div>
                              <span
                                className="font-mono text-[11px] font-black"
                                style={{ color: previewPalette.darkAccent }}
                              >
                                {mrp}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : isTablePreview ? (
                        <div className="overflow-hidden rounded-lg border border-slate-200 text-[10px]">
                          <div className="grid grid-cols-4 bg-slate-50 px-2.5 py-1 font-bold uppercase text-slate-500">
                            <span>Brand</span>
                            <span>Salt</span>
                            <span className="text-right">MRP</span>
                            <span className="text-right">Status</span>
                          </div>
                          {[
                            ["Dolo 650", "Paracetamol", "₹33.76"],
                            ["Augmentin 625", "Amoxycillin", "₹201.71"],
                          ].map(([brand, salt, mrp]) => (
                            <div
                              key={brand}
                              className="grid grid-cols-4 items-center border-t border-slate-100 px-2.5 py-1.5"
                            >
                              <span className="font-bold text-slate-900">
                                {brand}
                              </span>
                              <span className="truncate text-slate-600">
                                {salt}
                              </span>
                              <span className="text-right font-mono font-bold text-slate-900">
                                {mrp}
                              </span>
                              <span className="text-right">
                                <span
                                  className="rounded-full px-1.5 py-0.5 text-[9px] font-bold"
                                  style={{
                                    backgroundColor: previewPalette.softBg,
                                    color: previewPalette.badgeText,
                                  }}
                                >
                                  In Stock
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            ["Dolo 650", "Paracetamol", "₹33.76"],
                            ["Augmentin", "Amoxycillin", "₹201.71"],
                            ["Pan-D", "Pantoprazole", "₹199.00"],
                          ].map(([brand, salt, mrp]) => (
                            <div
                              key={brand}
                              className="rounded-lg border border-slate-200 bg-slate-50 p-2"
                            >
                              <p className="truncate text-[11px] font-extrabold text-slate-900">
                                {brand}
                              </p>
                              <div
                                className="mt-1 rounded px-1.5 py-0.5 text-[9px] font-semibold"
                                style={{
                                  backgroundColor: previewPalette.softBg,
                                  color: previewPalette.badgeText,
                                  border: `1px solid ${previewPalette.softBorder}`,
                                }}
                              >
                                {salt}
                              </div>
                              <p className="mt-1.5 font-mono text-[11px] font-black text-slate-900">
                                {mrp}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Layout Variant */}
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                1. Storefront Layout Variant
              </p>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {LAYOUT_VARIANTS.map((v) => {
                  const selected = themeForm.layoutVariant === v.key;
                  return (
                    <button
                      key={v.key}
                      type="button"
                      onClick={() =>
                        setThemeForm({ ...themeForm, layoutVariant: v.key })
                      }
                      className={`rounded-xl border p-3 text-left transition ${
                        selected
                          ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <div className="text-xs font-extrabold text-slate-900">
                        {v.label}
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-slate-600">
                        {v.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Theme Preset */}
            <div className="mt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                2. Theme Preset or Custom Palette
              </p>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {(
                  Object.entries(THEME_PRESETS) as [
                    Exclude<ThemePresetKey, "custom">,
                    { label: string; palette: ThemePalette },
                  ][]
                ).map(([key, item]) => {
                  const selected = themeForm.themePreset === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setThemeForm({
                          ...themeForm,
                          themePreset: key,
                          customPalette: { ...item.palette },
                        })
                      }
                      className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                        selected
                          ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20"
                          : "border-slate-200 bg-white hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className="h-7 w-7 shrink-0 rounded-lg border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${item.palette.heroFrom}, ${item.palette.darkAccent})`,
                        }}
                      />
                      <span className="text-xs font-bold text-slate-900">
                        {item.label}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setThemeForm({ ...themeForm, themePreset: "custom" })
                  }
                  className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition ${
                    themeForm.themePreset === "custom"
                      ? "border-teal-600 bg-teal-50/70 ring-2 ring-teal-500/20"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <span
                    className="h-7 w-7 shrink-0 rounded-lg border border-black/10"
                    style={{
                      background: `linear-gradient(135deg, ${themeForm.customPalette.heroFrom}, ${themeForm.customPalette.darkAccent})`,
                    }}
                  />
                  <span className="text-xs font-bold text-slate-900">
                    Custom Color Palette
                  </span>
                </button>
              </div>

              {/* Saved Custom Presets (Reusable Across Pharmacies) */}
              {savedPresets.length > 0 && (
                <div className="mt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Saved Custom Presets ({savedPresets.length})
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {savedPresets.map((preset) => (
                      <div
                        key={preset._id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setThemeForm({
                              themePreset: "custom",
                              layoutVariant: preset.layoutVariant,
                              customPalette: { ...preset.palette },
                            })
                          }
                          className="inline-flex items-center gap-2 text-left font-bold text-slate-800 hover:text-teal-700"
                        >
                          <span
                            className="h-4 w-4 rounded border border-black/10"
                            style={{
                              background: `linear-gradient(135deg, ${preset.palette.heroFrom}, ${preset.palette.darkAccent})`,
                            }}
                          />
                          <span>{preset.name}</span>
                          <span className="text-[10px] font-medium text-slate-500">
                            ({preset.layoutVariant})
                          </span>
                        </button>
                        <button
                          type="button"
                          title="Delete saved preset"
                          onClick={() => handleDeleteSavedPreset(preset._id)}
                          className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Custom 7-Color Palette Editor */}
            {themeForm.themePreset === "custom" && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">
                    Custom Palette Hex Colors
                  </p>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      placeholder="Preset name (e.g. Apollo Teal)"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-800"
                    />
                    <button
                      type="button"
                      disabled={savingPreset}
                      onClick={handleSaveCustomPreset}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {savingPreset ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <BookmarkPlus className="h-3 w-3" />
                      )}
                      Save as Preset
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      ["heroFrom", "Hero Gradient Start"],
                      ["heroTo", "Hero Gradient End"],
                      ["heroText", "Hero Heading Text"],
                      ["darkAccent", "Dark Accent / Buttons"],
                      ["softBg", "Soft Card / Badge Bg"],
                      ["softBorder", "Soft Card Border"],
                      ["badgeText", "Badge Accent Text"],
                    ] as [keyof ThemePalette, string][]
                  ).map(([field, label]) => (
                    <label
                      key={field}
                      className="flex flex-col gap-1 text-[11px] font-semibold text-slate-700"
                    >
                      <span>{label}</span>
                      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5">
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(
                              themeForm.customPalette[field]
                            )
                              ? themeForm.customPalette[field]
                              : "#84D83B"
                          }
                          onChange={(e) =>
                            setThemeForm({
                              ...themeForm,
                              customPalette: {
                                ...themeForm.customPalette,
                                [field]: e.target.value,
                              },
                            })
                          }
                          className="h-6 w-7 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <input
                          type="text"
                          value={themeForm.customPalette[field]}
                          onChange={(e) =>
                            setThemeForm({
                              ...themeForm,
                              customPalette: {
                                ...themeForm.customPalette,
                                [field]: e.target.value,
                              },
                            })
                          }
                          className="w-full font-mono text-[11px] text-slate-800 outline-none"
                        />
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {themeError && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {themeError}
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={savingTheme}
                onClick={() => setThemeEditRow(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingTheme}
                onClick={() => handleSaveTheme(false)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700 bg-white px-4 py-2 text-xs font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-60"
              >
                {savingTheme && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save Theme &amp; Layout
              </button>
              <button
                type="button"
                disabled={savingTheme}
                onClick={() => handleSaveTheme(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {savingTheme && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Save &amp; Open Site
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

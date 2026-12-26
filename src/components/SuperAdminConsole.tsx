"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  BookmarkPlus,
  Building2,
  ExternalLink,
  Eye,
  Globe,
  Loader2,
  LogOut,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { ComplianceStatus } from "@/lib/tenant";
import type { PharmacyDTO, StoreType } from "@/types/pharmacy";
import { UP_DISTRICTS } from "@/lib/up-districts";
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
}

export function SuperAdminConsole({
  initialPharmacies,
  initialPresets = [],
}: SuperAdminConsoleProps) {
  const router = useRouter();
  const showToast = useToast();
  const [pharmacies, setPharmacies] =
    useState<AdminPharmacyRow[]>(initialPharmacies);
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

  const [form, setForm] = useState({
    name: "",
    slug: "",
    customDomain: "",
    storeType: "retail" as StoreType,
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
        slug: form.slug,
        customDomain: form.customDomain || undefined,
        storeType: form.storeType,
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
      const okMsg = `Created ${data.pharmacy.name} (${data.pharmacy.storeType} mode). Owner can log in now.`;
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2 text-teal-700">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Super-Admin Console
              </span>
            </div>
            <h1 className="mt-0.5 text-xl font-extrabold text-slate-900">
              UP FSDA Multi-Tenant Pharmacy Manager
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunReminders}
              disabled={runningCron}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              {runningCron ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BellRing className="h-4 w-4" />
              )}
              Send Weekly Reminders Now
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(!showCreate)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              New Pharmacy / Hospital
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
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
              Each licensed store gets its own independent subdomain/custom
              domain, public page, QR standee, and owner dashboard.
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
                placeholder="Subdomain Slug (e.g. sharma-medical) *"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <input
                placeholder="Custom Domain (optional, e.g. sharmameds.in)"
                value={form.customDomain}
                onChange={(e) =>
                  setForm({ ...form, customDomain: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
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
              <input
                required
                type="password"
                placeholder="Owner Password *"
                value={form.ownerPassword}
                onChange={(e) =>
                  setForm({ ...form, ownerPassword: e.target.value })
                }
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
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
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                <th className="py-3 pr-3">Pharmacy</th>
                <th className="py-3 pr-3">Mode</th>
                <th className="py-3 pr-3">Theme &amp; Layout</th>
                <th className="py-3 pr-3">Subdomain / Custom Domain</th>
                <th className="py-3 pr-3">Compliance</th>
                <th className="py-3 pr-3 text-right">Meds</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pharmacies.map((p) => (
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
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No pharmacies yet. Click &ldquo;New Pharmacy / Hospital&rdquo;
                    or run <code>npm run seed</code>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>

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

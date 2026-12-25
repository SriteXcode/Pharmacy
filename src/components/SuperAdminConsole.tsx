"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  BellRing,
  Building2,
  ExternalLink,
  Globe,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { ComplianceStatus } from "@/lib/tenant";
import type { PharmacyDTO, StoreType } from "@/types/pharmacy";
import { UP_DISTRICTS } from "@/lib/up-districts";

export interface AdminPharmacyRow extends PharmacyDTO {
  medicineCount: number;
  compliance: ComplianceStatus;
  publicUrl: string;
}

interface SuperAdminConsoleProps {
  initialPharmacies: AdminPharmacyRow[];
}

export function SuperAdminConsole({
  initialPharmacies,
}: SuperAdminConsoleProps) {
  const router = useRouter();
  const [pharmacies, setPharmacies] =
    useState<AdminPharmacyRow[]>(initialPharmacies);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [runningCron, setRunningCron] = useState(false);
  const [message, setMessage] = useState("");
  const [pendingTypeSwitch, setPendingTypeSwitch] = useState<{
    row: AdminPharmacyRow;
    nextType: StoreType;
  } | null>(null);
  const [switchingType, setSwitchingType] = useState(false);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    customDomain: "",
    storeType: "retail" as StoreType,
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
        setMessage(data.error || "Could not create pharmacy.");
        return;
      }
      setShowCreate(false);
      setMessage(
        `Created ${data.pharmacy.name} (${data.pharmacy.storeType} mode). Owner can log in now.`
      );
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
        setMessage(`Switched ${row.name} to ${nextType.toUpperCase()} mode.`);
        setPendingTypeSwitch(null);
      } else {
        setMessage(`Failed to switch ${row.name} mode.`);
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
      setMessage(`Updated domain settings for ${row.name}.`);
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
      setMessage(`Deleted ${row.name}.`);
    }
  };

  const handleRunReminders = async () => {
    setRunningCron(true);
    setMessage("");
    try {
      const res = await fetch("/api/cron/weekly-reminders", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Reminder run failed.");
        return;
      }
      setMessage(
        `Processed ${data.processed} due/overdue pharmacies across VAPID Push, Email & WhatsApp.`
      );
    } finally {
      setRunningCron(false);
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
            </div>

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
                  <td colSpan={6} className="py-8 text-center text-slate-500">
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
    </div>
  );
}

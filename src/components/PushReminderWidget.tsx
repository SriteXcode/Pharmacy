"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Bell, BellOff, CheckCircle2, Loader2, Send } from "lucide-react";
import { useToast } from "@/components/ToastProvider";

interface PushReminderWidgetProps {
  pharmacyId: string;
}

const emptySubscribe = () => () => {};

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushReminderWidget({ pharmacyId }: PushReminderWidgetProps) {
  const supported = useSyncExternalStore(
    emptySubscribe,
    () => "serviceWorker" in navigator && "PushManager" in window,
    () => false
  );
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const toast = useToast();

  useEffect(() => {
    if (!supported) return;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => {});
  }, [supported]);

  const handleSubscribe = async () => {
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      const msg = "VAPID Public Key missing in environment.";
      setStatusMsg(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    setStatusMsg("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        const msg = "Notification permission denied on this device.";
        setStatusMsg(msg);
        toast.warning(msg);
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pharmacyId, subscription }),
      });

      if (!res.ok) {
        const d = await res.json();
        const msg = d.error || "Failed to save subscription.";
        setStatusMsg(msg);
        toast.error(msg);
        return;
      }

      setSubscribed(true);
      const okMsg = "This phone/browser is now subscribed for weekly reminders!";
      setStatusMsg(okMsg);
      toast.success(okMsg);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not enable push alerts.";
      setStatusMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleUnsubscribe = async () => {
    setLoading(true);
    setStatusMsg("");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pharmacyId, endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setSubscribed(false);
      const msg = "Push notifications disabled on this device.";
      setStatusMsg(msg);
      toast.info(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleSendTest = async () => {
    setLoading(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pharmacyId }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Test dispatch failed.";
        setStatusMsg(msg);
        toast.error(msg);
        return;
      }
      const r = data.result;
      const msg = `Web Push: ${r.webPush.sent} sent (${r.webPush.skippedReason || "ok"}) | Email: ${r.email.sent} sent (${r.email.skippedReason || "ok"})`;
      setStatusMsg(msg);
      toast.success(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Bell className="h-5 w-5 text-teal-700" />
            VAPID Phone Push Reminders (Free)
          </h3>
          <p className="mt-1 text-xs text-slate-600">
            Get automatic Day-5 & Day-7 stock update alerts directly on your
            Android phone or desktop browser (on iPhone, tap Share → Add to Home
            Screen first).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {supported ? (
            subscribed ? (
              <button
                type="button"
                onClick={handleUnsubscribe}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <BellOff className="h-4 w-4" />
                Disable Push on Device
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Bell className="h-4 w-4" />
                )}
                Enable Phone Push Alerts
              </button>
            )
          ) : (
            <span className="text-xs text-amber-700">
              Web Push not supported in this browser.
            </span>
          )}

          <button
            type="button"
            onClick={handleSendTest}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            <Send className="h-3.5 w-3.5" />
            Send Test Push & Mail
          </button>
        </div>
      </div>

      {subscribed && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          Active on this device
        </p>
      )}
      {statusMsg && (
        <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
          {statusMsg}
        </p>
      )}
    </div>
  );
}

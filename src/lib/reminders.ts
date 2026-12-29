import * as webpush from "web-push";
import nodemailer from "nodemailer";
import { connectDB } from "@/lib/db";
import { Pharmacy, type PharmacyDocument } from "@/models/Pharmacy";
import { PushSubscription } from "@/models/PushSubscription";
import { getComplianceStatus, getPharmacyPublicUrl } from "@/lib/tenant";

export interface ChannelResult {
  sent: number;
  failed: number;
  skippedReason?: string;
}

export interface ReminderDispatchResult {
  pharmacyId: string;
  pharmacyName: string;
  webPush: ChannelResult;
  email: ChannelResult;
  whatsapp: ChannelResult;
}

function configureWebPush(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@fsdacomply.in";
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subject, pub, priv);
  return true;
}

export async function sendWebPushReminder(
  pharmacy: PharmacyDocument,
  title: string,
  body: string,
  targetUrl: string
): Promise<ChannelResult> {
  if (!configureWebPush()) {
    return { sent: 0, failed: 0, skippedReason: "VAPID keys not configured" };
  }

  const subs = await PushSubscription.find({ pharmacyId: pharmacy._id });
  if (subs.length === 0) {
    return { sent: 0, failed: 0, skippedReason: "No subscribed devices" };
  }

  let sent = 0;
  let failed = 0;
  const payload = JSON.stringify({
    title,
    body,
    url: targetUrl,
    pharmacyName: pharmacy.name,
  });

  await Promise.all(
    subs.map(async (sub) => {
      if (!sub.keys?.p256dh || !sub.keys?.auth) return;
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
          },
          payload
        );
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscription.deleteOne({ _id: sub._id });
        }
      }
    })
  );

  return { sent, failed };
}

export async function sendEmailReminder(
  pharmacy: PharmacyDocument,
  subject: string,
  dashboardUrl: string,
  daysRemaining: number | null
): Promise<ChannelResult> {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const rawPass = process.env.SMTP_PASS || "";
  const pass = host?.toLowerCase().includes("gmail")
    ? rawPass.replace(/\s+/g, "")
    : rawPass.trim();
  const recipient = pharmacy.reminderEmail || pharmacy.email;

  if (!host || !user || !pass) {
    return { sent: 0, failed: 0, skippedReason: "SMTP not configured" };
  }
  if (!recipient) {
    return { sent: 0, failed: 0, skippedReason: "No email on pharmacy record" };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user, pass },
    });

    const urgency =
      daysRemaining === null || daysRemaining === 0
        ? "OVERDUE — Immediate Update Required"
        : `Due in ${daysRemaining} day(s)`;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || user,
      to: recipient,
      subject,
      text: [
        `UP FSDA Circular FSDA/OC/2026-27/3208 — Weekly Stock Reminder`,
        `Pharmacy: ${pharmacy.name} (${pharmacy.district})`,
        `Status: ${urgency}`,
        ``,
        `Please upload your latest medicine stock sheet in your dashboard to stay compliant:`,
        dashboardUrl,
        ``,
        `हिन्दी सूचना: कृपया 7-दिन की UP FSDA समय-सीमा से पहले अपना दवा स्टॉक अपडेट करें।`,
      ].join("\n"),
      html: `
        <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
          <h2 style="color:#0f766e;margin:0 0 8px;">UP FSDA Weekly Stock Reminder</h2>
          <p style="color:#475569;margin:0 0 16px;">Circular No. FSDA/OC/2026-27/3208</p>
          <div style="background:#f8fafc;padding:14px;border-radius:8px;margin-bottom:16px;">
            <p style="margin:0 0 6px;"><strong>Pharmacy:</strong> ${pharmacy.name}</p>
            <p style="margin:0 0 6px;"><strong>District:</strong> ${pharmacy.district}</p>
            <p style="margin:0;"><strong>Status:</strong> <span style="color:#b91c1c;font-weight:bold;">${urgency}</span></p>
          </div>
          <p style="color:#334155;">Under UP FSDA rules, your public medicine stock list must be refreshed every 7 days to avoid a 7-day show-cause notice.</p>
          <p style="color:#334155;"><strong>हिन्दी:</strong> लाइसेंस सुरक्षा हेतु कृपया हर 7 दिन में अपना दवा स्टॉक अपडेट करें।</p>
          <a href="${dashboardUrl}" style="display:inline-block;margin-top:12px;background:#0f766e;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold;">
            Update Stock Now
          </a>
        </div>
      `,
    });

    return { sent: 1, failed: 0 };
  } catch (err) {
    return {
      sent: 0,
      failed: 1,
      skippedReason: err instanceof Error ? err.message : "Email send failed",
    };
  }
}

export async function sendWhatsAppReminder(
  pharmacy: PharmacyDocument,
  dashboardUrl: string,
  daysRemaining: number | null
): Promise<ChannelResult> {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName =
    process.env.WHATSAPP_TEMPLATE_NAME || "fsda_weekly_stock_reminder";
  const templateLang = process.env.WHATSAPP_TEMPLATE_LANG || "en";
  const rawPhone = (pharmacy.reminderWhatsappNumber || pharmacy.phone || "").replace(
    /\D/g,
    ""
  );

  if (!token || !phoneNumberId) {
    return {
      sent: 0,
      failed: 0,
      skippedReason: "WhatsApp Cloud API not configured",
    };
  }
  if (!rawPhone) {
    return { sent: 0, failed: 0, skippedReason: "No WhatsApp number" };
  }

  const normalizedPhone =
    rawPhone.length === 10 ? `91${rawPhone}` : rawPhone;

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: normalizedPhone,
          type: "template",
          template: {
            name: templateName,
            language: { code: templateLang },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: pharmacy.proprietorName || "Owner" },
                  { type: "text", text: pharmacy.name },
                  { type: "text", text: String(daysRemaining ?? 0) },
                  { type: "text", text: dashboardUrl },
                ],
              },
            ],
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return { sent: 0, failed: 1, skippedReason: `Meta API ${res.status}: ${errText}` };
    }
    return { sent: 1, failed: 0 };
  } catch (err) {
    return {
      sent: 0,
      failed: 1,
      skippedReason: err instanceof Error ? err.message : "WhatsApp request failed",
    };
  }
}

export async function dispatchPharmacyReminders(
  pharmacy: PharmacyDocument,
  options?: { isTest?: boolean }
): Promise<ReminderDispatchResult> {
  const compliance = getComplianceStatus(pharmacy.lastStockUpdatedAt);
  const publicBase = getPharmacyPublicUrl(pharmacy);
  const dashboardUrl = `${publicBase}/dashboard`;

  const title = options?.isTest
    ? `Test Alert: ${pharmacy.name}`
    : compliance.state === "overdue" || compliance.state === "never_updated"
      ? `URGENT: Weekly Stock Overdue (${pharmacy.name})`
      : `UP FSDA Stock Update Due in ${compliance.daysRemaining} Day(s)`;

  const body = options?.isTest
    ? "Your phone weekly reminder notifications are active and working!"
    : `Update medicine stock for ${pharmacy.name} under Circular FSDA/OC/2026-27/3208 to avoid a show-cause notice.`;

  const [webPush, email, whatsapp] = await Promise.all([
    sendWebPushReminder(pharmacy, title, body, dashboardUrl),
    options?.isTest
      ? sendEmailReminder(
          pharmacy,
          `[Test] UP FSDA Compliance Reminder — ${pharmacy.name}`,
          dashboardUrl,
          compliance.daysRemaining
        )
      : sendEmailReminder(
          pharmacy,
          title,
          dashboardUrl,
          compliance.daysRemaining
        ),
    options?.isTest
      ? Promise.resolve<ChannelResult>({
          sent: 0,
          failed: 0,
          skippedReason: "WhatsApp templates skipped on push test",
        })
      : sendWhatsAppReminder(pharmacy, dashboardUrl, compliance.daysRemaining),
  ]);

  if (!options?.isTest) {
    await connectDB();
    await Pharmacy.updateOne(
      { _id: pharmacy._id },
      { $set: { lastReminderSentAt: new Date() } }
    );
  }

  return {
    pharmacyId: pharmacy._id.toString(),
    pharmacyName: pharmacy.name,
    webPush,
    email,
    whatsapp,
  };
}

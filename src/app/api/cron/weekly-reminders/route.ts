import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { Pharmacy } from "@/models/Pharmacy";
import {
  dispatchPharmacyReminders,
  type ReminderDispatchResult,
} from "@/lib/reminders";
import { recordActivity } from "@/lib/activity";

async function runWeeklyReminders(
  actorEmail: string,
  actorRole: "superadmin" | "system",
  targetPharmacyId: string | null = null
) {
  await connectDB();
  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);
  const twentyHoursAgo = new Date(Date.now() - 20 * 60 * 60 * 1000);

  const query: Record<string, unknown> = targetPharmacyId
    ? { _id: targetPharmacyId, isActive: true }
    : {
        isActive: true,
        $or: [
          { lastStockUpdatedAt: null },
          { lastStockUpdatedAt: { $lte: fiveDaysAgo } },
        ],
        $and: [
          {
            $or: [
              { lastReminderSentAt: null },
              { lastReminderSentAt: { $lte: twentyHoursAgo } },
            ],
          },
        ],
      };

  const duePharmacies = await Pharmacy.find(query).lean();
  const results: ReminderDispatchResult[] = [];

  for (const pharmacy of duePharmacies) {
    const res = await dispatchPharmacyReminders(pharmacy);
    results.push(res);
    await recordActivity({
      pharmacyId: pharmacy._id.toString(),
      actorEmail,
      actorRole,
      category: "reminders",
      action: "WEEKLY_REMINDER_DISPATCHED",
      summary: `Dispatched weekly reminder (Push: ${res.webPush.sent}, Email: ${res.email.sent}, WhatsApp: ${res.whatsapp.sent})`,
    });
  }

  return results;
}

// Meta WhatsApp Webhook verification handshake + Vercel Cron GET trigger
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token && challenge) {
    if (token === (process.env.WHATSAPP_VERIFY_TOKEN || "up_fsda_webhook_verify")) {
      return new NextResponse(challenge, { status: 200 });
    }
    return NextResponse.json({ error: "Verify token mismatch" }, { status: 403 });
  }

  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`) {
    const results = await runWeeklyReminders("vercel-cron", "system", null);
    return NextResponse.json({ processed: results.length, results });
  }

  return NextResponse.json({
    ok: true,
    message:
      "Authorized GET (Vercel Cron) or POST with CRON_SECRET to dispatch weekly reminders.",
  });
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  const session = await getSession();

  const isCronAuthorized =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;
  const isAdminAuthorized = session?.role === "superadmin";

  if (!isCronAuthorized && !isAdminAuthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const targetPharmacyId = body.pharmacyId ? String(body.pharmacyId) : null;

  const results = await runWeeklyReminders(
    session?.email || "cron-scheduler",
    session?.role === "superadmin" ? "superadmin" : "system",
    targetPharmacyId
  );

  return NextResponse.json({
    processed: results.length,
    results,
  });
}

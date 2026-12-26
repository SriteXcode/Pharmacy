import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { PushSubscription } from "@/models/PushSubscription";
import { recordActivity } from "@/lib/activity";

export async function POST(request: Request) {
  const session = await getSession();
  const body = await request.json();
  const pharmacyId = String(body.pharmacyId || "");
  const subscription = body.subscription;

  if (!canAccessPharmacy(session, pharmacyId)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (
    !subscription?.endpoint ||
    !subscription?.keys?.p256dh ||
    !subscription?.keys?.auth
  ) {
    return NextResponse.json(
      { error: "Invalid Web Push subscription payload." },
      { status: 400 }
    );
  }

  await connectDB();
  await PushSubscription.findOneAndUpdate(
    { pharmacyId, endpoint: subscription.endpoint },
    {
      $set: {
        pharmacyId,
        endpoint: subscription.endpoint,
        keys: {
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
        },
        userAgent: request.headers.get("user-agent") || "",
      },
    },
    { upsert: true, new: true }
  );

  await recordActivity({
    pharmacyId,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "reminders",
    action: "PUSH_DEVICE_SUBSCRIBED",
    summary: "Enabled VAPID phone/browser push reminders on a device",
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const session = await getSession();
  const body = await request.json();
  const pharmacyId = String(body.pharmacyId || "");
  const endpoint = String(body.endpoint || "");

  if (!canAccessPharmacy(session, pharmacyId)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  await PushSubscription.deleteOne({ pharmacyId, endpoint });
  await recordActivity({
    pharmacyId,
    actorEmail: session?.email || "owner",
    actorRole: session?.role === "superadmin" ? "superadmin" : "owner",
    category: "reminders",
    action: "PUSH_DEVICE_UNSUBSCRIBED",
    summary: "Disabled VAPID phone/browser push reminders on a device",
  });
  return NextResponse.json({ ok: true });
}

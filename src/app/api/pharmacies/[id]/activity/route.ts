import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { canAccessPharmacy, getSession } from "@/lib/auth";
import { ActivityLog } from "@/models/ActivityLog";
import { serializeActivityLog } from "@/lib/serializers";
import {
  getRootDomain,
  resolvePharmacyByHost,
} from "@/lib/tenant";

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stripPort(host: string): string {
  return host.toLowerCase().trim().split(":")[0];
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!canAccessPharmacy(session, id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Enforce strict subdomain/custom-domain isolation on activity log reads
  const hostHeader = request.headers.get("host");
  if (hostHeader) {
    const hostNoPort = stripPort(hostHeader);
    const rootNoPort = stripPort(getRootDomain());
    const isRootPlatform =
      hostNoPort === rootNoPort ||
      hostNoPort === `www.${rootNoPort}` ||
      hostNoPort === "127.0.0.1";

    if (!isRootPlatform) {
      const tenantDoc = hostNoPort.endsWith(`.${rootNoPort}`)
        ? await resolvePharmacyByHost(
            "sub",
            hostNoPort.slice(0, -(rootNoPort.length + 1))
          )
        : await resolvePharmacyByHost("domain", hostNoPort);

      if (!tenantDoc || tenantDoc._id.toString() !== id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }
  }

  const url = new URL(request.url);
  const category = url.searchParams.get("category")?.trim() || "all";
  const q = url.searchParams.get("q")?.trim() || "";
  const page = Math.max(1, Number(url.searchParams.get("page") || 1) || 1);
  const limit = Math.min(
    Math.max(1, Number(url.searchParams.get("limit") || 20) || 20),
    100
  );
  const skip = (page - 1) * limit;

  await connectDB();
  const filter: Record<string, unknown> = { pharmacyId: id };
  if (category && category !== "all") {
    filter.category = category;
  }
  if (q) {
    const rx = new RegExp(escapeRegex(q), "i");
    filter.$or = [{ summary: rx }, { action: rx }, { actorEmail: rx }];
  }

  const [rows, total] = await Promise.all([
    ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return NextResponse.json({
    activities: rows.map(serializeActivityLog),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
}

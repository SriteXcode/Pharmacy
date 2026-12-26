import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import {
  CustomThemePreset,
  type CustomThemePresetDocument,
} from "@/models/CustomThemePreset";
import type { LayoutVariantKey } from "@/lib/theme-presets";

const VALID_LAYOUTS = new Set<LayoutVariantKey>([
  "modern-cards",
  "clinical-table",
  "compact-mobile",
]);

function serializePreset(doc: CustomThemePresetDocument) {
  return {
    _id: doc._id.toString(),
    name: doc.name,
    layoutVariant: doc.layoutVariant || "modern-cards",
    palette: {
      heroFrom: doc.palette?.heroFrom || "#A7EC68",
      heroTo: doc.palette?.heroTo || "#84D83B",
      heroText: doc.palette?.heroText || "#0D2709",
      darkAccent: doc.palette?.darkAccent || "#143310",
      softBg: doc.palette?.softBg || "#F7FEE7",
      softBorder: doc.palette?.softBorder || "#BBF7D0",
      badgeText: doc.palette?.badgeText || "#15803D",
    },
  };
}

export async function GET() {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const docs = await CustomThemePreset.find()
    .sort({ createdAt: -1 })
    .lean<CustomThemePresetDocument[]>();

  return NextResponse.json({
    presets: docs.map(serializePreset),
  });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "superadmin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const name = String(body.name || "").trim();
  if (!name) {
    return NextResponse.json(
      { error: "Preset name is required." },
      { status: 400 }
    );
  }

  const p = (body.palette || {}) as Record<string, unknown>;
  const rawLayout = String(body.layoutVariant || "") as LayoutVariantKey;
  const layoutVariant: LayoutVariantKey = VALID_LAYOUTS.has(rawLayout)
    ? rawLayout
    : "modern-cards";

  await connectDB();
  const created = await CustomThemePreset.create({
    name,
    layoutVariant,
    palette: {
      heroFrom: String(p.heroFrom || "#A7EC68"),
      heroTo: String(p.heroTo || "#84D83B"),
      heroText: String(p.heroText || "#0D2709"),
      darkAccent: String(p.darkAccent || "#143310"),
      softBg: String(p.softBg || "#F7FEE7"),
      softBorder: String(p.softBorder || "#BBF7D0"),
      badgeText: String(p.badgeText || "#15803D"),
    },
    createdBy: session.email,
  });

  return NextResponse.json(
    {
      preset: serializePreset(created.toObject() as CustomThemePresetDocument),
    },
    { status: 201 }
  );
}

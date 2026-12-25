import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { connectDB } from "@/lib/db";
import { Pharmacy } from "@/models/Pharmacy";

function exampleValueForField(field: {
  label: string;
  type?: string;
}): string | number {
  const lower = field.label.toLowerCase();
  if (field.type === "date" || lower.includes("expir")) {
    return "2028-12-31";
  }
  if (field.type === "number" || lower.includes("gst") || lower.includes("hsn")) {
    return lower.includes("gst") ? 12 : 3004;
  }
  if (lower.includes("batch")) return "BT-2026-01";
  if (lower.includes("rack") || lower.includes("shelf")) return "A-12";
  if (lower.includes("schedule")) return "Schedule H";
  return `Sample ${field.label}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  await connectDB();
  const pharmacy = await Pharmacy.findById(id).lean();
  const isHospital = pharmacy?.storeType === "hospital";
  const customFields = (pharmacy?.medicineFields || []) as {
    key: string;
    label: string;
    type?: string;
  }[];

  const baseRows: Record<string, string | number>[] = isHospital
    ? [
        {
          BrandName: "Augmentin 625 Duo",
          GenericSalt: "Amoxycillin (500mg) + Clavulanic Acid (125mg)",
          Manufacturer: "GSK Pharmaceuticals",
          PackSize: "Strip of 10 tablets",
          Category: "Antibiotics",
          StockStatus: "IN_STOCK",
          Quantity: 45,
          PTR: 142.5,
          PTC: 178.0,
          MRP: 201.71,
        },
        {
          BrandName: "Pan-D",
          GenericSalt: "Pantoprazole (40mg) + Domperidone (30mg)",
          Manufacturer: "Alkem Laboratories",
          PackSize: "Strip of 15 capsules",
          Category: "Fever & Pain",
          StockStatus: "LOW_STOCK",
          Quantity: 6,
          PTR: 135.0,
          PTC: 168.0,
          MRP: 199.0,
        },
      ]
    : [
        {
          BrandName: "Dolo 650",
          GenericSalt: "Paracetamol (650mg)",
          Manufacturer: "Micro Labs Ltd",
          PackSize: "Strip of 15 tablets",
          Category: "Fever & Pain",
          StockStatus: "IN_STOCK",
          Quantity: 120,
          MRP: 33.76,
        },
        {
          BrandName: "Azithral 500",
          GenericSalt: "Azithromycin (500mg)",
          Manufacturer: "Alembic Pharmaceuticals",
          PackSize: "Strip of 5 tablets",
          Category: "Antibiotics",
          StockStatus: "LOW_STOCK",
          Quantity: 8,
          MRP: 132.45,
        },
      ];

  const rows = baseRows.map((row) => {
    const extended: Record<string, string | number> = { ...row };
    for (const field of customFields) {
      if (field.label && !(field.label in extended)) {
        extended[field.label] = exampleValueForField(field);
      }
    }
    return extended;
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "WeeklyStock");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  const fileName = isHospital
    ? "up-fsda-hospital-stock-template.xlsx"
    : "up-fsda-retail-stock-template.xlsx";

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}

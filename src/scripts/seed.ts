import { readFileSync, existsSync } from "fs";
import path from "path";
import mongoose from "mongoose";
import { hashPassword } from "../lib/auth";
import { Pharmacy } from "../models/Pharmacy";
import { User } from "../models/User";
import { Medicine } from "../models/Medicine";
import { StockUpdateLog } from "../models/StockUpdateLog";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const rawVal = trimmed.slice(eqIndex + 1).trim();
    const value = rawVal.replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

const DEMO_MEDICINES = [
  {
    brandName: "Dolo 650",
    genericSalt: "Paracetamol (650mg)",
    manufacturer: "Micro Labs Ltd",
    packSize: "Strip of 15 tablets",
    category: "Fever & Pain",
    stockStatus: "IN_STOCK" as const,
    quantity: 140,
    ptr: 22.8,
    ptc: 29.0,
    mrp: 33.76,
  },
  {
    brandName: "Augmentin 625 Duo",
    genericSalt: "Amoxycillin (500mg) + Clavulanic Acid (125mg)",
    manufacturer: "GSK Pharmaceuticals",
    packSize: "Strip of 10 tablets",
    category: "Antibiotics",
    stockStatus: "IN_STOCK" as const,
    quantity: 68,
    ptr: 142.5,
    ptc: 178.0,
    mrp: 201.71,
  },
  {
    brandName: "Glycomet-GP 1",
    genericSalt: "Glimepiride (1mg) + Metformin (500mg)",
    manufacturer: "USV Pvt Ltd",
    packSize: "Strip of 15 tablets",
    category: "Diabetes Care",
    stockStatus: "IN_STOCK" as const,
    quantity: 92,
    ptr: 88.2,
    ptc: 112.0,
    mrp: 124.5,
  },
  {
    brandName: "Pan-D",
    genericSalt: "Pantoprazole (40mg) + Domperidone (30mg)",
    manufacturer: "Alkem Laboratories",
    packSize: "Strip of 15 capsules",
    category: "Fever & Pain",
    stockStatus: "IN_STOCK" as const,
    quantity: 74,
    ptr: 135.0,
    ptc: 168.0,
    mrp: 199.0,
  },
  {
    brandName: "Azithral 500",
    genericSalt: "Azithromycin (500mg)",
    manufacturer: "Alembic Pharmaceuticals",
    packSize: "Strip of 5 tablets",
    category: "Antibiotics",
    stockStatus: "LOW_STOCK" as const,
    quantity: 7,
    ptr: 94.0,
    ptc: 118.0,
    mrp: 132.45,
  },
  {
    brandName: "Shelcal 500",
    genericSalt: "Calcium (500mg) + Vitamin D3 (250IU)",
    manufacturer: "Torrent Pharmaceuticals",
    packSize: "Strip of 15 tablets",
    category: "Cardiac",
    stockStatus: "IN_STOCK" as const,
    quantity: 52,
    ptr: 98.4,
    ptc: 124.0,
    mrp: 138.6,
  },
  {
    brandName: "Montair-LC",
    genericSalt: "Montelukast (10mg) + Levocetirizine (5mg)",
    manufacturer: "Cipla Ltd",
    packSize: "Strip of 10 tablets",
    category: "Respiratory",
    stockStatus: "IN_STOCK" as const,
    quantity: 45,
    ptr: 151.0,
    ptc: 190.0,
    mrp: 215.0,
  },
  {
    brandName: "Moxicip Eye Drops",
    genericSalt: "Moxifloxacin (0.5% w/v)",
    manufacturer: "Cipla Ltd",
    packSize: "Bottle of 5 ml",
    category: "Eye Care",
    stockStatus: "OUT_OF_STOCK" as const,
    quantity: 0,
    ptr: 78.0,
    ptc: 98.0,
    mrp: 110.5,
  },
  {
    brandName: "Telma 40",
    genericSalt: "Telmisartan (40mg)",
    manufacturer: "Glenmark Pharmaceuticals",
    packSize: "Strip of 15 tablets",
    category: "Cardiac",
    stockStatus: "IN_STOCK" as const,
    quantity: 55,
    ptr: 152.0,
    ptc: 192.0,
    mrp: 224.0,
  },
  {
    brandName: "Ecosprin 75",
    genericSalt: "Aspirin (75mg)",
    manufacturer: "USV Pvt Ltd",
    packSize: "Strip of 14 tablets",
    category: "Cardiac",
    stockStatus: "IN_STOCK" as const,
    quantity: 110,
    ptr: 3.9,
    ptc: 4.8,
    mrp: 5.5,
  },
  {
    brandName: "Asthalin Inhaler",
    genericSalt: "Salbutamol (100mcg)",
    manufacturer: "Cipla Ltd",
    packSize: "200 MDI Inhaler",
    category: "Respiratory",
    stockStatus: "IN_STOCK" as const,
    quantity: 26,
    ptr: 112.0,
    ptc: 140.0,
    mrp: 162.8,
  },
  {
    brandName: "Metolar XR 50",
    genericSalt: "Metoprolol Succinate (50mg)",
    manufacturer: "Cipla Ltd",
    packSize: "Strip of 15 tablets",
    category: "Cardiac",
    stockStatus: "LOW_STOCK" as const,
    quantity: 5,
    ptr: 68.0,
    ptc: 86.0,
    mrp: 102.0,
  },
];

async function seed() {
  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("MONGODB_URI is required in .env.local to run seed.");
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB.");

  const adminEmail = (process.env.ADMIN_EMAIL || "admin@fsdacomply.in")
    .toLowerCase()
    .trim();
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin@12345";

  await User.findOneAndUpdate(
    { email: adminEmail },
    {
      $set: {
        name: "Platform Super Admin",
        email: adminEmail,
        passwordHash: await hashPassword(adminPassword),
        role: "superadmin",
        pharmacyId: null,
      },
    },
    { upsert: true }
  );

  // 1. Sample Retail Medical Store
  const retailPharmacy = await Pharmacy.findOneAndUpdate(
    { slug: "sharma-medical" },
    {
      $setOnInsert: {
        name: "Sharma Medical & Chemist Store",
        slug: "sharma-medical",
        storeType: "retail",
        isActive: true,
        themeColor: "#84D83B",
        tagline: "Genuine Medicines & 24x7 Emergency Chemist",
        proprietorName: "Anil Kumar Verma",
        address: "Shop No. 14, Kapoorthala Road, Aliganj",
        district: "Lucknow",
        pincode: "226024",
        phone: "+91 9839000111",
        email: "sharma@demo.in",
        reminderEmail: "sharma@demo.in",
        reminderWhatsappNumber: "919839000111",
        licences: [
          {
            formType: "Form 20",
            licenceNumber: "UP-LKO-20-10482",
            validFrom: "01-Apr-2024",
            validUpto: "31-Mar-2029",
          },
          {
            formType: "Form 21",
            licenceNumber: "UP-LKO-21-10483",
            validFrom: "01-Apr-2024",
            validUpto: "31-Mar-2029",
          },
          {
            formType: "Form 20B",
            licenceNumber: "UP-LKO-20B-22014",
            validFrom: "01-Apr-2024",
            validUpto: "31-Mar-2029",
          },
        ],
        pharmacists: [
          {
            fullName: "Dr. Rajesh Kumar Sharma",
            qualification: "B.Pharm",
            uppcRegNumber: "UPPC-2024-88421",
            dutyTimings: "9:00 AM - 9:00 PM (Mon-Sun)",
            isOnDuty: true,
            photoUrl: "",
          },
        ],
        lastStockUpdatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  await User.findOneAndUpdate(
    { email: "sharma@demo.in" },
    {
      $set: {
        name: "Anil Kumar Verma",
        email: "sharma@demo.in",
        passwordHash: await hashPassword("Demo@12345"),
        role: "owner",
        pharmacyId: retailPharmacy._id,
      },
    },
    { upsert: true }
  );

  const retailMedCount = await Medicine.countDocuments({
    pharmacyId: retailPharmacy._id,
  });
  if (retailMedCount === 0) {
    await Medicine.insertMany(
      DEMO_MEDICINES.map((m) => ({
        pharmacyId: retailPharmacy._id,
        brandName: m.brandName,
        genericSalt: m.genericSalt,
        manufacturer: m.manufacturer,
        packSize: m.packSize,
        category: m.category,
        stockStatus: m.stockStatus,
        quantity: m.quantity,
        mrp: m.mrp,
      }))
    );
    await StockUpdateLog.create({
      pharmacyId: retailPharmacy._id,
      updatedBy: "seed",
      itemCount: DEMO_MEDICINES.length,
      source: "seed",
      notes: "Initial demo retail stock",
    });
  }

  // 2. Sample Hospital / Indoor Pharmacy (with PTR, PTC, MRP)
  const hospitalPharmacy = await Pharmacy.findOneAndUpdate(
    { slug: "arogya-hospital" },
    {
      $setOnInsert: {
        name: "Arogya Medical & Hospital Pharmacy",
        slug: "arogya-hospital",
        storeType: "hospital",
        isActive: true,
        themeColor: "#84D83B",
        tagline: "24-Hour Hospital & IPD/OPD Pharmacy • PTR/PTC/MRP Disclosed",
        proprietorName: "Anil Kumar Verma",
        address: "Shop 4, Civil Lines Road, Near District Hospital",
        district: "Azamgarh",
        pincode: "276001",
        phone: "+91 9839000222",
        email: "hospital@demo.in",
        reminderEmail: "hospital@demo.in",
        reminderWhatsappNumber: "919839000222",
        licences: [
          {
            formType: "Form 20",
            licenceNumber: "UP-AZM-20-10482",
            validFrom: "01-Apr-2024",
            validUpto: "31-Mar-2029",
          },
          {
            formType: "Form 21",
            licenceNumber: "UP-AZM-21-10483",
            validFrom: "01-Apr-2024",
            validUpto: "31-Mar-2029",
          },
          {
            formType: "Form 20B",
            licenceNumber: "UP-AZM-20B-22014",
            validFrom: "01-Apr-2024",
            validUpto: "31-Mar-2029",
          },
        ],
        pharmacists: [
          {
            fullName: "Dr. Rajesh Kumar Sharma",
            qualification: "B.Pharm",
            uppcRegNumber: "UPPC-2024-88421",
            dutyTimings: "9:00 AM - 9:00 PM (Mon-Sun)",
            isOnDuty: true,
            photoUrl: "",
          },
        ],
        lastStockUpdatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  await User.findOneAndUpdate(
    { email: "hospital@demo.in" },
    {
      $set: {
        name: "Anil Kumar Verma",
        email: "hospital@demo.in",
        passwordHash: await hashPassword("Demo@12345"),
        role: "owner",
        pharmacyId: hospitalPharmacy._id,
      },
    },
    { upsert: true }
  );

  const hospitalMedCount = await Medicine.countDocuments({
    pharmacyId: hospitalPharmacy._id,
  });
  if (hospitalMedCount === 0) {
    await Medicine.insertMany(
      DEMO_MEDICINES.map((m) => ({
        ...m,
        pharmacyId: hospitalPharmacy._id,
      }))
    );
    await StockUpdateLog.create({
      pharmacyId: hospitalPharmacy._id,
      updatedBy: "seed",
      itemCount: DEMO_MEDICINES.length,
      source: "seed",
      notes: "Initial demo hospital stock with PTR/PTC/MRP",
    });
  }

  console.log("Seed complete:");
  console.log(`- Super-Admin: ${adminEmail} / ${adminPassword}`);
  console.log("- Retail Demo: /p/sharma-medical (owner: sharma@demo.in / Demo@12345)");
  console.log(
    "- Hospital Demo: /p/arogya-hospital (owner: hospital@demo.in / Demo@12345)"
  );

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});

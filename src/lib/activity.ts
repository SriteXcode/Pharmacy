import { connectDB } from "@/lib/db";
import { ActivityLog } from "@/models/ActivityLog";
import type { ActivityCategory } from "@/types/pharmacy";

interface RecordActivityInput {
  pharmacyId: string;
  actorEmail: string;
  actorRole?: "owner" | "superadmin" | "system";
  category: ActivityCategory;
  action: string;
  summary: string;
  details?: Record<string, unknown> | null;
}

/** Writes an immutable audit/activity entry for the pharmacy owner's log. */
export async function recordActivity(input: RecordActivityInput): Promise<void> {
  try {
    await connectDB();
    await ActivityLog.create({
      pharmacyId: input.pharmacyId,
      actorEmail: input.actorEmail,
      actorRole: input.actorRole || "owner",
      category: input.category,
      action: input.action,
      summary: input.summary,
      details: input.details ?? null,
    });
  } catch (err) {
    console.error("Failed to record activity log:", err);
  }
}

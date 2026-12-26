import { ensureDefaultPlans } from "@/models/PlanConfig";
import {
  DEFAULT_PLANS,
  hasPlanFeature,
  PLAN_FEATURE_META,
  type PlanDTO,
  type PlanFeatureKey,
  type PlanTierKey,
} from "@/lib/plans";

export async function resolvePharmacyPlanConfig(pharmacy: {
  planTier?: string;
  storeType?: string;
}): Promise<{ activePlan: PlanDTO; allPlans: PlanDTO[] }> {
  const allPlans = await ensureDefaultPlans();
  const fallbackTier: PlanTierKey =
    pharmacy.storeType === "hospital" ? "hospital_pro" : "retail_basic";
  const targetTier = (pharmacy.planTier as PlanTierKey) || fallbackTier;
  const activePlan =
    allPlans.find((p) => p.tier === targetTier) ||
    allPlans[0] ||
    DEFAULT_PLANS[0];

  return { activePlan, allPlans };
}

export async function assertPharmacyFeature(
  pharmacy: {
    planTier?: string;
    planStatus?: string;
    storeType?: string;
  },
  featureKey: PlanFeatureKey,
  isSuperAdmin = false
): Promise<{
  allowed: boolean;
  reason?: string;
  activePlan: PlanDTO;
}> {
  const { activePlan } = await resolvePharmacyPlanConfig(pharmacy);

  if (isSuperAdmin) {
    return { allowed: true, activePlan };
  }

  if (pharmacy.planStatus === "expired") {
    return {
      allowed: false,
      activePlan,
      reason:
        "Your pharmacy plan has expired. Contact support to renew and unlock dashboard features.",
    };
  }

  if (!hasPlanFeature(activePlan, featureKey, pharmacy.planStatus)) {
    const meta = PLAN_FEATURE_META.find((m) => m.key === featureKey);
    return {
      allowed: false,
      activePlan,
      reason: `${meta?.label || "This feature"} requires an upgraded plan (${meta?.minSuggestedPlan || "Retail Pro"}). Contact support to upgrade.`,
    };
  }

  return { allowed: true, activePlan };
}

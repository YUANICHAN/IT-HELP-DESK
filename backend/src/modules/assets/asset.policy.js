import { buildCapabilityScopeFilter, hasDepartmentCapability } from "../access/scopeFilters.js";
import { AssetAssignment } from "./assetAssignment.model.js";

const OPERATIONAL_ROLES = ["TECHNICIAN", "ADMINISTRATOR"];

export function canManageAssets(auth, department) {
  return (
    OPERATIONAL_ROLES.includes(auth.user.role) &&
    hasDepartmentCapability(auth, "asset_manage", department)
  );
}

export function assetView(auth, asset) {
  if (canManageAssets(auth, asset.department)) return "MANAGER";
  if (
    OPERATIONAL_ROLES.includes(auth.user.role) &&
    (hasDepartmentCapability(auth, "support", asset.department) ||
      hasDepartmentCapability(auth, "department_supervise", asset.department))
  ) {
    return "SCOPED";
  }
  return "OWN";
}

export async function assetAccessFilter(auth, session = null) {
  const own = await AssetAssignment.find({
    organization: auth.user.organizationId,
    custodian: auth.user.id,
    returnedAt: null,
  })
    .select("asset")
    .session(session)
    .lean();

  const capabilities = OPERATIONAL_ROLES.includes(auth.user.role)
    ? ["asset_manage", "support", "department_supervise"]
    : [];

  return {
    organization: auth.user.organizationId,
    $or: [
      { _id: { $in: own.map((a) => a.asset) } },
      ...capabilities.map((c) => buildCapabilityScopeFilter(auth, c)),
    ],
  };
} 
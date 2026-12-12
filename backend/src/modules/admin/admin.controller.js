import { asyncHandler } from "../../shared/errors/app-error.js";
import { adminAuditLogs, adminOverview } from "./admin.service.js";
import { parseAuditLogFilters } from "./admin.validation.js";

export const getAdminOverview = asyncHandler(async (req, res) => {
  const overview = await adminOverview(req.auth);
  res.status(200).json({ data: { overview } });
});

export const getAdminAuditLogs = asyncHandler(async (req, res) => {
  const filters = parseAuditLogFilters(req.query);
  const audit = await adminAuditLogs(req.auth, filters);
  res.status(200).json({ data: { audit } });
});

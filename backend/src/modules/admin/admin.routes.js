import { Router } from "express";
import { requireRole } from "../../middleware/authorize.js";
import { authenticate, requirePasswordChangeComplete } from "../../middleware/authenticate.js";
import { getAdminAuditLogs, getAdminOverview } from "./admin.controller.js";
import { asyncHandler } from "../../shared/errors/app-error.js";
import { employeeRecord } from "../users/employeeDetail.service.js";

const router = Router();

router.use(authenticate, requireRole("ADMINISTRATOR"));
router.get("/overview", getAdminOverview);
router.get("/audit-logs", getAdminAuditLogs);
router.get("/records/:kind/:recordId", requirePasswordChangeComplete, asyncHandler(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ data: await employeeRecord(req.auth.user.organizationId, req.params.kind, req.params.recordId) });
}));

export default router;

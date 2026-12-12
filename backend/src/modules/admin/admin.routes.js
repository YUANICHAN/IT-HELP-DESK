import { Router } from "express";
import { requireRole } from "../../middleware/authorize.js";
import { authenticate } from "../../middleware/authenticate.js";
import { getAdminAuditLogs, getAdminOverview } from "./admin.controller.js";

const router = Router();

router.use(authenticate, requireRole("ADMINISTRATOR"));
router.get("/overview", getAdminOverview);
router.get("/audit-logs", getAdminAuditLogs);

export default router;

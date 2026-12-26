import { Router } from "express";
import { authenticate, requirePasswordChangeComplete } from "../../middleware/authenticate.js";
import { requireRole } from "../../middleware/authorize.js";
import { csrfProtection } from "../../middleware/csrfProtection.js";
import { AppError, asyncHandler } from "../../shared/errors/app-error.js";
import { requestClientMetadata } from "../auth/session.service.js";
import { resetEmployeePassword, updateEmployee } from "./adminUsers.service.js";
import { employeeProfile, employeeTickets, employeeAssets, employeeActivity, employeePagination } from "./employeeDetail.service.js";

const router = Router();
const resetAttempts = new Map();
const RESET_WINDOW_MS = 15 * 60 * 1000;

function passwordResetRateLimit(req, res, next) {
  const now = Date.now();
  for (const [key, entry] of resetAttempts) {
    if (entry.resetAt <= now) resetAttempts.delete(key);
  }
  const key = req.auth.user.id;
  const entry = resetAttempts.get(key) || { count: 0, resetAt: now + RESET_WINDOW_MS };
  if (entry.count >= 5) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil((entry.resetAt - now) / 1000))));
    return next(new AppError(429, "PASSWORD_RESET_RATE_LIMITED", "Too many password reset attempts. Try again later."));
  }
  entry.count += 1;
  resetAttempts.set(key, entry);
  res.on("finish", () => { if (res.statusCode === 200) resetAttempts.delete(key); });
  return next();
}

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
router.use(authenticate, requirePasswordChangeComplete, requireRole("ADMINISTRATOR"));

router.get("/:userId", asyncHandler(async (req, res) => {
  employeePagination(req.query);
  res.json({ data: await employeeProfile(req.auth.user.organizationId, req.params.userId) });
}));
for (const [path, read] of [["tickets", employeeTickets], ["assets", employeeAssets], ["activity", employeeActivity]]) {
  router.get(`/:userId/${path}`, asyncHandler(async (req, res) => {
    res.json({ data: await read(req.auth.user.organizationId, req.params.userId, req.query) });
  }));
}

function context(req) {
  return {
    actor: { ...req.auth.user, sessionId: req.auth.session.id },
    userId: req.params.userId,
    body: req.body,
    metadata: requestClientMetadata(req),
  };
}

router.patch("/:userId", csrfProtection, asyncHandler(async (req, res) => {
  res.json({ data: await updateEmployee(context(req)) });
}));
router.post("/:userId/reset-password", csrfProtection, passwordResetRateLimit, asyncHandler(async (req, res) => {
  res.json({ data: await resetEmployeePassword(context(req)) });
}));

export default router;

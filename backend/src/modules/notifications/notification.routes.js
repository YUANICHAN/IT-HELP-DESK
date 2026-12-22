import { Router } from "express";
import {
  authenticate,
  requirePasswordChangeComplete,
} from "../../middleware/authenticate.js";
import { csrfProtection } from "../../middleware/csrfProtection.js";
import { asyncHandler } from "../../shared/errors/app-error.js";
import { list, read, readAll, remove } from "./notification.controller.js";

const router = Router();
router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
router.use(authenticate);
router.use(requirePasswordChangeComplete);
router.get("/", asyncHandler(list));
router.post("/read-all", csrfProtection, asyncHandler(readAll));
router.post("/:id/read", csrfProtection, asyncHandler(read));
router.delete("/:id", csrfProtection, asyncHandler(remove));

export default router;

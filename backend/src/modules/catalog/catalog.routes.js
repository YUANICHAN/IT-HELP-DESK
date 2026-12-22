import { Router } from "express";
import {
  authenticate,
  requirePasswordChangeComplete,
} from "../../middleware/authenticate.js";
import { asyncHandler } from "../../shared/errors/app-error.js";
import { ServiceItem } from "./serviceItem.model.js";
import { URGENCY_LEVELS } from "../tickets/ticket.model.js";

const router = Router();

router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
router.use(authenticate);
router.use(requirePasswordChangeComplete);

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const items = await ServiceItem.find({
      organization: req.auth.user.organizationId,
      isActive: true,
    })
      .select("code name description ticketType requiresApproval assetPolicy")
      .sort({ name: 1, _id: 1 })
      .lean();

    res.status(200).json({
      data: {
        items: items.map((item) => ({
          id: item._id.toString(),
          code: item.code,
          name: item.name,
          description: item.description || null,
          ticketType: item.ticketType,
          requiresApproval: Boolean(item.requiresApproval),
          assetPolicy: item.assetPolicy || "NONE",
          allowedUrgencies: URGENCY_LEVELS,
        })),
      },
    });
  }),
);

export default router;

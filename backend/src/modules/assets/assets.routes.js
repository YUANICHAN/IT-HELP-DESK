import { Router } from "express";
import { authenticate, requirePasswordChangeComplete } from "../../middleware/authenticate.js";
import { csrfProtection } from "../../middleware/csrfProtection.js";
import { AppError, asyncHandler } from "../../shared/errors/app-error.js";
import { Department } from "../organization/department.model.js";
import { Location } from "../organization/location.model.js";
import { User } from "../users/user.model.js";
import { command, list, detail, history, summary } from "./asset.controller.js";

const router = Router();
router.use(authenticate, requirePasswordChangeComplete, (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

router.get(
  "/directory",
  asyncHandler(async (req, res) => {
    const role = req.auth?.user?.role;
    if (!["TECHNICIAN", "ADMINISTRATOR"].includes(role)) {
      throw new AppError(403, "FORBIDDEN", "Operational role required.");
    }

    const orgId = req.auth.user.organizationId;
    const [users, departments, locations] = await Promise.all([
      User.find({ organization: orgId, accountStatus: "ACTIVE" })
        .select("displayName email role department avatarUrl")
        .sort({ displayName: 1 })
        .lean(),
      Department.find({ organization: orgId, isActive: true })
        .select("name code")
        .sort({ name: 1 })
        .lean(),
      Location.find({ organization: orgId, isActive: true })
        .select("name code department")
        .sort({ name: 1 })
        .lean(),
    ]);

    res.json({
      data: {
        users: users.map((u) => ({
          id: u._id.toString(),
          displayName: u.displayName,
          avatarUrl: u.avatarUrl || null,
          email: u.email,
          role: u.role,
          departmentId: u.department ? u.department.toString() : null,
        })),
        departments: departments.map((d) => ({
          id: d._id.toString(),
          name: d.name,
          code: d.code,
        })),
        locations: locations.map((l) => ({
          id: l._id.toString(),
          name: l.name,
          code: l.code || null,
          departmentId: l.department ? l.department.toString() : null,
        })),
      },
    });
  }),
);

router.get("/", list(false));
router.post("/", csrfProtection, command("create"));
router.get("/summary", summary);
router.get("/selectable", list(true));
router.get("/:assetId", detail);
router.patch("/:assetId", csrfProtection, command("patch"));
for (const action of ["assign", "return", "state"]) router.post(`/:assetId/${action}`, csrfProtection, command(action));
for (const kind of ["custody", "events", "tickets"]) router.get(`/:assetId/${kind}`, history(kind));
export default router;

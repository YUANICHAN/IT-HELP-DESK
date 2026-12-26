import mongoose from "mongoose";
import { requestClientMetadata } from "../auth/session.service.js";
import { requireExactObject, requireString } from "../../shared/http/request-validation.js";
import { AppError } from "../../shared/errors/app-error.js";
import { User } from "../users/user.model.js";
import { Department } from "../organization/department.model.js";
import { AssetAssignment } from "../assets/assetAssignment.model.js";
import { Ticket } from "../tickets/ticket.model.js";
import {
  createAccessGrant,
  listAccessGrants,
  revokeAccessGrant,
} from "./access.service.js";

function actingContext(req) {
  return {
    id: req.auth.user.id,
    organizationId: req.auth.user.organizationId,
    sessionId: req.auth.session.id,
  };
}

export async function directory(req, res) {
  if (Object.keys(req.query).length > 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Query parameters are not supported by this endpoint.",
    );
  }

  const orgId = req.auth.user.organizationId;
  const aggregateOrgId = new mongoose.Types.ObjectId(orgId);

  const [users, departments, grants, activeAssignments, openTickets] =
    await Promise.all([
      User.find({ organization: orgId })
        .select("displayName email role accountStatus department title location avatarUrl phone employeeNumber mustChangePassword")
        .sort({ displayName: 1, _id: 1 })
        .lean(),
      Department.find({ organization: orgId, isActive: true })
        .select("name code")
        .sort({ name: 1 })
        .lean(),
      listAccessGrants(orgId),
      AssetAssignment.aggregate([
        { $match: { organization: aggregateOrgId, returnedAt: null } },
        { $group: { _id: "$custodian", count: { $sum: 1 } } },
      ]),
      Ticket.aggregate([
        {
          $match: {
            organization: aggregateOrgId,
            status: { $nin: ["RESOLVED", "CLOSED", "CANCELLED", "REJECTED"] },
          },
        },
        { $project: { participants: { $setDifference: [{ $setUnion: [["$requester"], ["$assignee"]] }, [null]] } } },
        { $unwind: "$participants" },
        { $group: { _id: "$participants", count: { $sum: 1 } } },
      ]),
    ]);

  const deptMap = new Map(departments.map((d) => [d._id.toString(), d.name]));
  const assetCountMap = new Map(
    activeAssignments.map((a) => [a._id?.toString(), a.count]),
  );
  const ticketCountMap = new Map(
    openTickets.map((t) => [t._id?.toString(), t.count]),
  );

  const grantsByUser = new Map();
  for (const g of grants) {
    const uid = (g.recipient?.id || g.userId || g.user?.id || g.user || "").toString();
    if (!grantsByUser.has(uid)) grantsByUser.set(uid, []);
    grantsByUser.get(uid).push(g);
  }

  const employees = users.map((u) => {
    const id = u._id.toString();
    const deptId = u.department?.toString() || null;
    return {
      id,
      displayName: u.displayName || u.email,
      email: u.email,
      phone: u.phone || null,
      employeeNumber: u.employeeNumber || null,
      mustChangePassword: Boolean(u.mustChangePassword),
      avatarUrl: u.avatarUrl || null,
      role: u.role,
      status: u.accountStatus || "ACTIVE",
      departmentId: deptId,
      departmentName: (deptId && deptMap.get(deptId)) || "Unassigned",
      title: u.title || null,
      location: u.location || null,
      assignedAssetsCount: assetCountMap.get(id) || 0,
      openTicketsCount: ticketCountMap.get(id) || 0,
      grants: grantsByUser.get(id) || [],
    };
  });

  res.status(200).json({
    data: {
      employees,
      departments: departments.map((d) => ({
        id: d._id.toString(),
        name: d.name,
        code: d.code || null,
      })),
    },
  });
}

export async function list(req, res) {
  if (Object.keys(req.query).length > 0) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Query parameters are not supported by this endpoint.",
    );
  }

  const grants = await listAccessGrants(req.auth.user.organizationId);
  res.status(200).json({ data: { accessGrants: grants } });
}

export async function create(req, res) {
  requireExactObject(
    req.body,
    ["userId", "capability", "departmentId"],
    ["userId", "capability", "departmentId"],
  );

  const userId = requireString(req.body.userId, "User ID", 64);
  const capability = requireString(req.body.capability, "Capability", 80);
  const { departmentId } = req.body;

  if (departmentId !== null && typeof departmentId !== "string") {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Department ID must be a string or explicit null.",
    );
  }

  const grant = await createAccessGrant({
    actor: actingContext(req),
    userId,
    capability,
    departmentId,
    metadata: requestClientMetadata(req),
  });

  res.status(201).json({ data: { accessGrant: grant } });
}

export async function revoke(req, res) {
  if (req.body !== undefined) {
    requireExactObject(req.body, [], []);
  }

  const grant = await revokeAccessGrant({
    actor: actingContext(req),
    grantId: req.params.grantId,
    metadata: requestClientMetadata(req),
  });

  res.status(200).json({ data: { accessGrant: grant } });
}

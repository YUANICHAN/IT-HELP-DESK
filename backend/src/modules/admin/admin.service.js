import mongoose from "mongoose";
import { AccessGrant } from "../access/accessGrant.model.js";
import { ServiceItem } from "../catalog/serviceItem.model.js";
import { AuthenticationAudit } from "../auth/authenticationAudit.model.js";
import { Session } from "../auth/session.model.js";
import { administratorHealth } from "../health/health.service.js";
import { OutboxEvent } from "../outbox/outboxEvent.model.js";
import { Department } from "../organization/department.model.js";
import { Location } from "../organization/location.model.js";
import { Organization } from "../organization/organization.model.js";
import { User } from "../users/user.model.js";
import { clockNow } from "../../shared/time/clock.js";
import { AUDIT_CATEGORIES } from "./admin.validation.js";
import { Ticket } from "../tickets/ticket.model.js";
import { buildTicketAccessFilter, viewerKind } from "../tickets/ticket.policy.js";

const ROLE_NAMES = Object.freeze(["EMPLOYEE", "TECHNICIAN", "ADMINISTRATOR"]);
const AUDIT_EVENT_TYPES = Object.freeze({
  AUTH: [
    "LOGIN",
    "LOGOUT",
    "AUTHENTICATION_REJECTED",
    "PASSWORD_CHANGED",
    "PASSWORD_RESET",
    "USER_UPDATED",
    "AUTHORIZATION_DENIED",
  ],
  ACCESS_GRANT: ["ACCESS_GRANT_CREATED", "ACCESS_GRANT_REVOKED"],
  CONFIG: [
    "ORGANIZATION_CREATED",
    "ORGANIZATION_UPDATED",
    "DEPARTMENT_CREATED",
    "DEPARTMENT_UPDATED",
    "LOCATION_CREATED",
    "LOCATION_UPDATED",
    "SERVICE_ITEM_CREATED",
    "SERVICE_ITEM_UPDATED",
    "SLA_POLICY_CREATED",
    "SLA_POLICY_UPDATED",
    "BUSINESS_CALENDAR_CREATED",
    "BUSINESS_CALENDAR_UPDATED",
  ],
  REMOTE_SESSION: ["REMOTE_SESSION_REVOKED", "SESSION_REVOKED"],
  TICKET: ["TICKET_CREATED", "TICKET_RESOLVED", "TICKET_CLOSED", "TICKET_ACKNOWLEDGED"],
});
const EVENT_CATEGORY_BY_TYPE = new Map(
  Object.entries(AUDIT_EVENT_TYPES).flatMap(([category, eventTypes]) =>
    eventTypes.map((eventType) => [eventType, category]),
  ),
);
const ALLOWED_AUDIT_EVENT_TYPES = Object.freeze(
  AUDIT_CATEGORIES.flatMap((category) => AUDIT_EVENT_TYPES[category]),
);

function objectId(id) {
  return new mongoose.Types.ObjectId(id);
}

export async function adminOverview(authentication, asOf = clockNow()) {
  const organizationId = objectId(authentication.user.organizationId);
  const last24Hours = new Date(asOf.getTime() - 24 * 60 * 60 * 1000);
  const [
    departments,
    users,
    grants,
    locations,
    organization,
    approvalRequiredServices,
    inactiveDepartments,
    accountRows,
    pendingOutbox,
    failedOutbox,
    deliveredOutboxLast24Hours,
    health,
  ] = await Promise.all([
    Department.find({ organization: organizationId, isActive: true })
      .select("code name designatedApprover")
      .sort({ name: 1, _id: 1 })
      .lean(),
    User.find({ organization: organizationId })
      .select("role accountStatus department mustChangePassword")
      .lean(),
    AccessGrant.find({
      organization: organizationId,
      isActive: true,
      revokedAt: { $exists: false },
    })
      .select("user capability department")
      .lean(),
    Location.aggregate([
      { $match: { organization: organizationId, isActive: true } },
      { $group: { _id: "$department", count: { $sum: 1 } } },
    ]),
    Organization.findById(organizationId).select("backupApprover").lean(),
    ServiceItem.countDocuments({
      organization: organizationId,
      isActive: true,
      requiresApproval: true,
    }),
    Department.countDocuments({ organization: organizationId, isActive: false }),
    User.aggregate([
      { $match: { organization: organizationId } },
      { $group: { _id: { role: "$role", status: "$accountStatus" }, count: { $sum: 1 } } },
    ]),
    OutboxEvent.countDocuments({ organization: organizationId, status: "PENDING" }),
    OutboxEvent.countDocuments({ organization: organizationId, status: "FAILED" }),
    OutboxEvent.countDocuments({
      organization: organizationId,
      status: "DELIVERED",
      deliveredAt: { $gte: last24Hours, $lte: asOf },
    }),
    administratorHealth(organizationId.toString(), { at: asOf }),
  ]);
  const activeUsers = users.filter((user) => user.accountStatus === "ACTIVE");
  const activeUserIds = activeUsers.map((user) => user._id);
  const activeSessionsForActiveUsers = await Session.countDocuments({
    organization: organizationId,
    user: { $in: activeUserIds },
    revokedAt: { $exists: false },
    idleExpiresAt: { $gt: asOf },
    absoluteExpiresAt: { $gt: asOf },
  });
  const roleCounts = Object.fromEntries(ROLE_NAMES.map((role) => [
    role,
    accountRows.filter((row) => row._id.role === role)
      .reduce((sum, row) => sum + row.count, 0),
  ]));
  const activeRoleCounts = Object.fromEntries(ROLE_NAMES.map((role) => [
    role,
    accountRows.filter((row) => row._id.role === role && row._id.status === "ACTIVE")
      .reduce((sum, row) => sum + row.count, 0),
  ]));

  const activeUsersByDepartment = new Map();
  for (const user of activeUsers) {
    const departmentId = user.department.toString();
    const usersInDepartment = activeUsersByDepartment.get(departmentId) || [];
    usersInDepartment.push(user);
    activeUsersByDepartment.set(departmentId, usersInDepartment);
  }
  const activeLocationCounts = new Map(locations.map((row) => [row._id.toString(), row.count]));
  const departmentReadiness = departments.map((department) => {
    const departmentId = department._id.toString();
    const departmentUsers = activeUsersByDepartment.get(departmentId) || [];
    const activeTechnicianIds = new Set(
      departmentUsers
        .filter((user) => user.role === "TECHNICIAN")
        .map((user) => user._id.toString()),
    );
    const supportTechnicianIds = new Set(
      grants
        .filter((grant) =>
          grant.capability === "support"
          && grant.department?.toString() === departmentId
          && activeTechnicianIds.has(grant.user.toString()),
        )
        .map((grant) => grant.user.toString()),
    );
    const departmentGrants = grants.filter((grant) =>
      (!grant.department || grant.department.toString() === departmentId)
      && activeTechnicianIds.has(grant.user.toString()),
    );
    const hasTicketTriage = departmentGrants.some((grant) => grant.capability === "ticket_triage");
    const hasDepartmentSupervisor = departmentGrants.some(
      (grant) => grant.capability === "department_supervise",
    );
    const designatedApprover = department.designatedApprover?.toString();
    const hasDesignatedApprover = Boolean(
      designatedApprover
      && departmentUsers.some((user) => user._id.toString() === designatedApprover),
    );

    return {
      id: departmentId,
      code: department.code,
      name: department.name,
      activeUserCount: departmentUsers.length,
      activeSupportTechnicianCount: supportTechnicianIds.size,
      hasApprover: hasDesignatedApprover || hasTicketTriage || hasDepartmentSupervisor,
      hasDesignatedApprover,
      hasTicketTriage,
      hasDepartmentSupervisor,
      activeLocationCount: activeLocationCounts.get(departmentId) || 0,
    };
  });
  const accountCounts = {
    ACTIVE: 0,
    INVITED: 0,
    DISABLED: 0,
  };
  for (const row of accountRows) accountCounts[row._id.status] += row.count;

  return {
    summary: {
      accounts: accountCounts,
      roleCounts,
      activeRoleCounts,
      mustChangePasswordCount: users.filter((user) => user.mustChangePassword).length,
      approvalRequiredServices,
      departmentsWithoutApprover: departmentReadiness.filter((department) => !department.hasApprover).length,
      departmentsWithoutSupport: departmentReadiness.filter(
        (department) => department.activeSupportTechnicianCount === 0,
      ).length,
      inactiveDepartments,
      organizationBackupApproverConfigured: Boolean(organization?.backupApprover),
      health: {
        status: health.status,
        components: Object.fromEntries(
          Object.entries(health.components).map(([name, component]) => [name, component.status]),
        ),
      },
    },
    departmentReadiness,
    telemetry: {
      outbox: {
        pending: pendingOutbox,
        failed: failedOutbox,
        deliveredLast24Hours: deliveredOutboxLast24Hours,
      },
      activeSessions: activeSessionsForActiveUsers,
      roleCounts,
      activeRoleCounts,
      mustChangePasswordCount: users.filter((user) => user.mustChangePassword).length,
    },
  };
}

function safeAuditEvent(event) {
  const actor = event.user
    ? {
        id: event.user._id.toString(),
        displayName: event.user.displayName,
        avatarUrl: event.user.avatarUrl || null,
        department: event.user.department
          ? {
              id: event.user.department._id.toString(),
              name: event.user.department.name,
            }
          : null,
      }
    : null;
  const targetUser = event.targetUser
    ? {
        id: event.targetUser._id.toString(),
        displayName: event.targetUser.displayName,
      }
    : null;
  const targetDepartment = event.department
    ? {
        id: event.department._id.toString(),
        code: event.department.code,
        name: event.department.name,
      }
    : null;
  return {
    id: event._id.toString(),
    occurredAt: event.occurredAt,
    category: EVENT_CATEGORY_BY_TYPE.get(event.eventType),
    eventType: event.eventType,
    outcome: event.outcome,
    actor,
    targetUser,
    targetDepartment,
    ...(event.ticket || event.ticketReference ? {
      ticket: {
        id: event.ticket?._id?.toString() || null,
        reference: event.ticket?.reference || event.ticketReference || null,
      },
    } : {}),
    ipAddress: event.ipAddress || null,
  };
}

export async function adminAuditLogs(authentication, filters) {
  const organizationId = objectId(authentication.user.organizationId);
  const eventTypes = filters.category
    ? AUDIT_EVENT_TYPES[filters.category]
    : ALLOWED_AUDIT_EVENT_TYPES;
  const query = {
    organization: organizationId,
    eventType: { $in: eventTypes },
  };
  if (filters.outcome) query.outcome = filters.outcome;
  if (filters.ticketId) query.ticket = objectId(filters.ticketId);

  const [total, events] = await Promise.all([
    AuthenticationAudit.countDocuments(query),
    AuthenticationAudit.find(query)
      .select("_id eventType outcome user targetUser department ticket ticketReference ipAddress occurredAt")
      .populate({
        path: "user",
        match: { organization: organizationId },
        select: "displayName department avatarUrl",
        populate: {
          path: "department",
          match: { organization: organizationId },
          select: "name",
        },
      })
      .populate({
        path: "targetUser",
        match: { organization: organizationId },
        select: "displayName",
      })
      .populate({
        path: "department",
        match: { organization: organizationId },
        select: "code name",
      })
      .populate({ path: "ticket", match: { organization: organizationId }, select: "reference" })
      .sort({ occurredAt: -1, _id: -1 })
      .skip((filters.page - 1) * filters.limit)
      .limit(filters.limit)
      .lean(),
  ]);

  const ticketIds = events.map((event) => event.ticket?._id).filter(Boolean);
  const accessibleTickets = ticketIds.length ? await Ticket.find({
    $and: [buildTicketAccessFilter(authentication), { _id: { $in: ticketIds } }],
  }).select("organization requester requesterDepartment assignee status approvalStatus").lean() : [];
  const openableTickets = new Set(accessibleTickets.filter((ticket) => {
    try { viewerKind(authentication, ticket); return true; } catch (error) {
      if (error.status === 404) return false;
      throw error;
    }
  }).map((ticket) => ticket._id.toString()));
  return {
    events: events.map((event) => {
      const result = safeAuditEvent(event);
      if (result.ticket) result.ticket.canOpen = openableTickets.has(result.ticket.id);
      return result;
    }),
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

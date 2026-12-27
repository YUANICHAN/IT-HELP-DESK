import mongoose from "mongoose";
import { Ticket } from "./ticket.model.js";
import { TicketEvent } from "./ticketEvent.model.js";
import { currentAccess } from "../access/currentAccess.service.js";
import { recordRequiredAuditEvent } from "../auth/audit.service.js";
import { AppError } from "../../shared/errors/app-error.js";
import { runRequiredTransaction } from "../../shared/database/transaction.js";
import { clockNow } from "../../shared/time/clock.js";

const CLOSED = ["RESOLVED", "CLOSED", "CANCELLED", "REJECTED"];

function alertScope(auth) {
  const organization = auth.user.organizationId;
  if (auth.user.role === "ADMINISTRATOR") return { organization };
  if (auth.user.role !== "TECHNICIAN") return { organization, _id: { $exists: false } };
  const grants = (auth.permissions || []).filter(grant => ["support", "ticket_triage", "department_supervise"].includes(grant.capability));
  if (grants.some(grant => grant.scope.type === "ORGANIZATION")) return { organization };
  return { organization, requesterDepartment: { $in: grants.map(grant => grant.scope.departmentId).filter(Boolean) } };
}

export function criticalTicketSummary(ticket) {
  return {
    id: ticket._id.toString(), reference: ticket.reference, title: ticket.title,
    urgency: ticket.urgency, priority: ticket.priority, status: ticket.status,
    requesterName: ticket.requester?.displayName || "Unknown requester",
    primaryAssetTag: (ticket.assetSnapshots || []).find(asset => asset.primary)?.assetTag || ticket.assetSnapshots?.[0]?.assetTag || null,
    acknowledgedAt: ticket.acknowledgedAt || null,
    acknowledgedBy: ticket.acknowledgedBy?.toString() || null,
    assignedTo: ticket.assignee?.toString() || null, version: ticket.version,
  };
}

export async function activeCriticalTickets(auth) {
  const tickets = await Ticket.find({
    ...alertScope(auth), urgency: "CRITICAL", acknowledgedAt: null,
    assignee: null, status: { $nin: CLOSED },
  }).select("reference title urgency priority status requester assetSnapshots acknowledgedAt acknowledgedBy assignee version")
    .populate({ path: "requester", match: { organization: auth.user.organizationId }, select: "displayName" })
    .sort({ submittedAt: 1, _id: 1 }).lean();
  return tickets.map(criticalTicketSummary);
}

export async function acknowledgeCriticalTicket(authentication, ticketId, metadata) {
  if (!["TECHNICIAN", "ADMINISTRATOR"].includes(authentication.user.role)) {
    throw new AppError(403, "FORBIDDEN", "Ticket acknowledgement requires IT staff access.");
  }
  if (!mongoose.isObjectIdOrHexString(ticketId)) throw new AppError(404, "TICKET_NOT_FOUND", "Ticket was not found.");
  return runRequiredTransaction(async session => {
    const auth = await currentAccess(authentication, session);
    const ticket = await Ticket.findOne({ $and: [{ _id: ticketId }, alertScope(auth)] }).session(session);
    if (!ticket) throw new AppError(404, "TICKET_NOT_FOUND", "Ticket was not found.");
    if (!ticket.acknowledgedAt) {
      if (ticket.urgency !== "CRITICAL" || CLOSED.includes(ticket.status) || ticket.assignee) {
        throw new AppError(409, "CRITICAL_ALERT_INACTIVE", "This ticket no longer requires acknowledgement.");
      }
      const acknowledgedAt = clockNow();
      const result = await Ticket.updateOne({ _id: ticket._id, organization: ticket.organization, acknowledgedAt: null, version: ticket.version }, {
        $set: { acknowledgedAt, acknowledgedBy: auth.user.id }, $inc: { version: 1 },
      }, { session, runValidators: true });
      if (result.modifiedCount !== 1) throw new AppError(409, "STALE_TICKET_VERSION", "The ticket changed. Refresh and try again.");
      ticket.acknowledgedAt = acknowledgedAt;
      ticket.acknowledgedBy = auth.user.id;
      ticket.version += 1;
      await TicketEvent.create([{
        organization: ticket.organization, ticket: ticket._id, actor: auth.user.id,
        type: "ACKNOWLEDGED", data: {}, visibility: "PUBLIC", occurredAt: acknowledgedAt,
      }], { session });
      await recordRequiredAuditEvent({
        eventType: "TICKET_ACKNOWLEDGED", outcome: "SUCCESS", organization: ticket.organization,
        user: auth.user.id, session: auth.session.id, department: ticket.requesterDepartment,
        ticket: ticket._id, ticketReference: ticket.reference, ...metadata,
      }, session);
    }
    await ticket.populate({ path: "requester", match: { organization: auth.user.organizationId }, select: "displayName" });
    return criticalTicketSummary(ticket);
  });
}

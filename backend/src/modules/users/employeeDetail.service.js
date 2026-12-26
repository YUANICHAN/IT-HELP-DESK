import mongoose from "mongoose";
import { AppError } from "../../shared/errors/app-error.js";
import { listAccessGrants } from "../access/access.service.js";
import { AuthenticationAudit } from "../auth/authenticationAudit.model.js";
import { Department } from "../organization/department.model.js";
import { Ticket } from "../tickets/ticket.model.js";
import { Asset } from "../assets/asset.model.js";
import { AssetAssignment } from "../assets/assetAssignment.model.js";
import { User } from "./user.model.js";

const CLOSED_STATUSES = ["RESOLVED", "CLOSED", "CANCELLED", "REJECTED"];
const PROFILE_FIELDS = "displayName email role accountStatus department avatarUrl phone employeeNumber mustChangePassword createdAt lastLoginAt";
const TICKET_FIELDS = "reference title type status priority requester assignee requesterDepartment submittedAt updatedAt";
const ASSET_FIELDS = "assetTag manufacturer model category status condition serialNumber department location purchaseDate warrantyEndDate";

function validId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) throw new AppError(400, "VALIDATION_ERROR", "The record ID is invalid.");
  return new mongoose.Types.ObjectId(value);
}

export function employeePagination(query = {}) {
  if (Object.keys(query).some(key => !["page", "limit"].includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Unsupported query parameters.");
  }
  function integer(value, fallback, maximum) {
    if (value === undefined) return fallback;
    if (typeof value !== "string" || !/^[1-9]\d*$/u.test(value) || Number(value) > maximum) {
      throw new AppError(400, "VALIDATION_ERROR", "Pagination values must be positive integers within the allowed range.");
    }
    return Number(value);
  }
  const page = integer(query.page, 1, 100000);
  const limit = integer(query.limit, 20, 100);
  return { page, limit, skip: (page - 1) * limit };
}

function pagination({ page, limit }, total) {
  return { page, pageSize: limit, totalItems: total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

async function findEmployee(organizationId, userId) {
  const employee = await User.findOne({ _id: validId(userId), organization: organizationId }).select(PROFILE_FIELDS).lean();
  if (!employee) throw new AppError(404, "USER_NOT_FOUND", "Employee was not found.");
  return employee;
}

function ticketRelation(employee) {
  return ["TECHNICIAN", "ADMINISTRATOR"].includes(employee.role)
    ? { $or: [{ requester: employee._id }, { assignee: employee._id }] }
    : { requester: employee._id };
}

function person(user) {
  return user ? { id: user._id.toString(), displayName: user.displayName } : null;
}

function ticketRecord(ticket) {
  return {
    id: ticket._id.toString(), reference: ticket.reference, title: ticket.title,
    type: ticket.type, status: ticket.status, priority: ticket.priority,
    requester: person(ticket.requester), assignee: person(ticket.assignee),
    departmentName: ticket.requesterDepartment?.name || "Unassigned",
    submittedAt: ticket.submittedAt, updatedAt: ticket.updatedAt,
  };
}

function populatedTickets(query, organizationId) {
  return query.select(TICKET_FIELDS)
    .populate({ path: "requester", match: { organization: organizationId }, select: "displayName" })
    .populate({ path: "assignee", match: { organization: organizationId }, select: "displayName" })
    .populate({ path: "requesterDepartment", match: { organization: organizationId }, select: "name" });
}

function assetRecord(asset) {
  return {
    id: asset._id.toString(), assetTag: asset.assetTag, manufacturer: asset.manufacturer,
    model: asset.model, category: asset.category, status: asset.status, condition: asset.condition,
    serialNumber: asset.serialNumber, departmentName: asset.department?.name || "Unassigned",
    locationName: asset.location?.name || null, purchaseDate: asset.purchaseDate, warrantyEndDate: asset.warrantyEndDate,
  };
}

export async function employeeProfile(organizationId, userId) {
  const employee = await findEmployee(organizationId, userId);
  const [departments, grants, openTicketsCount, assignedAssetsCount] = await Promise.all([
    Department.find({ organization: organizationId }).select("name code isActive").sort({ name: 1 }).lean(),
    listAccessGrants(organizationId, employee._id),
    Ticket.countDocuments({ organization: organizationId, ...ticketRelation(employee), status: { $nin: CLOSED_STATUSES } }),
    AssetAssignment.countDocuments({ organization: organizationId, custodian: employee._id, returnedAt: null }),
  ]);
  return {
    employee: {
      id: employee._id.toString(), displayName: employee.displayName, email: employee.email,
      role: employee.role, status: employee.accountStatus, avatarUrl: employee.avatarUrl || null,
      departmentId: employee.department.toString(),
      departmentName: departments.find(department => department._id.equals(employee.department))?.name || "Unassigned",
      phone: employee.phone || null, employeeNumber: employee.employeeNumber || null,
      createdAt: employee.createdAt, lastLoginAt: employee.lastLoginAt || null,
      mustChangePassword: employee.mustChangePassword, grants, openTicketsCount, assignedAssetsCount,
    },
    departments: departments.filter(department => department.isActive).map(department => ({ id: department._id.toString(), name: department.name, code: department.code })),
  };
}

export async function employeeTickets(organizationId, userId, query) {
  const filters = employeePagination(query);
  const employee = await findEmployee(organizationId, userId);
  const condition = { organization: organizationId, ...ticketRelation(employee) };
  const [tickets, total] = await Promise.all([
    populatedTickets(Ticket.find(condition), organizationId).sort({ submittedAt: -1, _id: -1 }).skip(filters.skip).limit(filters.limit).lean(),
    Ticket.countDocuments(condition),
  ]);
  return { tickets: tickets.map(ticketRecord), pagination: pagination(filters, total) };
}

export async function employeeAssets(organizationId, userId, query) {
  const filters = employeePagination(query);
  const employee = await findEmployee(organizationId, userId);
  const condition = { organization: organizationId, custodian: employee._id, returnedAt: null };
  const [assignments, total] = await Promise.all([
    AssetAssignment.find(condition).sort({ assignedAt: -1, _id: -1 }).skip(filters.skip).limit(filters.limit)
      .populate({ path: "asset", match: { organization: organizationId }, select: ASSET_FIELDS }).lean(),
    AssetAssignment.countDocuments(condition),
  ]);
  return {
    assets: assignments.filter(assignment => assignment.asset).map(assignment => ({
      ...assetRecord(assignment.asset), assignedAt: assignment.assignedAt,
    })),
    pagination: pagination(filters, total),
  };
}

export async function employeeActivity(organizationId, userId, query) {
  const filters = employeePagination(query);
  const employee = await findEmployee(organizationId, userId);
  const organization = validId(organizationId);
  const [result] = await AuthenticationAudit.aggregate([
    { $match: { organization } },
    { $lookup: {
      from: Ticket.collection.name, localField: "ticket", foreignField: "_id", as: "relatedTicket",
      pipeline: [{ $match: { organization, ...ticketRelation(employee) } }, { $project: { reference: 1 } }],
    } },
    { $match: { $or: [{ user: employee._id }, { targetUser: employee._id }, { "relatedTicket.0": { $exists: true } }] } },
    { $sort: { occurredAt: -1, _id: -1 } },
    { $facet: {
      total: [{ $count: "count" }],
      events: [{ $skip: filters.skip }, { $limit: filters.limit }, { $project: {
        eventType: 1, outcome: 1, user: 1, targetUser: 1, occurredAt: 1, capability: 1, relatedTicket: 1,
      } }],
    } },
  ]);
  const events = result?.events || [];
  const actors = await User.find({ organization, _id: { $in: events.map(event => event.user).filter(Boolean) } }).select("displayName").lean();
  const actorMap = new Map(actors.map(actor => [actor._id.toString(), person(actor)]));
  return {
    events: events.map(event => ({
      id: event._id.toString(), eventType: event.eventType, outcome: event.outcome,
      occurredAt: event.occurredAt, actor: actorMap.get(event.user?.toString()) || null,
      capability: event.capability || null,
      ticket: event.relatedTicket[0] ? { id: event.relatedTicket[0]._id.toString(), reference: event.relatedTicket[0].reference } : null,
    })),
    pagination: pagination(filters, result?.total[0]?.count || 0),
  };
}

// Administrative views expose record metadata, without operational controls or private content.
export async function employeeRecord(organizationId, kind, recordId) {
  const condition = { _id: validId(recordId), organization: organizationId };
  if (kind === "tickets") {
    const ticket = await populatedTickets(Ticket.findOne(condition), organizationId).lean();
    if (!ticket) throw new AppError(404, "TICKET_NOT_FOUND", "Ticket was not found.");
    return { record: ticketRecord(ticket) };
  }
  if (kind === "assets") {
    const asset = await Asset.findOne(condition).select(ASSET_FIELDS)
      .populate({ path: "department", match: { organization: organizationId }, select: "name" })
      .populate({ path: "location", match: { organization: organizationId }, select: "name" }).lean();
    if (!asset) throw new AppError(404, "ASSET_NOT_FOUND", "Asset was not found.");
    return { record: assetRecord(asset) };
  }
  throw new AppError(404, "NOT_FOUND", "Record type was not found.");
}

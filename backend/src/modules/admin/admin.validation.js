import { AppError } from "../../shared/errors/app-error.js";
import mongoose from "mongoose";

export const AUDIT_CATEGORIES = Object.freeze([
  "AUTH",
  "ACCESS_GRANT",
  "CONFIG",
  "REMOTE_SESSION",
  "TICKET",
]);

export const AUDIT_OUTCOMES = Object.freeze(["SUCCESS", "FAILURE", "DENIED"]);

export function parseAuditLogFilters(query) {
  const page = query.page === undefined ? 1 : Number(query.page);
  const limit = query.limit === undefined ? 25 : Number(query.limit);

  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) {
    throw new AppError(400, "INVALID_PAGE", "Page must be a positive integer.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(400, "INVALID_LIMIT", "Limit must be between 1 and 100.");
  }
  if (query.category && !AUDIT_CATEGORIES.includes(query.category)) {
    throw new AppError(400, "INVALID_AUDIT_CATEGORY", "Audit category is not supported.");
  }
  if (query.outcome && !AUDIT_OUTCOMES.includes(query.outcome)) {
    throw new AppError(400, "INVALID_AUDIT_OUTCOME", "Audit outcome is not supported.");
  }
  if (query.ticketId !== undefined && (typeof query.ticketId !== "string" || !mongoose.isObjectIdOrHexString(query.ticketId))) {
    throw new AppError(400, "INVALID_TICKET_ID", "Ticket ID is invalid.");
  }

  const filters = { page, limit };
  if (query.category) filters.category = query.category;
  if (query.outcome) filters.outcome = query.outcome;
  if (query.ticketId) filters.ticketId = query.ticketId;
  return filters;
}

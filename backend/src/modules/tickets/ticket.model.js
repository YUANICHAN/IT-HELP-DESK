import mongoose from "mongoose";
import { TICKET_TYPES } from "../catalog/serviceItem.model.js";

const { Schema } = mongoose;

export const TICKET_STATUSES = Object.freeze([
  "NEW",
  "OPEN",
  "IN_PROGRESS",
  "RESOLVED",
  "CLOSED",
  "WAITING_REQUESTER", "WAITING_VENDOR", "WAITING_APPROVAL", "REJECTED", "CANCELLED",
]);
export const URGENCY_LEVELS = Object.freeze(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);
export const TICKET_URGENCIES = URGENCY_LEVELS;
export const TICKET_IMPACTS = Object.freeze(["LOW", "MEDIUM", "HIGH"]);
export const TICKET_PRIORITIES = Object.freeze(["P1", "P2", "P3", "P4"]);
export const RESOLUTION_CODES = Object.freeze([
  "FIXED",
  "WORKAROUND",
  "FULFILLED",
  "NO_FAULT_FOUND",
]);

const resolutionSchema = new Schema(
  {
    summary: { type: String, required: true, minlength: 1, maxlength: 5000 },
    code: { type: String, required: true, enum: RESOLUTION_CODES },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    resolvedAt: { type: Date, required: true },
  },
  { _id: false, strict: "throw" },
);

const ticketSchema = new Schema(
  {
    organization: {
      type: Schema.Types.ObjectId,
      ref: "Organization",
      required: true,
      immutable: true,
    },
    reference: { type: String, required: true, immutable: true },
    referenceYear: { type: Number, required: true, immutable: true },
    referenceSequence: { type: Number, required: true, immutable: true },
    requester: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    requesterDepartment: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
      immutable: true,
    },
    serviceItem: {
      type: Schema.Types.ObjectId,
      ref: "ServiceItem",
      required: true,
      immutable: true,
    },
    location: {
      type: Schema.Types.ObjectId,
      ref: "Location",
      default: undefined,
      immutable: true,
    },
    type: { type: String, required: true, enum: TICKET_TYPES, immutable: true },
    approvalRequired: { type: Boolean, required: true, immutable: true },
    approvalStatus: {
      type: String,
      required: true,
      enum: ["NOT_REQUIRED", "PENDING", "APPROVED", "REJECTED", "SUPERSEDED"],
    },
    currentApprovalRound: { type: Number, default: 0, min: 0, validate: Number.isSafeInteger },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 150,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 5000,
    },
    urgency: { type: String, required: true, enum: TICKET_URGENCIES },
    impact: { type: String, required: true, enum: TICKET_IMPACTS },
    priority: {
      type: String,
      required: true,
      enum: TICKET_PRIORITIES,
    },
    status: { type: String, required: true, enum: TICKET_STATUSES },
    assignee: { type: Schema.Types.ObjectId, ref: "User", default: null },
    submittedAt: { type: Date, required: true, immutable: true },
    category: { type: String, maxlength: 80, default: null },
    workStartedAt: { type: Date, default: undefined },
    cancelledAt: { type: Date, default: undefined },
    attachmentCount: { type: Number, default: 0, min: 0, max: 5 },
    assetLinkRevision: { type: Number, default: 0 },
    slaCycleNumber: { type: Number, default: 1, min: 1 },
    followUpOf: { type: Schema.Types.ObjectId, ref: "Ticket", immutable: true, default: null },
    assetSnapshots: { type: [Schema.Types.Mixed], default: () => [], immutable: true },
    firstResponseAt: { type: Date, default: undefined },
    acknowledgedAt: { type: Date, default: null },
    acknowledgedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    resolution: { type: resolutionSchema, default: undefined },
    closedAt: { type: Date, default: undefined },
    closedBy: { type: Schema.Types.ObjectId, ref: "User", default: undefined },
    configurationSnapshots: {
      service: { type: Schema.Types.Mixed, required: true, immutable: true },
      slaPolicy: { type: Schema.Types.Mixed, required: true, immutable: true },
      businessCalendar: { type: Schema.Types.Mixed, required: true, immutable: true },
    },
    version: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: { validator: Number.isSafeInteger, message: "Version must be an integer." },
    },
  },
  { strict: "throw", timestamps: true, versionKey: false },
);

ticketSchema.index(
  { organization: 1, urgency: 1, acknowledgedAt: 1, assignee: 1, submittedAt: 1 },
  { name: "ticket_critical_alert_queue" },
);

ticketSchema.index(
  { organization: 1, reference: 1 },
  { unique: true, name: "ticket_organization_reference_unique" },
);
ticketSchema.index(
  { organization: 1, requester: 1, submittedAt: -1 },
  { name: "ticket_requester_collection" },
);
ticketSchema.index(
  { organization: 1, requesterDepartment: 1, status: 1, assignee: 1, submittedAt: -1 },
  { name: "ticket_department_queue" },
);
ticketSchema.index(
  { organization: 1, assignee: 1, status: 1, submittedAt: -1 },
  { name: "ticket_assignee_collection" },
);
ticketSchema.index(
  { organization: 1, status: 1, requesterDepartment: 1, priority: 1, submittedAt: -1 },
  { name: "ticket_operational_reporting" },
);

export const Ticket =
  mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);

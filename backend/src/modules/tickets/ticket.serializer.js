import { viewerKind } from "./ticket.policy.js";

function idOf(value) {
  return (value?._id || value)?.toString();
}

function safePerson(value) {
  if (!value) return null;
  return {
    id: idOf(value),
    ...(value.displayName ? { displayName: value.displayName } : {}),
    ...(value.email ? { email: value.email } : {}),
    ...(value.avatarUrl ? { avatarUrl: value.avatarUrl } : {}),
  };
}

function safeDepartment(value) {
  if (!value) return null;
  return {
    id: idOf(value),
    ...(value.code ? { code: value.code } : {}),
    ...(value.name ? { name: value.name } : {}),
  };
}

function safeLocation(value) {
  if (!value) return null;
  return {
    id: idOf(value),
    ...(value.code ? { code: value.code } : {}),
    ...(value.name ? { name: value.name } : {}),
    ...(value.building ? { building: value.building } : {}),
    ...(value.room ? { room: value.room } : {}),
  };
}

export function serializeTicket(authentication, ticket) {
  const kind = viewerKind(authentication, ticket);
  const service = ticket.configurationSnapshots.service;
  return {
    id: idOf(ticket),
    reference: ticket.reference,
    title: ticket.title,
    description: ticket.description,
    type: ticket.type,
    urgency: ticket.urgency,
    requesterName: ticket.requester?.displayName || null,
    primaryAssetTag: ticket.assetSnapshots?.find(asset => asset.primary)?.assetTag || ticket.assetSnapshots?.[0]?.assetTag || null,
    acknowledgedAt: ticket.acknowledgedAt || null,
    acknowledgedBy: idOf(ticket.acknowledgedBy) || null,
    assignedTo: idOf(ticket.assignee) || null,
    impact: ticket.impact,
    priority: ticket.priority,
    status: ticket.status,
    category: ticket.category || null,
    slaCycleNumber: ticket.slaCycleNumber || 1,
    workStartedAt: ticket.workStartedAt || null,
    assetSnapshots: ticket.assetSnapshots || [],
    followUpOf: idOf(ticket.followUpOf) || null,
    approvalRequired: ticket.approvalRequired,
    approvalStatus: ticket.approvalStatus,
    currentApprovalRound: ticket.currentApprovalRound || 0,
    requester: safePerson(ticket.requester),
    requesterDepartment: safeDepartment(ticket.requesterDepartment),
    assignee: safePerson(ticket.assignee),
    location: safeLocation(ticket.location),
    service: {
      id: idOf(ticket.serviceItem),
      code: service.code,
      name: service.name,
    },
    submittedAt: ticket.submittedAt,
    firstResponseAt: ticket.firstResponseAt || null,
    resolution: ticket.resolution
      ? {
          summary: ticket.resolution.summary,
          code: ticket.resolution.code,
          resolvedBy: idOf(ticket.resolution.resolvedBy),
          resolvedByUser: safePerson(ticket.resolution.resolvedBy),
          resolvedAt: ticket.resolution.resolvedAt,
        }
      : null,
    closedAt: ticket.closedAt || null,
    closedBy: safePerson(ticket.closedBy),
    version: ticket.version,
    viewer: kind,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

export function serializeComment(comment) {
  return {
    id: idOf(comment),
    author: safePerson(comment.author),
    visibility: comment.visibility,
    kind: comment.kind,
    body: comment.body,
    createdAt: comment.createdAt,
  };
}

export function serializeEvent(event) {
  return {
    id: idOf(event),
    type: event.type,
    actor: safePerson(event.actor),
    data: event.data,
    occurredAt: event.occurredAt,
  };
}

import mongoose from "mongoose";
import { AppError } from "../../shared/errors/app-error.js";
import { Asset } from "../assets/asset.model.js";
import { Ticket } from "./ticket.model.js";
import { buildTicketAccessFilter } from "./ticket.policy.js";

const REMOTE_ROLES = ["TECHNICIAN", "ADMINISTRATOR"];
const BLOCKED_TICKET_STATUSES = ["CLOSED", "CANCELLED"];

function getMeshConfig() {
  const url = process.env.MESHCENTRAL_URL?.trim();

  if (!url) {
    throw new AppError(503, "REMOTE_SUPPORT_UNAVAILABLE", "Remote support is not configured on this server.");
  }

  let sessionUrl;
  try {
    sessionUrl = new URL(url);
    if (sessionUrl.protocol !== "https:" || sessionUrl.username || sessionUrl.password) throw new Error("Invalid URL");
  } catch {
    throw new AppError(503, "REMOTE_SUPPORT_CONFIG_INVALID", "MESHCENTRAL_URL must be an HTTPS URL without embedded credentials.");
  }
  sessionUrl.search = "";
  sessionUrl.hash = "";
  if (!sessionUrl.pathname.endsWith("/")) sessionUrl.pathname += "/";
  return sessionUrl;
}

function meshNodeId(asset) {
  let nodeId = typeof asset.meshNodeId === "string" ? asset.meshNodeId.trim() : "";
  try {
    // Accept a previously URL-encoded value once, without double-encoding it.
    nodeId = decodeURIComponent(nodeId).replace(/^node\/[^/]*\//iu, "").trim();
  } catch {
    throw new AppError(422, "REMOTE_NODE_INVALID", `Asset ${asset.assetTag} has an invalid MeshCentral Node ID.`);
  }
  if (!nodeId) {
    throw new AppError(422, "REMOTE_NODE_UNASSIGNED", `Asset ${asset.assetTag} does not have a MeshCentral Node ID assigned.`);
  }
  if (!/^[A-Za-z0-9@$._~-]+$/u.test(nodeId)) {
    throw new AppError(422, "REMOTE_NODE_INVALID", `Asset ${asset.assetTag} has an invalid MeshCentral Node ID. Store the raw Node ID, not a URL.`);
  }
  return nodeId;
}

export async function createRemoteSupportSession({ authentication, ticketId, assetId }) {
  if (!REMOTE_ROLES.includes(authentication.user.role)) {
    throw new AppError(403, "REMOTE_SUPPORT_FORBIDDEN", "Only technicians and administrators can start remote support sessions.");
  }
  if (!mongoose.Types.ObjectId.isValid(ticketId)) {
    throw new AppError(404, "TICKET_NOT_FOUND", "Ticket was not found.");
  }

  const ticket = await Ticket.findOne({
    $and: [buildTicketAccessFilter(authentication), { _id: ticketId }],
  }).select("reference status assetSnapshots").lean();
  if (!ticket) throw new AppError(404, "TICKET_NOT_FOUND", "Ticket was not found.");
  if (BLOCKED_TICKET_STATUSES.includes(ticket.status)) {
    throw new AppError(409, "TICKET_CLOSED", "Remote support sessions cannot be started on closed or cancelled tickets.");
  }

  const linkedAssetIds = (ticket.assetSnapshots || [])
    .map((snapshot) => snapshot?.assetId ? String(snapshot.assetId) : null)
    .filter(Boolean);
  if (!linkedAssetIds.length) {
    throw new AppError(422, "NO_LINKED_ASSETS", "This ticket has no linked assets.");
  }
  if (assetId != null && typeof assetId !== "string") {
    throw new AppError(422, "INVALID_ASSET_ID", "Invalid linked asset ID.");
  }
  const targetAssetId = assetId?.trim() || linkedAssetIds[0];
  if (!linkedAssetIds.includes(targetAssetId)) {
    throw new AppError(422, "ASSET_NOT_LINKED", "The selected asset is not linked to this ticket.");
  }
  if (!mongoose.Types.ObjectId.isValid(targetAssetId)) {
    throw new AppError(422, "INVALID_ASSET_ID", "Invalid linked asset ID.");
  }

  // Pool assets can belong to a different department; the organization must match.
  const asset = await Asset.findOne({
    _id: targetAssetId,
    organization: authentication.user.organizationId,
  }).select("assetTag model category meshNodeId status").lean();
  if (!asset) throw new AppError(404, "ASSET_NOT_FOUND", "Linked asset was not found.");
  const nodeId = meshNodeId(asset);
  const sessionUrl = getMeshConfig();
  // MeshCentral requires this order. Preserve its raw $/@ NodeID alphabet.
  // Use the browser's MeshCentral login session, avoiding a token-login redirect
  // that can discard the selected desktop target.
  const target = encodeURIComponent(nodeId).replace(/%24/gu, "$").replace(/%40/gu, "@");
  sessionUrl.search = `?viewmode=11&gotonode=${target}&hide=15`;

  const generatedAt = new Date().toISOString();
  console.info(JSON.stringify({
    event: "REMOTE_SUPPORT_SESSION_STARTED",
    ticketId: String(ticket._id),
    ticketReference: ticket.reference,
    assetId: String(asset._id),
    assetTag: asset.assetTag,
    actorId: String(authentication.user.id),
    occurredAt: generatedAt,
  }));
  return {
    url: sessionUrl.toString(),
    assetId: String(asset._id),
    assetTag: asset.assetTag,
    model: asset.model || asset.category,
    expiresInSeconds: null,
    generatedAt,
  };
}

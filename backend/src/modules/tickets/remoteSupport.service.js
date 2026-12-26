import crypto from "node:crypto";
import mongoose from "mongoose";
import { AppError } from "../../shared/errors/app-error.js";
import { Asset } from "../assets/asset.model.js";
import { Ticket } from "./ticket.model.js";
import { buildTicketAccessFilter } from "./ticket.policy.js";

const REMOTE_ROLES = ["TECHNICIAN", "ADMINISTRATOR"];
const BLOCKED_TICKET_STATUSES = ["CLOSED", "CANCELLED"];

function getMeshConfig() {
  const url = process.env.MESHCENTRAL_URL?.trim();
  const loginTokenKey = process.env.MESHCENTRAL_LOGIN_TOKEN_KEY?.trim();
  const user = process.env.MESHCENTRAL_USER?.trim() || "user//admin123";
  const ttlMinutes = Math.max(
    1,
    Math.min(60, Number.parseInt(process.env.MESHCENTRAL_TOKEN_TTL_MINUTES || "5", 10) || 5),
  );

  if (!url || !loginTokenKey) {
    throw new AppError(503, "REMOTE_SUPPORT_UNAVAILABLE", "Remote support is not configured on this server.");
  }
  if (!/^[0-9a-f]+$/i.test(loginTokenKey) || loginTokenKey.length < 64 || loginTokenKey.length % 2 !== 0) {
    throw new AppError(503, "REMOTE_SUPPORT_CONFIG_INVALID", "MESHCENTRAL_LOGIN_TOKEN_KEY must be the hex key printed by --logintokenkey.");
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
  return { sessionUrl, loginTokenKey, user, ttlMinutes };
}

// Matches encodeCookie in the locally installed MeshCentral build: IV, tag, ciphertext.
function encodeMeshLoginToken(payload, hexKey) {
  const key = Buffer.from(hexKey, "hex");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key.subarray(0, 32), iv);
  const body = { ...payload, time: Math.floor(Date.now() / 1000) };
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(body), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted])
    .toString("base64")
    .replace(/\+/g, "@")
    .replace(/\//g, "$");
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
  const nodeId = typeof asset.meshNodeId === "string"
    ? asset.meshNodeId.trim().replace(/^node\/\//i, "")
    : "";
  if (!nodeId) {
    throw new AppError(422, "REMOTE_NODE_UNASSIGNED", `Asset ${asset.assetTag} does not have a MeshCentral Node ID assigned.`);
  }

  const mesh = getMeshConfig();
  const token = encodeMeshLoginToken({ u: mesh.user, a: 3, expire: mesh.ttlMinutes }, mesh.loginTokenKey);
  mesh.sessionUrl.searchParams.set("login", token);
  mesh.sessionUrl.searchParams.set("gotonode", nodeId);
  mesh.sessionUrl.searchParams.set("viewmode", "11");
  mesh.sessionUrl.searchParams.set("hide", "15");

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
    url: mesh.sessionUrl.toString(),
    assetId: String(asset._id),
    assetTag: asset.assetTag,
    model: asset.model || asset.category,
    expiresInSeconds: mesh.ttlMinutes * 60,
    generatedAt,
  };
}

import mongoose from "mongoose";
import { AppError } from "../../shared/errors/app-error.js";
import { isDuplicateKeyError, runRequiredTransaction } from "../../shared/database/transaction.js";
import { requireExactObject, requireString } from "../../shared/http/request-validation.js";
import { Department } from "../organization/department.model.js";
import { recordAuthenticationEvent, recordRequiredAuditEvent } from "../auth/audit.service.js";
import { Session } from "../auth/session.model.js";
import { hashPassword, validateNewPassword, verifyPassword } from "./password.service.js";
import { User } from "./user.model.js";

function objectId(value, label) {
  if (!mongoose.isObjectIdOrHexString(value)) {
    throw new AppError(400, "VALIDATION_ERROR", `${label} is invalid.`);
  }
  return new mongoose.Types.ObjectId(value).toHexString();
}

function administratorFilter(actor) {
  return {
    _id: actor.id,
    organization: actor.organizationId,
    role: "ADMINISTRATOR",
    accountStatus: "ACTIVE",
    mustChangePassword: false,
    sessionVersion: actor.sessionVersion,
  };
}

async function requireAdministrator(actor, mongoSession) {
  if (!await User.exists(administratorFilter(actor)).session(mongoSession)) {
    throw new AppError(403, "FORBIDDEN", "Current administrator access is required.");
  }
}

async function targetUser(actor, userId, mongoSession) {
  const user = await User.findOne({
    _id: objectId(userId, "User ID"),
    organization: actor.organizationId,
  }).select("+passwordHash").session(mongoSession);
  if (!user) throw new AppError(404, "USER_NOT_FOUND", "User account was not found.");
  return user;
}

function safeUser(user) {
  return {
    id: user.id,
    displayName: user.displayName,
    email: user.email,
    departmentId: user.department.toString(),
    phone: user.phone || null,
    employeeNumber: user.employeeNumber || null,
  };
}

async function revokeSessions(user, reason, mongoSession) {
  user.sessionVersion += 1;
  await Session.updateMany(
    { user: user._id, organization: user.organization, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date(), revocationReason: reason } },
    { session: mongoSession },
  );
}

function optionalText(value, label, maximum) {
  if (value == null || value === "") return undefined;
  return requireString(value, label, maximum).trim() || undefined;
}

export async function updateEmployee({ actor, userId, body, metadata }) {
  requireExactObject(body,
    ["displayName", "email", "departmentId", "phone", "employeeNumber"],
    ["displayName", "email", "departmentId"],
  );
  const displayName = requireString(body.displayName, "Name", 150).trim();
  if (displayName.length < 2) throw new AppError(400, "VALIDATION_ERROR", "Name must contain at least 2 characters.");
  const email = requireString(body.email, "Email", 320).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new AppError(400, "VALIDATION_ERROR", "Enter a valid email address.");
  }
  const departmentId = objectId(body.departmentId, "Department ID");
  const phone = optionalText(body.phone, "Phone", 32);
  const employeeNumber = optionalText(body.employeeNumber, "Employee number", 64)?.toUpperCase();

  try {
    return await runRequiredTransaction(async (mongoSession) => {
      await requireAdministrator(actor, mongoSession);
      const user = await targetUser(actor, userId, mongoSession);
      const department = await Department.exists({
        _id: departmentId, organization: actor.organizationId, isActive: true,
      }).session(mongoSession);
      if (!department) throw new AppError(400, "INVALID_DEPARTMENT", "Choose an active department in this organization.");

      const sessionsRevoked = user.email !== email || user.department.toString() !== departmentId;
      user.set({ displayName, email, department: departmentId });
      if (Object.hasOwn(body, "phone")) user.phone = phone;
      if (Object.hasOwn(body, "employeeNumber")) user.employeeNumber = employeeNumber;
      if (sessionsRevoked) await revokeSessions(user, "SESSION_VERSION_CHANGED", mongoSession);
      await user.save({ session: mongoSession });
      await recordRequiredAuditEvent({
        eventType: "USER_UPDATED", outcome: "SUCCESS",
        organization: actor.organizationId, user: actor.id,
        session: actor.sessionId, targetUser: user._id, ...metadata,
      }, mongoSession);
      return { user: safeUser(user), sessionsRevoked };
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, "USER_DETAILS_CONFLICT", "This email or employee number is already in use.");
    }
    if (error.name === "ValidationError") {
      throw new AppError(400, "VALIDATION_ERROR", "Check the user information and try again.");
    }
    throw error;
  }
}

export async function resetEmployeePassword({ actor, userId, body, metadata }) {
  requireExactObject(body, ["temporaryPassword", "administratorPassword"], ["temporaryPassword", "administratorPassword"]);
  userId = objectId(userId, "User ID");
  if (userId === actor.id) {
    throw new AppError(400, "SELF_RESET_NOT_ALLOWED", "Use Account & Security to change your own password.");
  }
  requireString(body.administratorPassword, "Your password", 1024);
  try {
    validateNewPassword(body.temporaryPassword);
  } catch (error) {
    throw new AppError(400, "PASSWORD_POLICY_VIOLATION", error.message);
  }
  const administrator = await User.findOne(administratorFilter(actor)).select("+passwordHash");
  if (!administrator) throw new AppError(403, "FORBIDDEN", "Current administrator access is required.");
  if (!await verifyPassword(body.administratorPassword, administrator.passwordHash)) {
    await recordAuthenticationEvent({
      eventType: "PASSWORD_RESET", outcome: "FAILURE", reasonCode: "CURRENT_PASSWORD_INCORRECT",
      organization: actor.organizationId, user: actor.id, session: actor.sessionId, ...metadata,
    });
    throw new AppError(400, "CURRENT_PASSWORD_INCORRECT", "Your administrator password is incorrect.");
  }
  // Check tenant ownership before performing the password hash work.
  const currentUser = await targetUser(actor, userId, null);
  if (currentUser.accountStatus !== "ACTIVE") {
    throw new AppError(400, "USER_INACTIVE", "Password resets require an active account.");
  }
  if (await verifyPassword(body.temporaryPassword, currentUser.passwordHash)) {
    throw new AppError(400, "PASSWORD_REUSE_NOT_ALLOWED", "Choose a temporary password different from the current password.");
  }
  const passwordHash = await hashPassword(body.temporaryPassword);

  return runRequiredTransaction(async (mongoSession) => {
    await requireAdministrator(actor, mongoSession);
    const user = await targetUser(actor, userId, mongoSession);
    if (user.accountStatus !== "ACTIVE" || user.sessionVersion !== currentUser.sessionVersion) {
      throw new AppError(409, "ACCOUNT_CHANGED", "The account changed. Refresh and try again.");
    }
    user.passwordHash = passwordHash;
    user.mustChangePassword = true;
    await revokeSessions(user, "PASSWORD_CHANGED", mongoSession);
    await user.save({ session: mongoSession });
    await recordRequiredAuditEvent({
      eventType: "PASSWORD_RESET", outcome: "SUCCESS",
      organization: actor.organizationId, user: actor.id,
      session: actor.sessionId, targetUser: user._id, ...metadata,
    }, mongoSession);
    return { userId: user.id, mustChangePassword: true, sessionsRevoked: true };
  });
}

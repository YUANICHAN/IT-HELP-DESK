import express, { Router } from "express";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  authenticate,
  requirePasswordChangeComplete,
} from "../../middleware/authenticate.js";
import { csrfProtection } from "../../middleware/csrfProtection.js";
import { AppError, asyncHandler } from "../../shared/errors/app-error.js";
import { requireExactObject, requireString } from "../../shared/http/request-validation.js";
import { User } from "./user.model.js";
import { recordAuthenticationEvent } from "../auth/audit.service.js";
import { requestClientMetadata } from "../auth/session.service.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const AVATARS_DIR = path.resolve(__dirname, "../../../uploads/avatars");

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

function detectImageExtension(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return "png";
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

async function deleteOldAvatarFile(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith("/uploads/avatars/")) return;
  const filename = path.basename(avatarUrl);
  const fullPath = path.join(AVATARS_DIR, filename);
  try {
    await fs.unlink(fullPath);
  } catch {
    // Ignore if already removed
  }
}

const router = Router();

router.use(authenticate, requirePasswordChangeComplete, (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// PATCH /api/v1/users/me/profile
router.patch(
  "/me/profile",
  csrfProtection,
  express.json({ limit: "100kb" }),
  asyncHandler(async (req, res) => {
    requireExactObject(req.body, ["displayName", "phone"], ["displayName"]);
    const displayName = requireString(req.body.displayName, "Display name", 150).trim();
    if (displayName.length < 2) {
      throw new AppError(400, "VALIDATION_ERROR", "Display name must be at least 2 characters.");
    }

    let phone;
    if (req.body.phone !== undefined && req.body.phone !== null && String(req.body.phone).trim() !== "") {
      phone = requireString(req.body.phone, "Phone", 32).trim();
    }

    const updated = await User.findByIdAndUpdate(
      req.auth.user.id,
      {
        $set: {
          displayName,
          ...(phone ? { phone } : {}),
        },
        ...(phone === undefined ? { $unset: { phone: 1 } } : {}),
      },
      { returnDocument: "after", runValidators: true },
    );

    if (!updated) {
      throw new AppError(404, "USER_NOT_FOUND", "User account was not found.");
    }

    await recordAuthenticationEvent({
      eventType: "PROFILE_UPDATED",
      outcome: "SUCCESS",
      organization: req.auth.organization.id,
      user: updated._id,
      session: req.auth.session.id,
      ...requestClientMetadata(req),
    });

    res.status(200).json({
      data: {
        user: {
          id: updated._id.toString(),
          displayName: updated.displayName,
          email: updated.email,
          employeeNumber: updated.employeeNumber,
          phone: updated.phone,
          avatarUrl: updated.avatarUrl || null,
          role: updated.role,
          accountStatus: updated.accountStatus,
          mustChangePassword: updated.mustChangePassword,
        },
      },
    });
  }),
);

router.post(
  "/me/avatar",
  csrfProtection,
  express.json({ limit: "4mb" }),
  asyncHandler(async (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === "string" ? req.body.dataUrl : "";
    const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);

    if (!match) {
      throw new AppError(
        400,
        "INVALID_IMAGE",
        "Upload a valid JPEG, PNG, or WebP image under 2 MB.",
      );
    }

    const buffer = Buffer.from(match[2], "base64");
    if (buffer.length === 0 || buffer.length > MAX_AVATAR_BYTES) {
      throw new AppError(
        400,
        "INVALID_IMAGE",
        "Upload a valid JPEG, PNG, or WebP image under 2 MB.",
      );
    }

    const ext = detectImageExtension(buffer);
    if (!ext) {
      throw new AppError(
        400,
        "INVALID_IMAGE",
        "The file content is not a valid JPEG, PNG, or WebP image.",
      );
    }

    const currentUser = await User.findById(req.auth.user.id);
    if (!currentUser) {
      throw new AppError(404, "USER_NOT_FOUND", "User account was not found.");
    }

    await fs.mkdir(AVATARS_DIR, { recursive: true });
    const filename = `${currentUser._id.toString()}-${randomUUID()}.${ext}`;
    const filePath = path.join(AVATARS_DIR, filename);
    await fs.writeFile(filePath, buffer);

    const oldAvatarUrl = currentUser.avatarUrl;
    const avatarUrl = `/uploads/avatars/${filename}`;
    currentUser.avatarUrl = avatarUrl;
    await currentUser.save();

    await deleteOldAvatarFile(oldAvatarUrl);

    await recordAuthenticationEvent({
      eventType: "PROFILE_UPDATED",
      outcome: "SUCCESS",
      organization: req.auth.organization.id,
      user: currentUser._id,
      session: req.auth.session.id,
      ...requestClientMetadata(req),
    });

    res.status(200).json({
      data: { avatarUrl },
    });
  }),
);

// DELETE /api/v1/users/me/avatar
router.delete(
  "/me/avatar",
  csrfProtection,
  asyncHandler(async (req, res) => {
    const currentUser = await User.findById(req.auth.user.id);
    if (!currentUser) {
      throw new AppError(404, "USER_NOT_FOUND", "User account was not found.");
    }

    const oldAvatarUrl = currentUser.avatarUrl;
    currentUser.avatarUrl = undefined;
    await currentUser.save();

    await deleteOldAvatarFile(oldAvatarUrl);

    res.status(200).json({
      data: { avatarUrl: null },
    });
  }),
);

export default router;
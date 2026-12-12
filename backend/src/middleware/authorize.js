import { AppError } from "../shared/errors/app-error.js";
import { recordAuthenticationEvent } from "../modules/auth/audit.service.js";
import { requestClientMetadata } from "../modules/auth/session.service.js";

export function requireRole(...allowedRoles) {
  const acceptedRoles = new Set(allowedRoles);

  return function authorizeRole(req, _res, next) {
    if (!req.auth || !acceptedRoles.has(req.auth.user.role)) {
      if (req.auth) {
        void recordAuthenticationEvent({
          eventType: "AUTHORIZATION_DENIED",
          outcome: "DENIED",
          reasonCode: "ROLE_REQUIRED",
          organization: req.auth.user.organizationId,
          user: req.auth.user.id,
          session: req.auth.session.id,
          ...requestClientMetadata(req),
        });
      }

      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this operation.",
        ),
      );
    }

    return next();
  };
}

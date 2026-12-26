import assert from "node:assert/strict";
import test from "node:test";
import { operationsFixture } from "./support/operations.js";
import { User } from "../src/modules/users/user.model.js";
import { Session } from "../src/modules/auth/session.model.js";
import { AuthenticationAudit } from "../src/modules/auth/authenticationAudit.model.js";
import { verifyPassword } from "../src/modules/users/password.service.js";

const ADMIN_PASSWORD = "Synthetic-Test-Password-67!";
const TEMPORARY_PASSWORD = "Temporary-Account-Password-1!";

test("administrator user edits and password recovery are authorized, scoped, and audited", async context => {
  const fixture = await operationsFixture("admin_users");
  const userId = fixture.users.employee.id;
  const editPath = `/admin/users/${userId}`;
  const resetPath = `${editPath}/reset-password`;
  const profile = {
    displayName: "Updated Employee", email: "updated@synthetic.example",
    departmentId: fixture.otherDept.id, employeeNumber: "EMP-200", phone: "09123456789",
  };
  const resetBody = { temporaryPassword: TEMPORARY_PASSWORD, administratorPassword: ADMIN_PASSWORD };
  const patch = (body = profile, options = {}) => fixture.request(editPath, { actor: "admin", method: "PATCH", body, ...options });
  const reset = (body = resetBody, options = {}) => fixture.request(resetPath, { actor: "admin", method: "POST", body, ...options });
  function status(response, expected) {
    assert.equal(response.status, expected, JSON.stringify(response.body));
    return response.body.data;
  }

  try {
    await context.test("rejects unauthenticated, employee, technician, missing CSRF, and forced-change administrators", async () => {
      status(await patch(profile, { actor: null }), 401);
      status(await patch(profile, { actor: "employee" }), 403);
      status(await reset(resetBody, { actor: "tech" }), 403);
      status(await patch(profile, { headers: { "X-CSRF-Token": "" } }), 403);
      status(await reset(resetBody, { headers: { "X-CSRF-Token": "" } }), 403);
      await User.updateOne({ _id: fixture.users.admin._id }, { $set: { mustChangePassword: true } });
      const denied = await reset();
      status(denied, 403);
      assert.equal(denied.body.error.code, "PASSWORD_CHANGE_REQUIRED");
      await User.updateOne({ _id: fixture.users.admin._id }, { $set: { mustChangePassword: false } });
    });

    await context.test("validates fields and prevents foreign-tenant edits and department references", async () => {
      status(await fixture.request(`/admin/users/${fixture.users.foreign.id}`, { actor: "admin", method: "PATCH", body: profile }), 404);
      status(await patch({ ...profile, departmentId: fixture.foreignDept.id }), 400);
      status(await patch({ ...profile, role: "ADMINISTRATOR" }), 400);
      status(await patch({ ...profile, email: "invalid" }), 400);
      status(await fixture.request("/admin/users/not-an-id", { actor: "admin", method: "PATCH", body: profile }), 400);
      assert.equal((await User.findById(userId)).email, "employee@synthetic.example");
    });

    await context.test("persists profile details, invalidates sessions, and audits without exposing hashes", async () => {
      const response = await patch({ ...profile, email: " UPDATED@SYNTHETIC.EXAMPLE " });
      const result = status(response, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(result.user.email, profile.email);
      assert.equal(result.user.employeeNumber, "EMP-200");
      assert.equal(result.sessionsRevoked, true);
      const updated = await User.findById(userId);
      assert.equal(updated.displayName, profile.displayName);
      assert.equal(updated.department.toString(), fixture.otherDept.id);
      assert.equal(updated.phone, profile.phone);
      assert.equal(updated.sessionVersion, 1);
      assert.equal(await Session.countDocuments({ user: userId, revokedAt: { $exists: false } }), 0);
      assert.ok(await AuthenticationAudit.exists({ eventType: "USER_UPDATED", user: fixture.users.admin._id, targetUser: userId }));
      assert.equal(JSON.stringify(response.body).includes("passwordHash"), false);
      status(await fixture.request("/auth/me", { actor: "employee" }), 401);
    });

    await context.test("maps duplicate emails to a conflict and rolls back the update", async () => {
      const response = await patch({ ...profile, email: fixture.users.peer.email });
      status(response, 409);
      assert.equal(response.body.error.code, "USER_DETAILS_CONFLICT");
      assert.equal((await User.findById(userId)).email, profile.email);
    });

    await context.test("clears optional details and keeps sessions for unchanged account identity", async () => {
      const result = status(await patch({ ...profile, phone: "", employeeNumber: "" }), 200);
      assert.equal(result.user.phone, null);
      assert.equal(result.user.employeeNumber, null);
      assert.equal(result.sessionsRevoked, false);
      assert.equal((await User.findById(userId)).sessionVersion, 1);
      const directory = status(await fixture.request("/admin/access-grants/directory", { actor: "admin" }), 200);
      const entry = directory.employees.find(employee => employee.id === userId);
      assert.equal(entry.email, profile.email);
      assert.equal(entry.phone, null);
    });

    await context.test("requires the administrator password and enforces password length", async () => {
      const incorrect = await reset({ ...resetBody, administratorPassword: "Incorrect-Password-1!" });
      status(incorrect, 400);
      assert.equal(incorrect.body.error.code, "CURRENT_PASSWORD_INCORRECT");
      status(await reset({ ...resetBody, temporaryPassword: "short" }), 400);
      assert.equal((await User.findById(userId)).mustChangePassword, false);
    });

    await context.test("rolls back credentials and session revocation if the required audit fails", async () => {
      const originalCreate = AuthenticationAudit.create;
      const mock = context.mock.method(AuthenticationAudit, "create", async function (documents, ...args) {
        if (Array.isArray(documents) && documents[0]?.eventType === "PASSWORD_RESET") {
          throw new Error("Synthetic audit failure");
        }
        return originalCreate.call(this, documents, ...args);
      });
      try {
        status(await reset(), 500);
        const unchanged = await User.findById(userId).select("+passwordHash");
        assert.equal(unchanged.mustChangePassword, false);
        assert.equal(unchanged.sessionVersion, 1);
        assert.equal(await verifyPassword(ADMIN_PASSWORD, unchanged.passwordHash), true);
        assert.equal(await verifyPassword(TEMPORARY_PASSWORD, unchanged.passwordHash), false);
        assert.equal(await AuthenticationAudit.countDocuments({ eventType: "PASSWORD_RESET", outcome: "SUCCESS", targetUser: userId }), 0);
      } finally {
        mock.mock.restore();
      }
    });

    await context.test("resets the password, revokes every session, and requires a password change", async () => {
      // A fresh sign-in creates a session that the reset must revoke.
      const originalLogin = await fixture.request("/auth/login", {
        actor: null, method: "POST", body: { email: profile.email, password: ADMIN_PASSWORD },
      });
      status(originalLogin, 200);
      const originalCookie = originalLogin.headers.get("set-cookie").split(";")[0];
      const response = await reset();
      const result = status(response, 200);
      assert.equal(result.mustChangePassword, true);
      assert.equal(result.sessionsRevoked, true);
      const storedUser = await User.findById(userId).select("+passwordHash");
      assert.equal(await verifyPassword(TEMPORARY_PASSWORD, storedUser.passwordHash), true);
      assert.equal(await verifyPassword(ADMIN_PASSWORD, storedUser.passwordHash), false);
      assert.equal(storedUser.sessionVersion, 2);
      assert.equal(await Session.countDocuments({ user: userId, revokedAt: { $exists: false } }), 0);
      status(await fixture.request("/auth/me", { actor: null, headers: { Cookie: originalCookie } }), 401);
      status(await fixture.request("/auth/login", { actor: null, method: "POST", body: { email: profile.email, password: ADMIN_PASSWORD } }), 401);
      const login = await fixture.request("/auth/login", { actor: null, method: "POST", body: { email: profile.email, password: TEMPORARY_PASSWORD } });
      assert.equal(status(login, 200).user.mustChangePassword, true);
      const cookie = login.headers.get("set-cookie").split(";")[0];
      const csrf = login.body.data.csrfToken;
      const blocked = await fixture.request("/tickets", { actor: null, headers: { Cookie: cookie } });
      status(blocked, 403);
      assert.equal(blocked.body.error.code, "PASSWORD_CHANGE_REQUIRED");
      const changed = await fixture.request("/auth/change-password", {
        actor: null, method: "POST", headers: { Cookie: cookie, "X-CSRF-Token": csrf },
        body: { currentPassword: TEMPORARY_PASSWORD, newPassword: "Private-Employee-Password-2!" },
      });
      assert.equal(status(changed, 200).user.mustChangePassword, false);
      const audit = await AuthenticationAudit.findOne({ eventType: "PASSWORD_RESET", outcome: "SUCCESS", targetUser: userId }).lean();
      assert.ok(audit);
      assert.equal(audit.user.toString(), fixture.users.admin.id);
      assert.equal(JSON.stringify(audit).includes(TEMPORARY_PASSWORD), false);
      assert.equal(JSON.stringify(response.body).includes(TEMPORARY_PASSWORD), false);
      const logs = status(await fixture.request("/admin/audit-logs?category=AUTH&limit=100", { actor: "admin" }), 200).audit;
      assert.ok(logs.events.some(event => event.eventType === "PASSWORD_RESET" && event.targetUser?.id === userId));
      assert.ok(logs.events.some(event => event.eventType === "USER_UPDATED" && event.targetUser?.id === userId));
    });

    await context.test("prevents self-reset, foreign-tenant resets, and inactive-account resets", async () => {
      const self = await fixture.request(`/admin/users/${fixture.users.admin.id.toUpperCase()}/reset-password`, { actor: "admin", method: "POST", body: resetBody });
      status(self, 400);
      assert.equal(self.body.error.code, "SELF_RESET_NOT_ALLOWED");
      status(await fixture.request(`/admin/users/${fixture.users.foreign.id}/reset-password`, { actor: "admin", method: "POST", body: resetBody }), 404);
      await User.updateOne({ _id: userId }, { $set: { accountStatus: "DISABLED" } });
      const inactive = await reset();
      status(inactive, 400);
      assert.equal(inactive.body.error.code, "USER_INACTIVE");
      await User.updateOne({ _id: userId }, { $set: { accountStatus: "ACTIVE" } });
    });

    await context.test("limits repeated authorization attempts", async () => {
      let response;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        response = await reset({ ...resetBody, administratorPassword: "Incorrect-Password-1!" });
        if (response.status === 429) break;
      }
      status(response, 429);
      assert.ok(Number(response.headers.get("retry-after")) > 0);
      assert.equal(response.body.error.code, "PASSWORD_RESET_RATE_LIMITED");
    });
  } finally {
    // The fixture uses a generated test database, separate from application data.
    await fixture.close();
  }
});

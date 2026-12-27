import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { User } from "../src/modules/users/user.model.js";
import { Department } from "../src/modules/organization/department.model.js";
import { Organization } from "../src/modules/organization/organization.model.js";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { ServiceItem } from "../src/modules/catalog/serviceItem.model.js";
import { configuredApprover } from "../src/modules/approvals/approval.policy.js";
import { recordRequiredAuditEvent } from "../src/modules/auth/audit.service.js";
import { runRequiredTransaction } from "../src/shared/database/transaction.js";

const same = (a, b) => String(a) === String(b);
const ready = user => user?.accountStatus === "ACTIVE" && !user.mustChangePassword;

// Existing grants are immutable: revoke orphaned grants and issue replacements.
// The CLI is dry-run by default and restricted to the lawflow demo database.
export async function repairDemoApprovers({ apply = false, beforeApply,
  administratorEmail = "admin@deskflow.local",
  technicianEmail = "technician@deskflow.local",
  operationsTechnicianEmail = "ops.technician@deskflow.local",
} = {}) {
  return runRequiredTransaction(async session => {
    const administrators = await User.find({ email: administratorEmail, role: "ADMINISTRATOR", accountStatus: "ACTIVE" }).session(session).lean();
    assert.equal(administrators.length, 1, "Expected one active demo administrator.");
    const admin = administrators[0];
    assert.ok(ready(admin), "Administrator must have completed password setup.");
    const organization = await Organization.findById(admin.organization).session(session).lean();
    assert.ok(organization?.isActive, "Demo organization must be active.");
    const users = await User.find({ organization: organization._id }).session(session).lean();
    const departments = await Department.find({ organization: organization._id, isActive: true }).session(session).lean();
    const grants = await AccessGrant.find({ organization: organization._id, isActive: true, revokedAt: { $exists: false } })
      .select("+isActive +scopeKey").session(session).lean();
    const userById = new Map(users.map(user => [String(user._id), user]));
    const technician = users.find(user => user.email === technicianEmail);
    const opsTechnician = users.find(user => user.email === operationsTechnicianEmail);
    for (const [code, user] of [["IT", technician], ["OPS", opsTechnician]]) {
      assert.ok(ready(user) && user.role === "TECHNICIAN", `${code} replacement must be an active Technician.`);
      assert.ok(departments.some(dept => dept.code === code && same(dept._id, user.department)), `${code} replacement must belong to its department.`);
    }
    const replacements = new Map();
    const departmentChanges = [];
    for (const dept of departments) {
      if (!dept.designatedApprover) continue;
      const existing = userById.get(String(dept.designatedApprover));
      if (ready(existing) && existing.role === "TECHNICIAN" && same(existing.department, dept._id)) continue;
      const replacement = dept.code === "IT" ? technician : dept.code === "OPS" ? opsTechnician : null;
      assert.ok(replacement, `No explicit replacement configured for ${dept.code}.`);
      replacements.set(String(dept.designatedApprover), replacement);
      departmentChanges.push({ department: dept, replacement });
    }
    const backup = userById.get(String(organization.backupApprover));
    const changeBackup = !ready(backup) || backup.role !== "TECHNICIAN";
    if (changeBackup && organization.backupApprover) replacements.set(String(organization.backupApprover), technician);
    const orphaned = grants.filter(grant => !userById.has(String(grant.user)));
    for (const grant of orphaned) {
      assert.ok(replacements.has(String(grant.user)), "Orphaned grant has no explicitly mapped replacement.");
      assert.ok(!grant.department || departments.some(dept => same(dept._id, grant.department)), "Grant scope must be an active department.");
    }
    const summary = {
      applied: apply,
      departments: departmentChanges.map(({ department, replacement }) => ({ code: department.code, approver: replacement.email })),
      backupApprover: changeBackup ? technician.email : null,
      grants: orphaned.map(grant => ({ oldGrantId: String(grant._id), capability: grant.capability,
        departmentId: grant.department ? String(grant.department) : null, replacement: replacements.get(String(grant.user)).email })),
    };
    if (!apply) return summary;
    if (departmentChanges.length || changeBackup || orphaned.length) {
      assert.equal(typeof beforeApply, "function", "A backup must be saved before applying the repair.");
      await beforeApply({ database: mongoose.connection.name, organization, departments, orphanedGrants: orphaned, plan: summary });
    }
    const now = new Date();
    const audit = event => recordRequiredAuditEvent({ organization: organization._id, user: admin._id,
      outcome: "SUCCESS", reasonCode: "DEMO_APPROVER_REPAIR", ...event }, session);
    for (const { department, replacement } of departmentChanges) {
      const document = await Department.findById(department._id).session(session);
      document.designatedApprover = replacement._id;
      await document.save({ session });
      await audit({ eventType: "DEPARTMENT_UPDATED", department: department._id, targetUser: replacement._id });
    }
    if (changeBackup) {
      const document = await Organization.findById(organization._id).session(session);
      document.backupApprover = technician._id;
      await document.save({ session });
      await audit({ eventType: "ORGANIZATION_UPDATED", targetUser: technician._id });
    }
    for (const grant of orphaned) {
      const replacement = replacements.get(String(grant.user));
      // Document validation cannot validate the deleted historical recipient.
      const revoked = await AccessGrant.updateOne({ _id: grant._id, isActive: true, revokedAt: { $exists: false } }, {
        $set: { isActive: false, revokedAt: now, revokedBy: admin._id },
      }, { session });
      assert.equal(revoked.modifiedCount, 1, "Orphaned grant changed during repair.");
      await audit({ eventType: "ACCESS_GRANT_REVOKED", accessGrant: grant._id, targetUser: grant.user,
        capability: grant.capability, department: grant.department });
      const existing = await AccessGrant.exists({ organization: organization._id, user: replacement._id,
        capability: grant.capability, department: grant.department || null, isActive: true, revokedAt: { $exists: false } }).session(session);
      if (!existing) {
        const [created] = await AccessGrant.create([{ organization: organization._id, user: replacement._id,
          capability: grant.capability, department: grant.department || null, grantedBy: admin._id }], { session });
        await audit({ eventType: "ACCESS_GRANT_CREATED", accessGrant: created._id, targetUser: replacement._id,
          capability: grant.capability, department: grant.department });
      }
    }
    const accessService = await ServiceItem.findOne({ organization: organization._id, code: "ACCESS", isActive: true }).session(session).lean();
    assert.ok(accessService?.requiresApproval, "System Access Request must require approval.");
    // Fail atomically if a primary or fallback cannot actually approve an employee request.
    for (const employee of users.filter(user => ready(user) && user.role === "EMPLOYEE")) {
      await configuredApprover(employee, accessService, session);
    }
    return summary;
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    assert.ok(process.argv.slice(2).every(arg => arg === "--apply"), "Usage: node scripts/repair-demo-approvers.js [--apply]");
    assert.notEqual(process.env.NODE_ENV, "production", "This script is only for the demo environment.");
    await mongoose.connect(env.mongodbUri, { autoIndex: false, autoCreate: false });
    assert.equal(mongoose.connection.name, "lawflow", "Refusing to repair a database other than lawflow.");
    const summary = await repairDemoApprovers({ apply: process.argv.includes("--apply"), beforeApply: async snapshot => {
      const directory = fileURLToPath(new URL("../../.tmp/demo-approver-backups/", import.meta.url));
      await fs.mkdir(directory, { recursive: true });
      const backupPath = path.join(directory, `${Date.now()}-${randomUUID()}.json`);
      await fs.writeFile(backupPath, JSON.stringify(snapshot, null, 2), { flag: "wx" });
      console.log(`Repair backup: ${backupPath}`);
    } });
    console.log(JSON.stringify(summary, null, 2));
  } catch (error) {
    console.error("Demo approver repair failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

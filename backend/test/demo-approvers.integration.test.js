import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { operationsFixture } from "./support/operations.js";
import { repairDemoApprovers } from "../scripts/repair-demo-approvers.js";
import { Department } from "../src/modules/organization/department.model.js";
import { Organization } from "../src/modules/organization/organization.model.js";
import { User } from "../src/modules/users/user.model.js";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { ServiceItem } from "../src/modules/catalog/serviceItem.model.js";
import { Approval } from "../src/modules/approvals/approval.model.js";
import { AuthenticationAudit } from "../src/modules/auth/authenticationAudit.model.js";

test("demo approver repair is transactional, preserves grant history, and restores request routing", async context => {
  const f = await operationsFixture("demo_appr");
  try {
    const deletedIT = new mongoose.Types.ObjectId(), deletedOPS = new mongoose.Types.ObjectId();
    await Department.collection.updateOne({ _id: f.dept._id }, { $set: { code: "IT", designatedApprover: deletedIT } });
    await Department.collection.updateOne({ _id: f.otherDept._id }, { $set: { code: "OPS", designatedApprover: deletedOPS } });
    await User.updateOne({ _id: f.users.tech2._id }, { $set: { department: f.otherDept._id } });
    await Organization.collection.updateOne({ _id: f.org._id }, { $set: { backupApprover: deletedIT } });
    const orphaned = [
      [deletedIT, "department_supervise", f.dept._id], [deletedIT, "ticket_triage", null],
      [deletedIT, "asset_manage", null], [deletedOPS, "department_supervise", f.otherDept._id],
    ].map(([user, capability, department]) => ({ organization: f.org._id, user, capability, department,
      isActive: true, scopeKey: department ? `DEPARTMENT:${department}` : "ORGANIZATION", grantedBy: f.users.admin._id }));
    await AccessGrant.collection.insertMany(orphaned);
    const service = await ServiceItem.create({ organization: f.org._id, code: "ACCESS", name: "System Access Request",
      ticketType: "REQUEST", requiresApproval: true, slaPolicy: f.policy._id });
    const options = { administratorEmail: f.users.admin.email, technicianEmail: f.users.tech.email,
      operationsTechnicianEmail: f.users.tech2.email };
    const initialCount = await AccessGrant.countDocuments();
    const preview = await repairDemoApprovers(options);
    assert.equal(preview.grants.length, 4);
    assert.equal(preview.departments.length, 2);
    assert.equal(await AccessGrant.countDocuments(), initialCount);
    assert.equal(String((await Organization.findById(f.org._id)).backupApprover), String(deletedIT));

    const originalCreate = AuthenticationAudit.create;
    const failure = context.mock.method(AuthenticationAudit, "create", function (documents, ...args) {
      if (documents[0]?.reasonCode === "DEMO_APPROVER_REPAIR") throw new Error("Synthetic repair audit failure");
      return originalCreate.call(this, documents, ...args);
    });
    await assert.rejects(repairDemoApprovers({ ...options, apply: true, beforeApply: async () => {} }), /Synthetic repair audit failure/);
    failure.mock.restore();
    assert.equal(String((await Department.findById(f.dept._id)).designatedApprover), String(deletedIT));
    assert.equal(await AccessGrant.countDocuments(), initialCount);

    let backup;
    await repairDemoApprovers({ ...options, apply: true, beforeApply: async snapshot => { backup = snapshot; } });
    assert.equal(backup.orphanedGrants.length, 4);
    assert.equal(String((await Organization.findById(f.org._id)).backupApprover), f.users.tech.id);
    assert.equal(await AccessGrant.countDocuments({ user: { $in: [deletedIT, deletedOPS] }, isActive: true }), 0);
    assert.equal(await AccessGrant.countDocuments({ user: { $in: [deletedIT, deletedOPS] }, revokedBy: f.users.admin._id }), 4);
    const afterCount = await AccessGrant.countDocuments();
    const repeated = await repairDemoApprovers({ ...options, apply: true });
    assert.equal(repeated.grants.length, 0);
    assert.equal(repeated.departments.length, 0);
    assert.equal(repeated.backupApprover, null);
    assert.equal(await AccessGrant.countDocuments(), afterCount);

    for (const [actor, approver] of [["employee", f.users.tech], ["other", f.users.tech2]]) {
      const response = await f.post("/tickets", actor, { serviceItemId: service.id, urgency: "MEDIUM",
        title: "Demo system access verification", description: "Please enable access to the presentation application." });
      assert.equal(response.status, 201, JSON.stringify(response.body));
      assert.equal(response.body.data.ticket.status, "WAITING_APPROVAL");
      const round = await Approval.findOne({ ticket: response.body.data.ticket.id, status: "PENDING" });
      assert.equal(String(round.approver), approver.id);
    }
  } finally {
    await f.close();
  }
});

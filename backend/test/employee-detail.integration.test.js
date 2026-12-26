import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { operationsFixture } from "./support/operations.js";
import { User } from "../src/modules/users/user.model.js";
import { Ticket } from "../src/modules/tickets/ticket.model.js";
import { Asset } from "../src/modules/assets/asset.model.js";
import { AssetAssignment } from "../src/modules/assets/assetAssignment.model.js";
import { AuthenticationAudit } from "../src/modules/auth/authenticationAudit.model.js";

test("employee detail records are paginated, accurate, safe, and organization-scoped", async context => {
  let fixture;
  try {
    fixture = await operationsFixture("empdetail");
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
  const employeeId = fixture.users.employee.id;
  const techId = fixture.users.tech.id;
  const root = `/admin/users/${employeeId}`;
  async function get(path, actor = "admin", expected = 200) {
    const response = await fixture.request(path, { actor });
    assert.equal(response.status, expected, JSON.stringify(response.body));
    if (expected === 200) assert.equal(response.headers.get("cache-control"), "no-store");
    return response.body;
  }

  try {
    const requested = await fixture.ticket("employee");
    const assigned = await fixture.ticket("peer");
    await Ticket.updateMany({ _id: { $in: [requested.id, assigned.id] } }, { $set: { assignee: techId } });
    const hardware = await fixture.asset();
    await Asset.updateOne({ _id: hardware.id }, { $set: { status: "ASSIGNED" } });
    await AssetAssignment.create({
      organization: fixture.org._id, asset: hardware.id, custodian: employeeId,
      departmentSnapshot: { id: fixture.dept.id, name: fixture.dept.name }, assignedBy: fixture.users.admin._id,
      assignedAt: new Date("2026-10-01T08:00:00Z"),
    });

    await context.test("only active administrators with completed password changes can read profiles and tabs", async () => {
      for (const endpoint of [root, `${root}/tickets`, `${root}/assets`, `${root}/activity`, `/admin/records/tickets/${requested.id}`]) {
        await get(endpoint, null, 401);
        await get(endpoint, "employee", 403);
        await get(endpoint, "tech", 403);
      }
      await User.updateOne({ _id: fixture.users.admin._id }, { $set: { mustChangePassword: true } });
      await get(root, "admin", 403);
      await get(`/admin/records/assets/${hardware.id}`, "admin", 403);
      await User.updateOne({ _id: fixture.users.admin._id }, { $set: { mustChangePassword: false } });
    });

    await context.test("profile contains dates, current counts, grants, and department options without credentials", async () => {
      const { employee, departments } = (await get(root)).data;
      assert.equal(employee.id, employeeId);
      assert.equal(employee.openTicketsCount, 1);
      assert.equal(employee.assignedAssetsCount, 1);
      assert.equal(employee.departmentName, fixture.dept.name);
      assert.ok(employee.createdAt);
      assert.ok(employee.lastLoginAt);
      assert.ok(departments.some(department => department.id === fixture.otherDept.id));
      for (const field of ["passwordHash", "sessionVersion", "organization", "__v"]) assert.equal(Object.hasOwn(employee, field), false);
      const tech = (await get(`/admin/users/${techId}`)).data.employee;
      assert.equal(tech.openTicketsCount, 2);
      assert.ok(tech.grants.some(grant => grant.capability === "support"));
      const directory = (await get("/admin/access-grants/directory")).data.employees;
      assert.equal(directory.find(user => user.id === techId).openTicketsCount, 2);
    });

    await context.test("tickets include requested records and technician assignments without duplicates", async () => {
      const employeeTickets = (await get(`${root}/tickets`)).data;
      assert.deepEqual(employeeTickets.tickets.map(ticket => ticket.id), [requested.id]);
      const first = (await get(`/admin/users/${techId}/tickets?page=1&limit=1`)).data;
      const second = (await get(`/admin/users/${techId}/tickets?page=2&limit=1`)).data;
      assert.equal(first.pagination.totalItems, 2);
      assert.equal(first.pagination.totalPages, 2);
      assert.notEqual(first.tickets[0].id, second.tickets[0].id);
      assert.equal(first.tickets[0].assignee.id, techId);
      assert.equal(Object.hasOwn(first.tickets[0], "description"), false);
      assert.equal((await get(`/admin/users/${fixture.users.other.id}/tickets`)).data.tickets.length, 0);
    });

    await context.test("assigned assets include current custody and exclude returned hardware", async () => {
      const retiredAssignment = await fixture.asset();
      await AssetAssignment.create({
        organization: fixture.org._id, asset: retiredAssignment.id, custodian: employeeId,
        departmentSnapshot: { id: fixture.dept.id }, assignedBy: fixture.users.admin._id,
        assignedAt: new Date("2026-09-01T08:00:00Z"), returnedAt: new Date("2026-09-02T08:00:00Z"),
      });
      const { assets, pagination } = (await get(`${root}/assets`)).data;
      assert.equal(pagination.totalItems, 1);
      assert.equal(assets[0].id, hardware.id);
      assert.equal(assets[0].assetTag, hardware.assetTag);
      assert.ok(assets[0].assignedAt);
      assert.equal((await get(`/admin/users/${fixture.users.other.id}/assets`)).data.assets.length, 0);
    });

    await context.test("activity includes targeted account/permission changes and related ticket actions in date order", async () => {
      await AuthenticationAudit.create([
        { organization: fixture.org._id, user: fixture.users.admin._id, targetUser: employeeId, eventType: "USER_UPDATED", outcome: "SUCCESS", occurredAt: new Date("2030-01-01T10:00:00Z") },
        { organization: fixture.org._id, user: fixture.users.admin._id, targetUser: employeeId, eventType: "PASSWORD_RESET", outcome: "SUCCESS", occurredAt: new Date("2030-01-01T11:00:00Z") },
        { organization: fixture.org._id, user: fixture.users.admin._id, targetUser: employeeId, eventType: "ACCESS_GRANT_REVOKED", capability: "support", outcome: "SUCCESS", occurredAt: new Date("2030-01-01T12:00:00Z") },
        { organization: fixture.org._id, user: techId, ticket: requested.id, eventType: "TICKET_WORK_STARTED", outcome: "SUCCESS", occurredAt: new Date("2030-01-01T13:00:00Z") },
        { organization: fixture.org._id, user: fixture.users.peer._id, eventType: "PROFILE_UPDATED", outcome: "SUCCESS", occurredAt: new Date("2030-01-01T14:00:00Z") },
        { organization: fixture.foreignOrg._id, user: employeeId, eventType: "PROFILE_UPDATED", outcome: "SUCCESS", occurredAt: new Date("2030-01-01T15:00:00Z") },
      ]);
      const activity = (await get(`${root}/activity?limit=100`)).data;
      assert.deepEqual(activity.events.slice(0, 4).map(event => event.eventType), ["TICKET_WORK_STARTED", "ACCESS_GRANT_REVOKED", "PASSWORD_RESET", "USER_UPDATED"]);
      assert.equal(activity.events[0].ticket.id, requested.id);
      assert.equal(activity.events[0].actor.id, techId);
      assert.equal(activity.events.some(event => event.eventType === "PROFILE_UPDATED"), false);
      for (const field of ["ipAddress", "client", "data", "passwordHash"]) assert.equal(Object.hasOwn(activity.events[0], field), false);
    });

    await context.test("record links expose metadata while preserving operational authorization", async () => {
      const ticket = (await get(`/admin/records/tickets/${requested.id}`)).data.record;
      assert.equal(ticket.reference, requested.reference);
      assert.equal(Object.hasOwn(ticket, "description"), false);
      const asset = (await get(`/admin/records/assets/${hardware.id}`)).data.record;
      assert.equal(asset.assetTag, hardware.assetTag);
      assert.equal(asset.departmentName, fixture.dept.name);
      assert.equal(Object.hasOwn(asset, "meshNodeId"), false);
      // The new read-only views do not grant administrator access to operational endpoints.
      await get(`/tickets/${requested.id}`, "admin", 404);
    });

    await context.test("rejects cross-tenant references, malformed IDs, and invalid pagination", async () => {
      for (const tab of ["", "/tickets", "/assets", "/activity"]) await get(`/admin/users/${fixture.users.foreign.id}${tab}`, "admin", 404);
      await get("/admin/users/not-an-id", "admin", 400);
      await get(`/admin/users/${new mongoose.Types.ObjectId()}`, "admin", 404);
      for (const query of ["page=0", "page=-1", "limit=101", "page=1&page=2", "search=private"]) await get(`${root}/tickets?${query}`, "admin", 400);
      const foreignTicket = await Ticket.collection.insertOne({
        ...(await Ticket.findById(requested.id)).toObject(), _id: new mongoose.Types.ObjectId(),
        organization: fixture.foreignOrg._id, requester: fixture.users.foreign._id,
      });
      await get(`/admin/records/tickets/${foreignTicket.insertedId}`, "admin", 404);
      const foreignAsset = await Asset.create({ organization: fixture.foreignOrg._id, assetTag: "FOREIGN-1", category: "LAPTOP", department: fixture.foreignDept._id, creator: fixture.users.foreign._id });
      await get(`/admin/records/assets/${foreignAsset.id}`, "admin", 404);
    });
  } finally {
    await fixture.close();
  }
});

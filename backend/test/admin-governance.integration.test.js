import assert from "node:assert/strict";
import test from "node:test";
import { AuthenticationAudit } from "../src/modules/auth/authenticationAudit.model.js";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { operationsFixture } from "./support/operations.js";

function data(response, expected = 200) {
  assert.equal(response.status, expected, JSON.stringify(response.body));
  return response.body?.data;
}

test("administrator governance overview and audit logs stay organization-scoped and safe", async () => {
  const fixture = await operationsFixture("admin");
  try {
    fixture.users.admin.avatarUrl = "/uploads/avatars/admin-profile.webp";
    await fixture.users.admin.save();
    const overviewResponse = await fixture.request("/admin/overview", { actor: "admin" });
    const overview = data(overviewResponse).overview;
    assert.equal(overview.summary.roleCounts.EMPLOYEE, 3);
    assert.equal(overview.summary.roleCounts.TECHNICIAN, 4);
    assert.equal(overview.summary.roleCounts.ADMINISTRATOR, 1);
    assert.ok(overview.telemetry.activeSessions >= 8);

    const operations = overview.departmentReadiness.find((department) => department.code === "OPS");
    const finance = overview.departmentReadiness.find((department) => department.code === "FIN");
    assert.equal(operations.activeUserCount, 7);
    assert.equal(operations.activeSupportTechnicianCount, 2);
    assert.equal(operations.activeLocationCount, 1);
    assert.equal(operations.hasTicketTriage, true);
    assert.equal(operations.hasDepartmentSupervisor, true);
    assert.equal(operations.hasApprover, true);
    assert.equal(finance.activeSupportTechnicianCount, 0);
    assert.equal(finance.hasApprover, false);

    const now = new Date();
    await AuthenticationAudit.create([
      {
        eventType: "LOGIN",
        outcome: "SUCCESS",
        organization: fixture.org._id,
        user: fixture.users.admin._id,
        ipAddress: "192.0.2.10",
        occurredAt: now,
      },
      {
        eventType: "AUTHORIZATION_DENIED",
        outcome: "DENIED",
        organization: fixture.org._id,
        user: fixture.users.admin._id,
        occurredAt: new Date(now.getTime() - 1000),
      },
      {
        eventType: "TICKET_CREATED",
        outcome: "SUCCESS",
        organization: fixture.org._id,
        user: fixture.users.admin._id,
        ticketReference: "TCK-PRIVATE-123",
        occurredAt: now,
      },
      {
        eventType: "LOGIN",
        outcome: "SUCCESS",
        organization: fixture.foreignOrg._id,
        user: fixture.users.foreign._id,
        occurredAt: now,
      },
    ]);

    const authLogs = data(await fixture.request(
      "/admin/audit-logs?category=AUTH&limit=1",
      { actor: "admin" },
    )).audit;
    assert.equal(authLogs.pagination.total >= 2, true);
    assert.equal(authLogs.events.length, 1);
    assert.equal(authLogs.events[0].category, "AUTH");
    assert.equal(authLogs.events[0].actor.displayName, "admin");
    assert.equal(authLogs.events[0].actor.avatarUrl, "/uploads/avatars/admin-profile.webp");
    assert.equal(authLogs.events[0].actor.department.name, "Operations");
    assert.equal(Object.hasOwn(authLogs.events[0], "ticket"), false);
    assert.equal(Object.hasOwn(authLogs.events[0], "ticketReference"), false);
    assert.equal(JSON.stringify(authLogs).includes("TCK-PRIVATE-123"), false);
    assert.equal(JSON.stringify(authLogs).includes("foreign"), false);

    const deniedLogs = data(await fixture.request(
      "/admin/audit-logs?category=AUTH&outcome=DENIED",
      { actor: "admin" },
    )).audit;
    assert.ok(deniedLogs.events.length >= 1);
    assert.ok(deniedLogs.events.every((event) => event.outcome === "DENIED"));
    assert.equal(data(await fixture.request(
      "/admin/audit-logs?category=CONFIG",
      { actor: "admin" },
    )).audit.events.length, 0);
    assert.equal((await fixture.request(
      "/admin/audit-logs?category=TICKET",
      { actor: "admin" },
    )).status, 200);
    const firstTicket = await fixture.ticket();
    const secondTicket = await fixture.ticket();
    data(await fixture.command(firstTicket.id, "claim", "tech"));
    data(await fixture.command(firstTicket.id, "start", "tech"));
    data(await fixture.command(firstTicket.id, "resolve", "tech", { summary: "Restored the test equipment", resolutionCode: "FIXED" }));
    const ticketLogs = data(await fixture.request(`/admin/audit-logs?ticketId=${firstTicket.id}`, { actor: "admin" })).audit;
    assert.deepEqual(ticketLogs.events.map((event) => event.eventType).sort(), ["TICKET_CREATED", "TICKET_RESOLVED"]);
    assert.ok(ticketLogs.events.every((event) => event.ticket.id === firstTicket.id));
    assert.ok(ticketLogs.events.every((event) => event.ticket.reference === firstTicket.reference));
    assert.ok(ticketLogs.events.every((event) => event.ticket.canOpen === false));
    assert.equal(JSON.stringify(ticketLogs).includes(secondTicket.id), false);
    assert.equal(JSON.stringify(ticketLogs).includes("Synthetic equipment issue"), false);
    assert.equal((await fixture.request("/admin/audit-logs?ticketId=invalid", { actor: "admin" })).status, 400);
    assert.equal((await fixture.request(`/admin/audit-logs?ticketId=${firstTicket.id}`, { actor: "employee" })).status, 403);
    await AccessGrant.create({ organization: fixture.org._id, user: fixture.users.admin._id, capability: "department_supervise", department: fixture.dept._id, grantedBy: fixture.users.admin._id });
    const permitted = data(await fixture.request(`/admin/audit-logs?ticketId=${firstTicket.id}`, { actor: "admin" })).audit;
    assert.ok(permitted.events.every((event) => event.ticket.canOpen === true));
    assert.equal((await fixture.request("/admin/overview", { actor: "employee" })).status, 403);

    const directory = data(await fixture.request("/assets/directory", { actor: "triage" }));
    const administrator = directory.users.find((user) => user.id === fixture.users.admin.id);
    const employee = directory.users.find((user) => user.id === fixture.users.employee.id);
    assert.equal(administrator.avatarUrl, "/uploads/avatars/admin-profile.webp");
    assert.equal(employee.avatarUrl, null);
    assert.equal(directory.users.some((user) => user.id === fixture.users.foreign.id), false);
    assert.equal(directory.users.some((user) => Object.hasOwn(user, "passwordHash")), false);
    assert.equal((await fixture.request("/assets/directory", { actor: "employee" })).status, 403);
  } finally {
    await fixture.close();
  }
});

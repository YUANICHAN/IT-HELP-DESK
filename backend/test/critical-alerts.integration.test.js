import assert from "node:assert/strict";
import test from "node:test";
import { operationsFixture } from "./support/operations.js";
import { Ticket } from "../src/modules/tickets/ticket.model.js";
import { TicketEvent } from "../src/modules/tickets/ticketEvent.model.js";
import { AuthenticationAudit } from "../src/modules/auth/authenticationAudit.model.js";
import { processPendingOutboxEvents } from "../src/modules/outbox/outbox.service.js";

test("critical alerts are globally acknowledged, scoped, and independent of notification read state", async context => {
  const f = await operationsFixture("crit_alert");
  const data = (response, status = 200) => { assert.equal(response.status, status, JSON.stringify(response.body)); return response.body.data };
  const feed = async actor => data(await f.request("/notifications", { actor })).criticalTickets;
  const acknowledge = (id, actor = "tech", overrides = {}) => f.request(`/tickets/${id}/acknowledge`, { actor, method: "PATCH", body: {}, ...overrides });
  try {
    const critical = await f.ticket("employee", { urgency: "CRITICAL" });
    const second = await f.ticket("employee", { urgency: "CRITICAL" });
    const foreignDepartment = await f.ticket("other", { urgency: "CRITICAL" });
    await f.ticket("employee", { urgency: "HIGH" });
    await processPendingOutboxEvents();

    await context.test("feeds current CRITICAL records even without unread notifications and excludes other scopes", async () => {
      let tickets = await feed("tech");
      assert.deepEqual(new Set(tickets.map(ticket => ticket.id)), new Set([critical.id, second.id]));
      assert.equal((await feed("employee")).length, 0);
      assert.equal((await feed("foreign")).length, 0);
      assert.equal((await feed("admin")).length, 3);
      const record = tickets.find(ticket => ticket.id === critical.id);
      assert.equal(record.requesterName, "employee");
      assert.equal(record.reference, critical.reference);
      assert.equal(record.urgency, "CRITICAL");
      assert.equal(record.acknowledgedAt, null);
      assert.equal(record.assignedTo, null);
      const notices = data(await f.request("/notifications", { actor: "tech" })).notifications;
      const notice = notices.find(notification => notification.resource.id === critical.id);
      assert.equal(notice.urgency, "CRITICAL");
      assert.equal(notice.requesterName, "employee");
      data(await f.request("/notifications/read-all", { actor: "tech", method: "POST", body: {} }));
      tickets = await feed("tech");
      assert.equal(tickets.length, 2);
      assert.equal(data(await f.request("/notifications", { actor: "tech" })).unreadTotal, 0);
    });

    await context.test("enforces auth, CSRF, IT role, organization, and department scope", async () => {
      data(await acknowledge(critical.id, null), 401);
      data(await acknowledge(critical.id, "employee"), 403);
      data(await acknowledge(critical.id, "tech", { headers: { "X-CSRF-Token": "invalid" } }), 403);
      data(await acknowledge(foreignDepartment.id, "tech"), 404);
      data(await acknowledge(critical.id, "foreign"), 403);
      data(await acknowledge(critical.id, "tech", { body: { acknowledgedBy: f.users.admin.id } }), 400);
    });

    await context.test("concurrent acknowledgements write one actor, one event, and one audit entry", async () => {
      const results = await Promise.all([acknowledge(critical.id, "tech"), acknowledge(critical.id, "tech2")]);
      const first = data(results[0]).ticket;
      const other = data(results[1]).ticket;
      assert.ok(first.acknowledgedAt);
      assert.equal(first.acknowledgedBy, other.acknowledgedBy);
      assert.equal(first.acknowledgedAt, other.acknowledgedAt);
      assert.equal(await TicketEvent.countDocuments({ ticket: critical.id, type: "ACKNOWLEDGED" }), 1);
      assert.equal(await AuthenticationAudit.countDocuments({ ticket: critical.id, eventType: "TICKET_ACKNOWLEDGED" }), 1);
      assert.equal((await feed("tech")).some(ticket => ticket.id === critical.id), false);
      assert.equal((await feed("tech2")).some(ticket => ticket.id === critical.id), false);
      assert.equal((await feed("admin")).some(ticket => ticket.id === critical.id), false);
      const replay = data(await acknowledge(critical.id, "admin")).ticket;
      assert.equal(replay.acknowledgedBy, first.acknowledgedBy);
      assert.equal(replay.version, first.version);
      const detail = data(await f.request(`/tickets/${critical.id}`, { actor: "employee" })).ticket;
      assert.equal(detail.acknowledgedAt, first.acknowledgedAt);
      assert.equal(detail.acknowledgedBy, first.acknowledgedBy);
    });

    await context.test("claiming acknowledges atomically and resolved work stops appearing", async () => {
      data(await f.command(second.id, "claim", "tech"));
      const stored = await Ticket.findById(second.id);
      assert.ok(stored.acknowledgedAt);
      assert.equal(stored.acknowledgedBy.toString(), f.users.tech.id);
      assert.equal((await feed("tech2")).some(ticket => ticket.id === second.id), false);
      await Ticket.updateOne({ _id: foreignDepartment.id }, { $set: { status: "RESOLVED" } });
      assert.equal((await feed("admin")).length, 0);
      data(await acknowledge(foreignDepartment.id, "admin"), 409);
    });

    await context.test("audit failures roll back acknowledgement and admins can acknowledge organization-wide", async () => {
      const ticket = await f.ticket("other", { urgency: "CRITICAL" });
      const original = AuthenticationAudit.create;
      const mock = context.mock.method(AuthenticationAudit, "create", async function (documents, ...args) {
        if (Array.isArray(documents) && documents[0]?.eventType === "TICKET_ACKNOWLEDGED") throw new Error("Synthetic acknowledgement audit failure");
        return original.call(this, documents, ...args);
      });
      try { data(await acknowledge(ticket.id, "admin"), 500) } finally { mock.mock.restore() }
      assert.equal((await Ticket.findById(ticket.id)).acknowledgedAt, null);
      assert.equal(await TicketEvent.countDocuments({ ticket: ticket.id, type: "ACKNOWLEDGED" }), 0);
      assert.ok(data(await acknowledge(ticket.id, "admin")).ticket.acknowledgedAt);
    });
  } finally { await f.close() }
});

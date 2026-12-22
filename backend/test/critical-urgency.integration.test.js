import assert from "node:assert/strict";
import test from "node:test";
import { Ticket } from "../src/modules/tickets/ticket.model.js";
import { SlaCycle } from "../src/modules/service-levels/slaCycle.model.js";
import { processPendingOutboxEvents } from "../src/modules/outbox/outbox.service.js";
import { operationsFixture } from "./support/operations.js";

function data(response, expected = 200) {
  assert.equal(response.status, expected, JSON.stringify(response.body));
  return response.body.data;
}

test("Critical urgency submits as P1 with configured SLA deadlines and preserves existing urgency mappings", async () => {
  const f = await operationsFixture("critical");
  try {
    const catalog = data(await f.request("/catalog"));
    assert.deepEqual(catalog.items.find((item) => item.id === f.service.id).allowedUrgencies, ["LOW", "MEDIUM", "HIGH", "CRITICAL"]);
    let critical;
    for (const [urgency, priority] of [["LOW", "P4"], ["MEDIUM", "P3"], ["HIGH", "P2"], ["CRITICAL", "P1"]]) {
      const ticket = data(await f.post("/tickets", "employee", {
        serviceItemId: f.service.id, title: `Submission with ${urgency} urgency`,
        description: "This isolated request verifies supported urgency and priority mapping.", urgency,
      }), 201).ticket;
      assert.equal(ticket.urgency, urgency);
      assert.equal(ticket.priority, priority);
      const stored = await Ticket.findById(ticket.id).lean();
      assert.equal(stored.urgency, urgency);
      assert.equal(stored.priority, priority);
      if (urgency === "CRITICAL") critical = ticket;
    }
    const cycle = await SlaCycle.findOne({ ticket: critical.id, cycleNumber: 1 }).lean();
    assert.equal(cycle.priority, "P1");
    assert.equal(cycle.responseBudgetSeconds, f.policy.targets.P1.responseSeconds);
    assert.equal(cycle.resolutionBudgetSeconds, f.policy.targets.P1.resolutionSeconds);
    assert.ok(cycle.cachedResponseDueAt instanceof Date);
    assert.ok(cycle.cachedResolutionDueAt instanceof Date);
    assert.ok(cycle.cachedResponseDueAt > new Date(critical.submittedAt));
    assert.ok(cycle.cachedResolutionDueAt > cycle.cachedResponseDueAt);
    const detail = data(await f.request(`/tickets/${critical.id}`)).ticket;
    assert.equal(detail.priority, "P1");
    assert.ok(detail.slaCycles[0].response.dueAt);
    assert.ok(detail.slaCycles[0].resolution.dueAt);
    const triaged = data(await f.command(critical.id, "triage", "triage", {
      category: "NETWORK", impact: "LOW", urgency: "CRITICAL", reason: "Verify critical urgency remains P1 during triage",
    })).ticket;
    assert.equal(triaged.priority, "P1");
    assert.equal(triaged.urgency, "CRITICAL");
    assert.equal((await f.command(critical.id, "triage", "triage", { category: "NETWORK", impact: "CRITICAL" })).status, 400);
    assert.equal((await f.post("/tickets", "employee", {
      serviceItemId: f.service.id, title: "Unsupported urgency must remain invalid",
      description: "An unsupported urgency should be rejected before any ticket is created.", urgency: "EMERGENCY",
    })).status, 400);
  } finally {
    await processPendingOutboxEvents();
    await f.close();
  }
});

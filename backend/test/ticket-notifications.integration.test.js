import assert from "node:assert/strict";
import test from "node:test";
import { processPendingOutboxEvents } from "../src/modules/outbox/outbox.service.js";
import { operationsFixture } from "./support/operations.js";

function data(response, expected = 200) {
  assert.equal(response.status, expected, JSON.stringify(response.body));
  return response.body.data;
}

test("new-ticket and critical-priority alerts reach eligible technicians and link only to the authorized ticket", async () => {
  const f = await operationsFixture("notify");
  try {
    const first = await f.ticket();
    await processPendingOutboxEvents();
    let feed = data(await f.request("/notifications", { actor: "tech" }));
    const opened = feed.notifications.find((notification) => notification.eventType === "TICKET_CREATED" && notification.resource.id === first.id);
    assert.ok(opened);
    assert.equal(opened.resource.link, `/api/v1/tickets/${first.id}`);
    assert.equal(opened.metadata.reference, first.reference);
    assert.equal(opened.priority, "P2");
    assert.equal(opened.title, "New ticket opened");
    assert.equal(JSON.stringify(opened).includes("Synthetic equipment issue"), false);
    const other = await f.ticket("other");
    await processPendingOutboxEvents();
    feed = data(await f.request("/notifications", { actor: "tech" }));
    assert.equal(feed.notifications.some((notification) => notification.resource.id === other.id), false);
    assert.equal(data(await f.request("/notifications", { actor: "foreign" })).notifications.length, 0);

    data(await f.command(first.id, "triage", "triage", { category: "NETWORK", impact: "HIGH", urgency: "HIGH", reason: "Critical service outage" }));
    await processPendingOutboxEvents();
    feed = data(await f.request("/notifications", { actor: "tech" }));
    const critical = feed.notifications.find((notification) => notification.eventType === "TICKET_TRIAGED" && notification.resource.id === first.id);
    assert.ok(critical);
    assert.equal(critical.priority, "P1");
    assert.equal(critical.metadata.priority, "P1");
    assert.equal(critical.resource.link, `/api/v1/tickets/${first.id}`);
    assert.equal((await f.request(`/notifications/${critical.id}/read`, { actor: "peer", method: "POST", body: {} })).status, 404);
    assert.equal((await f.request(`/notifications/${critical.id}`, { actor: "tech", method: "DELETE", body: {} })).status, 409);
    assert.ok(data(await f.request(`/notifications/${critical.id}/read`, { actor: "tech", method: "POST", body: {} })).notification.readAt);
    assert.equal((await f.request(`/notifications/${critical.id}`, { actor: "peer", method: "DELETE", body: {} })).status, 404);
    assert.equal((await f.request(`/notifications/${critical.id}`, { actor: "tech", method: "DELETE", body: {}, headers: { "X-CSRF-Token": "invalid" } })).status, 403);
    assert.equal(data(await f.request(`/notifications/${critical.id}`, { actor: "tech", method: "DELETE", body: {} })).deleted, true);
    assert.equal(data(await f.request("/notifications", { actor: "tech" })).notifications.some((notification) => notification.id === critical.id), false);
    const otherUnread = data(await f.request("/notifications", { actor: "tech2" })).unreadTotal;
    assert.equal((await f.request("/notifications/read-all", { actor: "tech", method: "POST", body: {}, headers: { "X-CSRF-Token": "invalid" } })).status, 403);
    assert.ok(data(await f.request("/notifications/read-all", { actor: "tech", method: "POST", body: {} })).updated >= 1);
    assert.equal(data(await f.request("/notifications", { actor: "tech" })).unreadTotal, 0);
    assert.equal(data(await f.request("/notifications", { actor: "tech2" })).unreadTotal, otherUnread);
    data(await f.command(first.id, "claim", "tech2"));
    await processPendingOutboxEvents();
    const revoked = data(await f.request("/notifications", { actor: "tech" }));
    assert.equal(revoked.notifications.some((notification) => notification.resource.id === first.id), false);
  } finally {
    await processPendingOutboxEvents();
    await f.close();
  }
});

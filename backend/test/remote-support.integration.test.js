import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import mongoose from "mongoose";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { Asset } from "../src/modules/assets/asset.model.js";
import { Ticket } from "../src/modules/tickets/ticket.model.js";
import { operationsFixture } from "./support/operations.js";

test("remote support enforces access and builds ordered direct URLs from the live selected asset", async () => {
  const names = ["MESHCENTRAL_URL"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  Object.assign(process.env, {
    MESHCENTRAL_URL: "https://mesh.example.test/support/?hide=15&gotonode=stale#old",
  });
  const f = await operationsFixture("remote");
  try {
    const asset = await f.asset({ shared: true });
    const ticket = await f.ticket("employee", { assetIds: [asset.id] });
    const path = `/tickets/${ticket.id}/remote-session`;
    const start = (actor = "tech", body = {}, headers = {}) => f.request(path, { method: "POST", actor, body, headers });
    const expectError = async (promise, status, code) => {
      const response = await promise;
      assert.equal(response.status, status, JSON.stringify(response.body));
      assert.equal(response.body.error.code, code);
    };

    await expectError(start("employee"), 403, "REMOTE_SUPPORT_FORBIDDEN");
    assert.equal((await start(null)).status, 401);
    assert.equal((await start("tech", {}, { "X-CSRF-Token": "invalid" })).status, 403);
    await expectError(f.request("/tickets/not-an-id/remote-session", { method: "POST", actor: "tech", body: {} }), 404, "TICKET_NOT_FOUND");
    await expectError(start("tech", { assetId: crypto.randomBytes(12).toString("hex") }), 422, "ASSET_NOT_LINKED");
    await expectError(start("tech", { assetId: {} }), 422, "INVALID_ASSET_ID");
    // Legacy snapshot node fields must never override the live assets collection.
    await Ticket.collection.updateOne({ _id: new mongoose.Types.ObjectId(ticket.id) }, {
      $set: { assetSnapshots: ticket.assetSnapshots.map(snapshot => ({ ...snapshot, meshNodeId: "stale-snapshot-node" })) },
    });
    await expectError(start(), 422, "REMOTE_NODE_UNASSIGNED");

    // A linked asset may now live in the Central IT Pool, outside the support department.
    const nodeId = "$RqJ@bnMKfLOWVTiqEgMM3VXnoE$mnBByLgi73B7ag@hCGD5FhiaiwlIchDSpCkQ";
    await Asset.updateOne({ _id: asset.id }, { $set: { department: f.otherDept._id, meshNodeId: `node//${nodeId}` } });
    const response = await start();
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    const session = response.body.data;
    assert.equal(session.assetId, asset.id);
    assert.equal(session.expiresInSeconds, null);
    const url = new URL(session.url);
    assert.equal(url.origin, "https://mesh.example.test");
    assert.equal(url.pathname, "/support/");
    assert.equal(url.searchParams.get("gotonode"), nodeId);
    assert.equal(url.searchParams.get("viewmode"), "11");
    assert.equal(url.searchParams.get("hide"), "15");
    assert.deepEqual([...url.searchParams.keys()], ["viewmode", "gotonode", "hide"]);
    assert.equal(session.url, `https://mesh.example.test/support/?viewmode=11&gotonode=${nodeId}&hide=15`);
    assert.equal(url.searchParams.has("login"), false);
    assert.equal((await start("tech", { assetId: asset.id })).body.data.url, session.url);

    // Compass edits to a live node immediately affect the already-created ticket.
    const updatedNode = "updated-live-node@$";
    await Asset.updateOne({ _id: asset.id }, { $set: { meshNodeId: encodeURIComponent(updatedNode) } });
    const updated = (await start()).body.data;
    assert.equal(updated.url, `https://mesh.example.test/support/?viewmode=11&gotonode=${updatedNode}&hide=15`);
    assert.equal(updated.url.includes("%25"), false);

    const secondAsset = await f.asset({ shared: true, category: "DESKTOP" });
    await Asset.updateOne({ _id: secondAsset.id }, { $set: { meshNodeId: "node/domain/selected-second-node@$" } });
    await Ticket.collection.updateOne({ _id: new mongoose.Types.ObjectId(ticket.id) }, {
      $push: { assetSnapshots: { assetId: secondAsset.id, assetTag: secondAsset.assetTag, meshNodeId: "stale-second-node" } },
    });
    const selected = (await start("tech", { assetId: secondAsset.id })).body.data;
    assert.equal(selected.assetId, secondAsset.id);
    assert.equal(selected.url, "https://mesh.example.test/support/?viewmode=11&gotonode=selected-second-node@$&hide=15");
    assert.equal((await start()).body.data.assetId, asset.id);

    for (const invalidNode of ["bad&hide=0", "https://mesh.example.test/?gotonode=wrong", "%invalid"]) {
      await Asset.updateOne({ _id: asset.id }, { $set: { meshNodeId: invalidNode } });
      await expectError(start(), 422, "REMOTE_NODE_INVALID");
    }
    await Asset.updateOne({ _id: asset.id }, { $set: { meshNodeId: nodeId } });

    await AccessGrant.create({ organization: f.org._id, user: f.users.admin._id, capability: "ticket_triage", grantedBy: f.users.admin._id });
    assert.equal((await start("admin")).status, 200);
    await f.command(ticket.id, "claim", "tech");
    await expectError(start("tech2"), 404, "TICKET_NOT_FOUND");
    for (const status of ["CLOSED", "CANCELLED"]) {
      await Ticket.updateOne({ _id: ticket.id }, { $set: { status } });
      await expectError(start(), 409, "TICKET_CLOSED");
    }
    await Ticket.updateOne({ _id: ticket.id }, { $set: { status: "IN_PROGRESS" } });
    delete process.env.MESHCENTRAL_URL;
    await expectError(start(), 503, "REMOTE_SUPPORT_UNAVAILABLE");
    process.env.MESHCENTRAL_URL = "javascript:alert(1)";
    await expectError(start(), 503, "REMOTE_SUPPORT_CONFIG_INVALID");
    process.env.MESHCENTRAL_URL = "https://mesh.example.test";
    assert.equal((await start()).body.data.url, `https://mesh.example.test/?viewmode=11&gotonode=${nodeId}&hide=15`);

    const foreign = await Asset.create({ organization: f.foreignOrg._id, department: f.foreignDept._id, creator: f.users.foreign._id, assetTag: "FOREIGN-REMOTE", category: "LAPTOP", meshNodeId: "foreign-node" });
    // Deliberately corrupt the immutable snapshot to exercise the organization boundary.
    await Ticket.collection.updateOne({ _id: new mongoose.Types.ObjectId(ticket.id) }, { $set: { assetSnapshots: [{ assetId: foreign._id }] } });
    await expectError(start(), 404, "ASSET_NOT_FOUND");
    await Ticket.collection.updateOne({ _id: new mongoose.Types.ObjectId(ticket.id) }, { $set: { assetSnapshots: [] } });
    await expectError(start(), 422, "NO_LINKED_ASSETS");
    await Ticket.collection.updateOne({ _id: new mongoose.Types.ObjectId(ticket.id) }, { $set: { organization: f.foreignOrg._id } });
    await expectError(start(), 404, "TICKET_NOT_FOUND");
  } finally {
    for (const name of names) {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    }
    await f.close();
  }
});

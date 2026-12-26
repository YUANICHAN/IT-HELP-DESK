import assert from "node:assert/strict";
import crypto from "node:crypto";
import test from "node:test";
import mongoose from "mongoose";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { Asset } from "../src/modules/assets/asset.model.js";
import { Ticket } from "../src/modules/tickets/ticket.model.js";
import { operationsFixture } from "./support/operations.js";

test("remote support enforces ticket and organization access and creates short-lived MeshCentral URLs", async () => {
  const names = ["MESHCENTRAL_URL", "MESHCENTRAL_LOGIN_TOKEN_KEY", "MESHCENTRAL_USER", "MESHCENTRAL_TOKEN_TTL_MINUTES"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  const key = crypto.randomBytes(80).toString("hex");
  Object.assign(process.env, {
    MESHCENTRAL_URL: "https://mesh.example.test/support/",
    MESHCENTRAL_LOGIN_TOKEN_KEY: key,
    MESHCENTRAL_USER: "user//support",
    MESHCENTRAL_TOKEN_TTL_MINUTES: "5",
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
    await expectError(start(), 422, "REMOTE_NODE_UNASSIGNED");

    // A linked asset may now live in the Central IT Pool, outside the support department.
    await Asset.updateOne({ _id: asset.id }, { $set: { department: f.otherDept._id, meshNodeId: "node//test-node@$" } });
    const response = await start();
    assert.equal(response.status, 200, JSON.stringify(response.body));
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    const session = response.body.data;
    assert.equal(session.assetId, asset.id);
    assert.equal(session.expiresInSeconds, 300);
    const url = new URL(session.url);
    assert.equal(url.origin, "https://mesh.example.test");
    assert.equal(url.pathname, "/support/");
    assert.equal(url.searchParams.get("gotonode"), "test-node@$");
    assert.equal(url.searchParams.get("viewmode"), "11");
    assert.equal(url.searchParams.get("hide"), "15");
    const encoded = Buffer.from(url.searchParams.get("login").replace(/@/g, "+").replace(/\$/g, "/"), "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(key, "hex").subarray(0, 32), encoded.subarray(0, 12));
    decipher.setAuthTag(encoded.subarray(12, 28));
    const payload = JSON.parse(Buffer.concat([decipher.update(encoded.subarray(28)), decipher.final()]).toString("utf8"));
    assert.equal(payload.u, "user//support");
    assert.equal(payload.a, 3);
    assert.equal(payload.expire, 5);
    assert.ok(Math.abs(payload.time - Date.now() / 1000) < 5);
    assert.notEqual((await start("tech", { assetId: asset.id })).body.data.url, session.url);

    await AccessGrant.create({ organization: f.org._id, user: f.users.admin._id, capability: "ticket_triage", grantedBy: f.users.admin._id });
    assert.equal((await start("admin")).status, 200);
    await f.command(ticket.id, "claim", "tech");
    await expectError(start("tech2"), 404, "TICKET_NOT_FOUND");
    for (const status of ["CLOSED", "CANCELLED"]) {
      await Ticket.updateOne({ _id: ticket.id }, { $set: { status } });
      await expectError(start(), 409, "TICKET_CLOSED");
    }
    await Ticket.updateOne({ _id: ticket.id }, { $set: { status: "IN_PROGRESS" } });
    for (const ttl of ["0", "invalid", "-5", "100"]) {
      process.env.MESHCENTRAL_TOKEN_TTL_MINUTES = ttl;
      assert.equal((await start()).body.data.expiresInSeconds, ({ "0": 300, invalid: 300, "-5": 60, "100": 3600 })[ttl]);
    }
    for (const invalidKey of ["z".repeat(64), "a".repeat(63), "a".repeat(65)]) {
      process.env.MESHCENTRAL_LOGIN_TOKEN_KEY = invalidKey;
      await expectError(start(), 503, "REMOTE_SUPPORT_CONFIG_INVALID");
    }
    delete process.env.MESHCENTRAL_LOGIN_TOKEN_KEY;
    await expectError(start(), 503, "REMOTE_SUPPORT_UNAVAILABLE");
    process.env.MESHCENTRAL_LOGIN_TOKEN_KEY = key;
    process.env.MESHCENTRAL_URL = "javascript:alert(1)";
    await expectError(start(), 503, "REMOTE_SUPPORT_CONFIG_INVALID");
    process.env.MESHCENTRAL_URL = "https://mesh.example.test";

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

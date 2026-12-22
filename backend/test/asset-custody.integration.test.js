import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { Asset } from "../src/modules/assets/asset.model.js";
import { operationsFixture } from "./support/operations.js";

function data(response, expected = 200) {
  assert.equal(response.status, expected, JSON.stringify(response.body));
  return response.body.data;
}

test("inventory and detail expose active custody to manager and scoped viewers without changing own or selectable views", async () => {
  const f = await operationsFixture("custody");
  try {
    f.users.employee.avatarUrl = "/uploads/avatars/employee-profile.webp";
    await f.users.employee.save();
    await AccessGrant.create({
      organization: f.org._id, user: f.users.admin._id, capability: "support",
      department: f.dept._id, grantedBy: f.users.admin._id,
    });
    const prefix = `CUSTODY-${randomUUID()}`;
    const first = await f.asset({ assetTag: `${prefix}-A`, purchaseCost: "100.00" });
    const second = await f.asset({ assetTag: `${prefix}-B` });
    const available = await f.asset({ assetTag: `${prefix}-C` });
    data(await f.assetCommand(first.id, "assign", { custodianId: f.users.peer.id }));
    data(await f.assetCommand(first.id, "return", { condition: "GOOD" }));
    const active = data(await f.assetCommand(first.id, "assign", { custodianId: f.users.employee.id })).asset.currentCustody;
    data(await f.assetCommand(second.id, "assign", { custodianId: f.users.peer.id }));
    const employeeDirectory = data(await f.request("/admin/access-grants/directory", { actor: "admin" }));
    assert.equal(
      employeeDirectory.employees.find((user) => user.id === f.users.employee.id).assignedAssetsCount,
      1,
    );
    assert.equal(
      employeeDirectory.employees.find((user) => user.id === f.users.peer.id).assignedAssetsCount,
      1,
    );
    const foreign = await Asset.create({
      organization: f.foreignOrg._id, department: f.foreignDept._id, creator: f.users.foreign._id,
      assetTag: `${prefix}-FOREIGN`, category: "LAPTOP",
    });

    for (const [actor, viewer] of [["triage", "MANAGER"], ["tech", "SCOPED"], ["supervisor", "SCOPED"], ["admin", "SCOPED"]]) {
      const inventory = data(await f.request(`/assets?search=${prefix}`, { actor }));
      assert.equal(inventory.assets.length, 3);
      const assigned = inventory.assets.find((asset) => asset.id === first.id);
      assert.equal(assigned.viewer, viewer);
      assert.equal(assigned.currentCustody.id, active.id);
      assert.equal(assigned.currentCustody.returnedAt, null);
      assert.equal(assigned.currentCustody.custodianId, f.users.employee.id);
      assert.equal(assigned.currentCustody.custodianName, "employee");
      assert.equal(assigned.currentCustody.custodianAvatarUrl, "/uploads/avatars/employee-profile.webp");
      assert.equal(assigned.currentCustody.custodianEmail, f.users.employee.email);
      const withoutPhoto = inventory.assets.find((asset) => asset.id === second.id);
      assert.equal(withoutPhoto.currentCustody.custodianName, "peer");
      assert.equal(withoutPhoto.currentCustody.custodianAvatarUrl, null);
      assert.equal(Object.hasOwn(inventory.assets.find((asset) => asset.id === available.id), "currentCustody"), false);
      const detail = data(await f.request(`/assets/${first.id}`, { actor })).asset;
      assert.deepEqual(detail.currentCustody, assigned.currentCustody);
      if (viewer === "SCOPED") {
        assert.equal(Object.hasOwn(assigned, "purchaseCost"), false);
        assert.equal(Object.hasOwn(detail, "purchaseCost"), false);
        assert.equal((await f.request(`/assets/${first.id}/custody`, { actor })).status, 404);
      }
      assert.equal((await f.request(`/assets/${foreign.id}`, { actor })).status, 404);
    }

    const secondPage = data(await f.request(`/assets?search=${prefix}&page=2&limit=1`, { actor: "tech" }));
    assert.equal(secondPage.assets.length, 1);
    assert.equal(secondPage.assets[0].id, second.id);
    assert.equal(secondPage.assets[0].currentCustody.custodianId, f.users.peer.id);

    const ownInventory = data(await f.request(`/assets?search=${prefix}`, { actor: "employee" }));
    assert.equal(ownInventory.assets.length, 1);
    assert.equal(ownInventory.assets[0].viewer, "OWN");
    assert.equal(Object.hasOwn(ownInventory.assets[0], "currentCustody"), false);
    const ownDetail = data(await f.request(`/assets/${first.id}`, { actor: "employee" })).asset;
    assert.ok(ownDetail.myAssignment);
    assert.equal(Object.hasOwn(ownDetail, "currentCustody"), false);
    const selectable = data(await f.request(`/assets/selectable?serviceItemId=${f.service.id}`, { actor: "employee" }));
    assert.ok(selectable.assets.some((asset) => asset.assetId === first.id));
    assert.ok(selectable.assets.every((asset) => !Object.hasOwn(asset, "currentCustody")));
  } finally {
    await f.close();
  }
});

test("assignment accepts active organization custodians and locations across departments", async () => {
  const f = await operationsFixture("pool");
  try {
    const otherDepartmentAsset = await f.asset();
    const otherDepartmentAssignment = data(await f.assetCommand(otherDepartmentAsset.id, "assign", {
      custodianId: f.users.other.id,
      locationId: f.otherLocation.id,
    }));
    assert.equal(otherDepartmentAssignment.asset.currentCustody.custodianId, f.users.other.id);
    assert.equal(otherDepartmentAssignment.asset.locationId, f.otherLocation.id);

    data(await f.assetCommand(otherDepartmentAsset.id, "return", { condition: "GOOD" }));

    const technicianAsset = await f.asset();
    const technicianAssignment = data(await f.assetCommand(technicianAsset.id, "assign", {
      custodianId: f.users.tech.id,
      locationId: f.otherLocation.id,
    }));
    assert.equal(technicianAssignment.asset.currentCustody.custodianId, f.users.tech.id);
    assert.equal(technicianAssignment.asset.locationId, f.otherLocation.id);
  } finally {
    await f.close();
  }
});

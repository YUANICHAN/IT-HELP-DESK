import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { Asset } from "../src/modules/assets/asset.model.js";
import { AssetAssignment } from "../src/modules/assets/assetAssignment.model.js";
import { AssetEvent } from "../src/modules/assets/assetEvent.model.js";
import { Approval } from "../src/modules/approvals/approval.model.js";
import { ServiceItem } from "../src/modules/catalog/serviceItem.model.js";
import { Department } from "../src/modules/organization/department.model.js";
import { Location } from "../src/modules/organization/location.model.js";
import { Organization } from "../src/modules/organization/organization.model.js";
import { loadTicketConfiguration } from "../src/modules/service-levels/configuration.service.js";
import { SlaCycle } from "../src/modules/service-levels/slaCycle.model.js";
import { cycleCreationFields } from "../src/modules/service-levels/slaLifecycle.service.js";
import {
  resolutionCompletionFields,
  responseCompletionFields,
} from "../src/modules/service-levels/slaClock.service.js";
import { Ticket } from "../src/modules/tickets/ticket.model.js";
import { TicketComment } from "../src/modules/tickets/ticketComment.model.js";
import { TicketCounter } from "../src/modules/tickets/ticketCounter.model.js";
import { TicketEvent } from "../src/modules/tickets/ticketEvent.model.js";
import { User } from "../src/modules/users/user.model.js";
import { seedUsers } from "./seed-users.js";

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

export async function seedOperations() {
  await seedUsers();

  const org = await Organization.findOne({ name: "Deskflow IT Services" });
  const [itDept, opsDept, hrDept] = await Promise.all([
    Department.findOne({ organization: org._id, code: "IT" }),
    Department.findOne({ organization: org._id, code: "OPS" }),
    Department.findOne({ organization: org._id, code: "HR" }),
  ]);

  const [itLoc, opsLoc, hrLoc] = await Promise.all([
    Location.findOne({ organization: org._id, code: "IT-HQ" }),
    Location.findOne({ organization: org._id, code: "OPS-1" }),
    Location.findOne({ organization: org._id, code: "HR-1" }),
  ]);

  const [admin, technician, opsTech, employee, hrEmployee] = await Promise.all([
    User.findOne({ organization: org._id, email: "admin@deskflow.local" }),
    User.findOne({ organization: org._id, email: "technician@deskflow.local" }),
    User.findOne({ organization: org._id, email: "ops.technician@deskflow.local" }),
    User.findOne({ organization: org._id, email: "employee@deskflow.local" }),
    User.findOne({ organization: org._id, email: "hr.employee@deskflow.local" }),
  ]);

  const [equipmentItem, generalItem, accessItem] = await Promise.all([
    ServiceItem.findOne({ organization: org._id, code: "EQUIPMENT" }),
    ServiceItem.findOne({ organization: org._id, code: "GENERAL" }),
    ServiceItem.findOne({ organization: org._id, code: "ACCESS" }),
  ]);

  // 1. Seed 10 Hardware Assets & Assignments
  const assetSpecs = [
    {
      assetTag: "AST-2026-0001",
      manufacturer: "Dell",
      model: "Latitude 5540 Workstation",
      category: "LAPTOP",
      serialNumber: "DL5540-9821A",
      department: hrDept,
      location: hrLoc,
      custodian: hrEmployee,
      shared: false,
      status: "ASSIGNED",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0002",
      manufacturer: "Lenovo",
      model: "ThinkPad T14 Gen 4",
      category: "LAPTOP",
      serialNumber: "LNV-T14-4410B",
      department: opsDept,
      location: opsLoc,
      custodian: employee,
      shared: false,
      status: "ASSIGNED",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0003",
      manufacturer: "HP",
      model: "LaserJet Pro M404dn",
      category: "PRINTER",
      serialNumber: "HPLJ-3019C",
      department: hrDept,
      location: hrLoc,
      custodian: null,
      shared: true,
      status: "AVAILABLE",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0004",
      manufacturer: "Apple",
      model: "MacBook Pro 14 M3 Pro",
      category: "LAPTOP",
      serialNumber: "APL-MBP14-7721D",
      department: itDept,
      location: itLoc,
      custodian: technician,
      shared: false,
      status: "ASSIGNED",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0005",
      manufacturer: "Dell",
      model: "UltraSharp U2723QE 27-inch 4K",
      category: "MONITOR",
      serialNumber: "DL-U2723-5501E",
      department: hrDept,
      location: hrLoc,
      custodian: hrEmployee,
      shared: false,
      status: "ASSIGNED",
      condition: "FAIR",
    },
    {
      assetTag: "AST-2026-0006",
      manufacturer: "Cisco",
      model: "Catalyst 9200L-24P Switch",
      category: "NETWORK",
      serialNumber: "CSC-9200L-8834F",
      department: itDept,
      location: itLoc,
      custodian: null,
      shared: true,
      status: "AVAILABLE",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0007",
      manufacturer: "APC",
      model: "Smart-UPS 1500VA LCD",
      category: "UPS",
      serialNumber: "APC-SMT1500-2190G",
      department: opsDept,
      location: opsLoc,
      custodian: null,
      shared: true,
      status: "AVAILABLE",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0008",
      manufacturer: "Lenovo",
      model: "ThinkCentre M90q Tiny",
      category: "DESKTOP",
      serialNumber: "LNV-M90Q-6142H",
      department: opsDept,
      location: opsLoc,
      custodian: opsTech,
      shared: false,
      status: "ASSIGNED",
      condition: "GOOD",
    },
    {
      assetTag: "AST-2026-0009",
      manufacturer: "Dell",
      model: "OptiPlex 7010 Micro",
      category: "DESKTOP",
      serialNumber: "DL-7010M-3398J",
      department: itDept,
      location: itLoc,
      custodian: null,
      shared: false,
      status: "UNDER_REPAIR",
      condition: "DAMAGED",
    },
    {
      assetTag: "AST-2026-0010",
      manufacturer: "Zebra",
      model: "ZD421 Thermal Barcode Printer",
      category: "PRINTER",
      serialNumber: "ZBR-ZD421-9045K",
      department: opsDept,
      location: opsLoc,
      custodian: null,
      shared: true,
      status: "AVAILABLE",
      condition: "GOOD",
    },
  ];

  const seededAssets = [];
  for (const spec of assetSpecs) {
    let asset = await Asset.findOne({ organization: org._id, assetTag: spec.assetTag });
    if (!asset) {
      asset = await Asset.create({
        organization: org._id,
        assetTag: spec.assetTag,
        manufacturer: spec.manufacturer,
        model: spec.model,
        category: spec.category,
        serialNumber: spec.serialNumber,
        department: spec.department._id,
        location: spec.location._id,
        shared: spec.shared,
        status: spec.status,
        condition: spec.condition,
        creator: admin._id,
      });

      await AssetEvent.create({
        organization: org._id,
        asset: asset._id,
        actor: admin._id,
        type: "CREATED",
        data: { assetTag: spec.assetTag, category: spec.category },
        occurredAt: hoursAgo(240),
      });

      if (spec.custodian) {
        await AssetAssignment.create({
          organization: org._id,
          asset: asset._id,
          custodian: spec.custodian._id,
          departmentSnapshot: {
            id: spec.department._id.toString(),
            code: spec.department.code,
            name: spec.department.name,
          },
          locationSnapshot: {
            id: spec.location._id.toString(),
            code: spec.location.code,
            name: spec.location.name,
          },
          assignedBy: admin._id,
          assignedAt: hoursAgo(200),
        });

        await AssetEvent.create({
          organization: org._id,
          asset: asset._id,
          actor: admin._id,
          type: "ASSIGNED",
          data: { custodianId: spec.custodian._id.toString() },
          occurredAt: hoursAgo(200),
        });
      }
    }
    seededAssets.push(asset);
  }

  // 2. Skip ticket seeding if tickets already exist
  const existingCount = await Ticket.countDocuments({ organization: org._id });
  if (existingCount > 0) {
    console.log(`Tickets already exist (${existingCount}). Skipping duplicate ticket seed.`);
    return;
  }

  const year = 2026;
  const configByItemId = new Map();
  for (const item of [equipmentItem, generalItem, accessItem]) {
    const cfg = await loadTicketConfiguration({
      organizationId: org._id,
      serviceItemId: item._id,
    });
    configByItemId.set(item._id.toString(), cfg.snapshots);
  }

  // 3. Seed 15 Diverse Operational Tickets
  const ticketSpecs = [
    {
      seq: 1,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: equipmentItem,
      type: "INCIDENT",
      category: "HARDWARE",
      title: "Secondary monitor flickering on HR docking station",
      description:
        "External Dell monitor connected via USB-C dock goes black for 2-3 seconds intermittently during spreadsheet work.",
      urgency: "MEDIUM",
      impact: "LOW",
      priority: "P3",
      status: "IN_PROGRESS",
      assignee: technician,
      submittedAt: hoursAgo(18),
      firstResponseAt: hoursAgo(14),
      comments: [
        {
          author: technician,
          body: "Inspecting USB-C dock firmware and testing with a replacement DisplayPort cable.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(14),
        },
        {
          author: technician,
          body: "Ordered spare Dell WD19S dock from stockroom in case cable replacement fails.",
          visibility: "INTERNAL",
          kind: "REPLY",
          at: hoursAgo(12),
        },
      ],
    },
    {
      seq: 2,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "SOFTWARE",
      title: "Operations inventory dashboard slow query timeout",
      description:
        "Loading daily dispatch metrics takes over 25 seconds and intermittently returns a gateway timeout.",
      urgency: "HIGH",
      impact: "HIGH",
      priority: "P1",
      status: "IN_PROGRESS",
      assignee: opsTech,
      submittedAt: hoursAgo(3),
      firstResponseAt: hoursAgo(2.5),
      comments: [
        {
          author: opsTech,
          body: "Identified missing compound index on dispatch_logs collection; applying hotfix migration.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(2.5),
        },
      ],
    },
    {
      seq: 3,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "SOFTWARE",
      title: "HRIS payroll attendance export returning 500 error",
      description:
        "Exporting bi-weekly attendance to CSV failed with a server error right before payroll cutoff.",
      urgency: "MEDIUM",
      impact: "MEDIUM",
      priority: "P3",
      status: "RESOLVED",
      assignee: technician,
      resolutionCode: "FIXED",
      resolutionSummary: "Cleared stuck background export worker and verified CSV generation.",
      submittedAt: hoursAgo(48),
      resolvedAt: hoursAgo(26),
      comments: [
        {
          author: technician,
          body: "Restarted export queue worker and confirmed CSV download works cleanly.",
          visibility: "PUBLIC",
          kind: "RESOLUTION",
          at: hoursAgo(26),
        },
      ],
    },
    {
      seq: 4,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "NETWORK",
      title: "VPN split-tunnel DNS resolution failure for remote staff",
      description:
        "Internal warehouse portal hostname failed to resolve while connected to corporate OpenVPN.",
      urgency: "LOW",
      impact: "LOW",
      priority: "P4",
      status: "CLOSED",
      assignee: opsTech,
      resolutionCode: "FIXED",
      resolutionSummary: "Pushed updated internal DNS search domain profile to client.",
      submittedAt: hoursAgo(96),
      resolvedAt: hoursAgo(75),
      closedAt: hoursAgo(70),
      comments: [
        {
          author: opsTech,
          body: "Updated VPN client DNS profile and verified internal portal reachability.",
          visibility: "PUBLIC",
          kind: "RESOLUTION",
          at: hoursAgo(75),
        },
        {
          author: employee,
          body: "Confirmed working from home now. Closing ticket.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(70),
        },
      ],
    },
    {
      seq: 5,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: accessItem,
      type: "REQUEST",
      category: "ACCESS",
      approvalRequired: true,
      approvalStatus: "PENDING",
      currentApprovalRound: 1,
      title: "Payroll module elevated access for new HR specialist",
      description:
        "Requesting read/export permissions for the HR Payroll Audit workspace effective Monday.",
      urgency: "MEDIUM",
      impact: "MEDIUM",
      priority: "P3",
      status: "WAITING_APPROVAL",
      assignee: null,
      submittedAt: hoursAgo(6),
      comments: [],
    },
    {
      seq: 6,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: equipmentItem,
      type: "INCIDENT",
      category: "HARDWARE",
      title: "Warehouse bay 3 barcode label printer paper jam sensor fault",
      description:
        "Zebra label printer displays persistent media out warning even after loading a fresh label roll.",
      urgency: "HIGH",
      impact: "MEDIUM",
      priority: "P2",
      status: "OPEN",
      assignee: opsTech,
      submittedAt: hoursAgo(5),
      firstResponseAt: hoursAgo(4),
      comments: [
        {
          author: opsTech,
          body: "Heading to Bay 3 with calibration kit and spare optical sensor.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(4),
        },
      ],
    },
    {
      seq: 7,
      requester: technician,
      department: itDept,
      location: itLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "NETWORK",
      title: "Core switch uplink packet loss alerts on floor 2",
      description:
        "SNMP monitor reported 4% packet drops on SFP+ trunk port between MDF and 2nd floor IDF.",
      urgency: "HIGH",
      impact: "HIGH",
      priority: "P2",
      status: "NEW",
      assignee: null,
      submittedAt: hoursAgo(1.5),
      comments: [],
    },
    {
      seq: 8,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "SOFTWARE",
      title: "Microsoft Outlook desktop client stuck on loading profile",
      description:
        "Outlook hangs on splash screen after recent Windows cumulative update on HR reception PC.",
      urgency: "MEDIUM",
      impact: "LOW",
      priority: "P3",
      status: "WAITING_REQUESTER",
      assignee: technician,
      submittedAt: hoursAgo(30),
      firstResponseAt: hoursAgo(28),
      comments: [
        {
          author: technician,
          body: "Rebuilt OST cache remotely. Please test launching Outlook and confirm if it opens normally.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(28),
        },
      ],
    },
    {
      seq: 9,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: equipmentItem,
      type: "INCIDENT",
      category: "HARDWARE",
      title: "OptiPlex 7010 Micro motherboard RMA replacement tracking",
      description:
        "System fails POST with amber power LED blink code; awaiting vendor warranty replacement board.",
      urgency: "LOW",
      impact: "LOW",
      priority: "P4",
      status: "WAITING_VENDOR",
      assignee: technician,
      submittedAt: hoursAgo(72),
      firstResponseAt: hoursAgo(68),
      comments: [
        {
          author: technician,
          body: "Logged Dell ProSupport dispatch #491820. Replacement part scheduled to arrive tomorrow.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(68),
        },
      ],
    },
    {
      seq: 10,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: accessItem,
      type: "REQUEST",
      category: "ACCESS",
      approvalRequired: true,
      approvalStatus: "APPROVED",
      currentApprovalRound: 1,
      title: "ERP inventory adjustment permission for shift lead",
      description:
        "Grant cycle-count write access in ERP Inventory module for night shift lead.",
      urgency: "MEDIUM",
      impact: "MEDIUM",
      priority: "P3",
      status: "RESOLVED",
      assignee: technician,
      resolutionCode: "FULFILLED",
      resolutionSummary: "Added user to ERP_INVENTORY_CYCLE_LEAD security group after administrator approval.",
      submittedAt: hoursAgo(60),
      resolvedAt: hoursAgo(40),
      comments: [
        {
          author: technician,
          body: "Permissions provisioned and verified with shift lead.",
          visibility: "PUBLIC",
          kind: "RESOLUTION",
          at: hoursAgo(40),
        },
      ],
    },
    {
      seq: 11,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: equipmentItem,
      type: "INCIDENT",
      category: "OTHER",
      title: "Conference room B wireless presentation dongle pairing issue",
      description:
        "ClickShare button blinks white continuously and fails to mirror laptop screen.",
      urgency: "LOW",
      impact: "LOW",
      priority: "P4",
      status: "CLOSED",
      assignee: technician,
      resolutionCode: "WORKAROUND",
      resolutionSummary: "Re-paired dongle with base unit and provided HDMI backup adapter.",
      submittedAt: hoursAgo(140),
      resolvedAt: hoursAgo(130),
      closedAt: hoursAgo(120),
      comments: [
        {
          author: technician,
          body: "Re-paired USB-C transmitter with base unit in Conference Room B.",
          visibility: "PUBLIC",
          kind: "RESOLUTION",
          at: hoursAgo(130),
        },
      ],
    },
    {
      seq: 12,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "SOFTWARE",
      title: "Requested custom macro plugin for legacy Excel workbook",
      description:
        "User requested installation of unverified third-party macro add-in on workstation.",
      urgency: "LOW",
      impact: "LOW",
      priority: "P4",
      status: "REJECTED",
      assignee: opsTech,
      submittedAt: hoursAgo(85),
      comments: [
        {
          author: opsTech,
          body: "Rejected per IT security policy: unsigned third-party COM add-ins are not permitted.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(80),
        },
      ],
    },
    {
      seq: 13,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "ACCESS",
      title: "Duplicate password reset ticket for onboarding intern",
      description:
        "Submitted duplicate password reset request; resolved under primary onboarding ticket.",
      urgency: "LOW",
      impact: "LOW",
      priority: "P4",
      status: "CANCELLED",
      assignee: null,
      submittedAt: hoursAgo(50),
      comments: [],
    },
    {
      seq: 14,
      requester: employee,
      department: opsDept,
      location: opsLoc,
      serviceItem: equipmentItem,
      type: "INCIDENT",
      category: "HARDWARE",
      title: "ThinkPad T14 battery draining rapidly when unplugged",
      description:
        "Battery drops from 100% to 15% within 45 minutes of light browser usage.",
      urgency: "MEDIUM",
      impact: "LOW",
      priority: "P3",
      status: "NEW",
      assignee: null,
      submittedAt: hoursAgo(2),
      comments: [],
    },
    {
      seq: 15,
      requester: hrEmployee,
      department: hrDept,
      location: hrLoc,
      serviceItem: generalItem,
      type: "INCIDENT",
      category: "NETWORK",
      title: "HR shared network drive mapping disconnects after sleep",
      description:
        "Mapped S: drive fails to reconnect automatically when waking laptop from sleep mode.",
      urgency: "MEDIUM",
      impact: "MEDIUM",
      priority: "P3",
      status: "OPEN",
      assignee: technician,
      submittedAt: hoursAgo(10),
      firstResponseAt: hoursAgo(9),
      comments: [
        {
          author: technician,
          body: "Checking Group Policy drive map persistence flag and NIC power-saving settings.",
          visibility: "PUBLIC",
          kind: "REPLY",
          at: hoursAgo(9),
        },
      ],
    },
  ];

  for (const spec of ticketSpecs) {
    const reference = `TKT-${year}-${String(spec.seq).padStart(6, "0")}`;
    const snapshots = configByItemId.get(spec.serviceItem._id.toString());
    const isTerminal = ["RESOLVED", "CLOSED", "REJECTED", "CANCELLED"].includes(spec.status);
    const endAt = spec.resolvedAt || spec.closedAt || (isTerminal ? hoursAgo(45) : null);
    const endReason =
      spec.status === "REJECTED"
        ? "REJECTED"
        : spec.status === "CANCELLED"
          ? "CANCELLED"
          : "RESOLVED";

    const ticket = await Ticket.create({
      organization: org._id,
      reference,
      referenceYear: year,
      referenceSequence: spec.seq,
      requester: spec.requester._id,
      requesterDepartment: spec.department._id,
      serviceItem: spec.serviceItem._id,
      location: spec.location._id,
      type: spec.type,
      category: spec.category,
      approvalRequired: Boolean(spec.approvalRequired),
      approvalStatus: spec.approvalStatus || "NOT_REQUIRED",
      currentApprovalRound: spec.currentApprovalRound || 0,
      title: spec.title,
      description: spec.description,
      urgency: spec.urgency,
      impact: spec.impact || "MEDIUM",
      priority: spec.priority,
      status: spec.status,
      assignee: spec.assignee?._id || null,
      firstResponseAt: spec.firstResponseAt || spec.resolvedAt,
      ...(spec.resolvedAt
        ? {
            resolution: {
              summary: spec.resolutionSummary,
              code: spec.resolutionCode,
              resolvedBy: spec.assignee._id,
              resolvedAt: spec.resolvedAt,
            },
          }
        : {}),
      submittedAt: spec.submittedAt,
      closedAt: spec.closedAt,
      ...(spec.closedAt ? { closedBy: spec.requester._id } : {}),
      ...(spec.status === "CANCELLED" ? { cancelledAt: endAt } : {}),
      configurationSnapshots: snapshots,
      version: 1,
    });

    const cycle = {
      organization: org._id,
      ticket: ticket._id,
      cycleNumber: 1,
      originalSubmittedAt: spec.submittedAt,
      startedAt: spec.submittedAt,
      configurationSnapshots: snapshots,
      ...cycleCreationFields(snapshots, spec.priority, spec.submittedAt),
    };

    const respondedAt = spec.firstResponseAt || endAt;
    const responseFields = respondedAt
      ? {
          ...responseCompletionFields(cycle, respondedAt),
          responseEvaluationComplete: true,
        }
      : {};

    const completedCycleFields = endAt
      ? {
          ...resolutionCompletionFields(cycle, [], endAt, endReason),
          isOpen: false,
          resolutionEvaluationComplete: true,
        }
      : {};

    await SlaCycle.create({
      ...cycle,
      ...responseFields,
      ...completedCycleFields,
    });

    await TicketEvent.create({
      organization: org._id,
      ticket: ticket._id,
      type: "CREATED",
      actor: spec.requester._id,
      data: { reference, status: ticket.status },
      occurredAt: spec.submittedAt,
    });

    for (const c of spec.comments) {
      await TicketComment.create({
        organization: org._id,
        ticket: ticket._id,
        author: c.author._id,
        body: c.body,
        visibility: c.visibility,
        kind: c.kind || "REPLY",
        createdAt: c.at,
      });
    }

    if (spec.approvalRequired) {
      const isApproved = spec.approvalStatus === "APPROVED";
      await Approval.create({
        organization: org._id,
        ticket: ticket._id,
        round: 1,
        approver: admin._id,
        status: isApproved ? "APPROVED" : "PENDING",
        requestedAt: spec.submittedAt,
        ...(isApproved
          ? {
              decidedAt: hoursAgo(50),
              decidedBy: admin._id,
              decisionNote: "Approved for night shift cycle-count operations.",
            }
          : {}),
      });
    }
  }

  await TicketCounter.findOneAndUpdate(
    { organization: org._id, year },
    { $set: { sequence: ticketSpecs.length } },
    { upsert: true },
  );

  console.log(
    `Seeded ${seededAssets.length} assets and ${ticketSpecs.length} tickets with SLA cycles, comments, events, and approvals.`,
  );
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  await connectDatabase();
  try {
    await seedOperations();
  } finally {
    await disconnectDatabase();
  }
}

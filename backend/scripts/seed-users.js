import path from "node:path";
import { fileURLToPath } from "node:url";
import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { AccessGrant } from "../src/modules/access/accessGrant.model.js";
import { ServiceItem } from "../src/modules/catalog/serviceItem.model.js";
import { Department } from "../src/modules/organization/department.model.js";
import { Location } from "../src/modules/organization/location.model.js";
import { Organization } from "../src/modules/organization/organization.model.js";
import { BusinessCalendar } from "../src/modules/service-levels/businessCalendar.model.js";
import { SlaPolicy } from "../src/modules/service-levels/slaPolicy.model.js";
import {
  hashPassword,
  validateNewPassword,
} from "../src/modules/users/password.service.js";
import { User } from "../src/modules/users/user.model.js";

const DEFAULT_DEV_PASSWORD = "DeskflowDev123!";

const SEED_ORGANIZATION = Object.freeze({
  name: "Deskflow IT Services",
  organizationType: "COMPANY",
  timezone: "Asia/Manila",
  supportEmail: "support@deskflow.local",
  isActive: true,
});

const SEED_DEPARTMENTS = Object.freeze([
  { code: "IT", name: "Information Technology" },
  { code: "OPS", name: "Operations" },
  { code: "HR", name: "Human Resources" },
]);

const SEED_LOCATIONS = Object.freeze([
  {
    code: "IT-HQ",
    departmentCode: "IT",
    name: "IT Support Hub",
    building: "Main Building",
    room: "101",
  },
  {
    code: "OPS-1",
    departmentCode: "OPS",
    name: "Operations Floor",
    building: "Main Building",
    room: "201",
  },
  {
    code: "HR-1",
    departmentCode: "HR",
    name: "Human Resources Office",
    building: "Main Building",
    room: "301",
  },
]);

const SEED_USERS = Object.freeze([
  {
    email: "admin@deskflow.local",
    displayName: "System Administrator",
    role: "ADMINISTRATOR",
    departmentCode: "IT",
    employeeNumber: "EMP-0001",
    phone: "+63-900-000-0001",
    capabilities: [],
  },
  {
    email: "supervisor@deskflow.local",
    displayName: "IT Supervisor",
    role: "SUPERVISOR",
    departmentCode: "IT",
    employeeNumber: "EMP-0002",
    phone: "+63-900-000-0002",
    capabilities: [
      { capability: "department_supervise", departmentCode: "IT" },
      { capability: "ticket_triage", departmentCode: null },
      { capability: "asset_manage", departmentCode: null },
    ],
  },
  {
    email: "ops.supervisor@deskflow.local",
    displayName: "Operations Supervisor",
    role: "SUPERVISOR",
    departmentCode: "OPS",
    employeeNumber: "EMP-0003",
    phone: "+63-900-000-0003",
    capabilities: [{ capability: "department_supervise", departmentCode: "OPS" }],
  },
  {
    email: "technician@deskflow.local",
    displayName: "IT Support Technician",
    role: "TECHNICIAN",
    departmentCode: "IT",
    employeeNumber: "EMP-0004",
    phone: "+63-900-000-0004",
    capabilities: [
      { capability: "support", departmentCode: "IT" },
      { capability: "support", departmentCode: "OPS" },
      { capability: "support", departmentCode: "HR" },
      { capability: "asset_manage", departmentCode: "IT" },
    ],
  },
  {
    email: "ops.technician@deskflow.local",
    displayName: "Operations Technician",
    role: "TECHNICIAN",
    departmentCode: "OPS",
    employeeNumber: "EMP-0005",
    phone: "+63-900-000-0005",
    capabilities: [{ capability: "support", departmentCode: "OPS" }],
  },
  {
    email: "employee@deskflow.local",
    displayName: "Standard Employee",
    role: "EMPLOYEE",
    departmentCode: "OPS",
    employeeNumber: "EMP-0006",
    phone: "+63-900-000-0006",
    capabilities: [],
  },
  {
    email: "hr.employee@deskflow.local",
    displayName: "HR Employee",
    role: "EMPLOYEE",
    departmentCode: "HR",
    employeeNumber: "EMP-0007",
    phone: "+63-900-000-0007",
    capabilities: [],
  },
]);

const SEED_SERVICE_ITEMS = Object.freeze([
  {
    code: "EQUIPMENT",
    name: "Equipment Incident",
    description: "Hardware, workstation, or peripheral issue.",
    ticketType: "INCIDENT",
    requiresApproval: false,
    assetPolicy: "OWN_OR_SHARED_DEPARTMENT",
    configuration: {
      categories: ["HARDWARE", "SOFTWARE", "NETWORK", "ACCESS", "OTHER"],
    },
  },
  {
    code: "GENERAL",
    name: "General IT Support",
    description: "General technical support inquiry or incident.",
    ticketType: "INCIDENT",
    requiresApproval: false,
    assetPolicy: "NONE",
    configuration: {
      categories: ["HARDWARE", "SOFTWARE", "NETWORK", "ACCESS", "OTHER"],
    },
  },
  {
    code: "ACCESS",
    name: "System Access Request",
    description: "Request for account permissions or application access.",
    ticketType: "REQUEST",
    requiresApproval: true,
    assetPolicy: "NONE",
    configuration: {
      categories: ["ACCESS", "SOFTWARE", "OTHER"],
    },
  },
]);

function resolveSeedPassword(explicitPassword) {
  const configured =
    explicitPassword?.trim() || process.env.SEED_USER_PASSWORD?.trim();

  if (configured) {
    validateNewPassword(configured);
    return { password: configured, source: "SEED_USER_PASSWORD" };
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "SEED_USER_PASSWORD (at least 12 characters) is required when NODE_ENV=production.",
    );
  }

  validateNewPassword(DEFAULT_DEV_PASSWORD);
  return { password: DEFAULT_DEV_PASSWORD, source: "development default" };
}

async function ensureIndexes() {
  for (const Model of [
    Organization,
    Department,
    Location,
    User,
    AccessGrant,
    BusinessCalendar,
    SlaPolicy,
    ServiceItem,
  ]) {
    await Model.createIndexes();
  }
}

async function findOrCreateOrganization() {
  let organization = await Organization.findOne({
    name: SEED_ORGANIZATION.name,
  });

  if (organization) {
    return { organization, created: false };
  }

  organization = await Organization.create(SEED_ORGANIZATION);
  return { organization, created: true };
}

async function findOrCreateDepartment(organizationId, spec) {
  let department = await Department.findOne({
    organization: organizationId,
    code: spec.code,
  });

  if (department) {
    return { department, created: false };
  }

  department = await Department.create({
    organization: organizationId,
    code: spec.code,
    name: spec.name,
    isActive: true,
  });
  return { department, created: true };
}

async function findOrCreateLocation(organizationId, departmentId, spec) {
  let location = await Location.findOne({
    organization: organizationId,
    code: spec.code,
  });

  if (location) {
    return { location, created: false };
  }

  location = await Location.create({
    organization: organizationId,
    department: departmentId,
    code: spec.code,
    name: spec.name,
    building: spec.building,
    room: spec.room,
    isActive: true,
  });
  return { location, created: true };
}

async function findOrCreateUser({
  organizationId,
  departmentId,
  spec,
  passwordHash,
  resetPasswords,
}) {
  let user = await User.findOne({
    organization: organizationId,
    email: spec.email,
  }).select("+passwordHash");

  if (!user) {
    user = await User.create({
      organization: organizationId,
      department: departmentId,
      displayName: spec.displayName,
      email: spec.email,
      employeeNumber: spec.employeeNumber,
      phone: spec.phone,
      role: spec.role,
      accountStatus: "ACTIVE",
      mustChangePassword: false,
      passwordHash,
    });
    return { user, status: "created" };
  }

  let updated = false;

  if (resetPasswords) {
    user.passwordHash = passwordHash;
    user.accountStatus = "ACTIVE";
    user.mustChangePassword = false;
    user.sessionVersion = (user.sessionVersion ?? 0) + 1;
    await user.save();
    updated = true;
  }

  return { user, status: updated ? "password-reset" : "reused" };
}

async function ensureAccessGrant({
  organizationId,
  userId,
  capability,
  departmentId,
  grantedById,
}) {
  const existing = await AccessGrant.findOne({
    organization: organizationId,
    user: userId,
    capability,
    department: departmentId,
    revokedAt: { $exists: false },
  });

  if (existing) {
    return { grant: existing, created: false };
  }

  const grant = await AccessGrant.create({
    organization: organizationId,
    user: userId,
    capability,
    department: departmentId,
    grantedBy: grantedById,
  });
  return { grant, created: true };
}

async function ensureCatalogAndSla(organizationId) {
  let calendar = await BusinessCalendar.findOne({
    organization: organizationId,
    name: "Standard Weekdays",
  });

  if (!calendar) {
    calendar = await BusinessCalendar.create({
      organization: organizationId,
      name: "Standard Weekdays",
      timezone: "Asia/Manila",
      weeklyWindows: [
        "MONDAY",
        "TUESDAY",
        "WEDNESDAY",
        "THURSDAY",
        "FRIDAY",
      ].map((day) => ({ day, start: "08:00", end: "17:00" })),
      holidays: [],
    });
  }

  let slaPolicy = await SlaPolicy.findOne({
    organization: organizationId,
    name: "Standard Support SLA",
  });

  if (!slaPolicy) {
    slaPolicy = await SlaPolicy.create({
      organization: organizationId,
      name: "Standard Support SLA",
      businessCalendar: calendar._id,
    });
  }

  const serviceItems = [];
  for (const spec of SEED_SERVICE_ITEMS) {
    let item = await ServiceItem.findOne({
      organization: organizationId,
      code: spec.code,
    });
    let created = false;

    if (!item) {
      item = await ServiceItem.create({
        organization: organizationId,
        code: spec.code,
        name: spec.name,
        description: spec.description,
        ticketType: spec.ticketType,
        requiresApproval: spec.requiresApproval,
        slaPolicy: slaPolicy._id,
        assetPolicy: spec.assetPolicy,
        configuration: spec.configuration,
      });
      created = true;
    }

    serviceItems.push({ code: item.code, created });
  }

  return { calendarId: calendar._id.toString(), slaPolicyId: slaPolicy._id.toString(), serviceItems };
}

/**
 * Seeds baseline organization structure, active user credentials across all roles,
 * capability grants, and default SLA/catalog entries idempotently.
 */
export async function seedUsers({ password, resetPasswords = false } = {}) {
  const resolved = resolveSeedPassword(password);
  const passwordHash = await hashPassword(resolved.password);

  await ensureIndexes();

  const { organization, created: organizationCreated } =
    await findOrCreateOrganization();

  const departmentsByCode = new Map();
  const departmentSummaries = [];
  for (const spec of SEED_DEPARTMENTS) {
    const { department, created } = await findOrCreateDepartment(
      organization._id,
      spec,
    );
    departmentsByCode.set(spec.code, department);
    departmentSummaries.push({ code: department.code, created });
  }

  const locationSummaries = [];
  for (const spec of SEED_LOCATIONS) {
    const department = departmentsByCode.get(spec.departmentCode);
    const { location, created } = await findOrCreateLocation(
      organization._id,
      department._id,
      spec,
    );
    locationSummaries.push({ code: location.code, created });
  }

  const usersByEmail = new Map();
  const userSummaries = [];
  for (const spec of SEED_USERS) {
    const department = departmentsByCode.get(spec.departmentCode);
    const { user, status } = await findOrCreateUser({
      organizationId: organization._id,
      departmentId: department._id,
      spec,
      passwordHash,
      resetPasswords,
    });
    usersByEmail.set(spec.email, user);
    userSummaries.push({
      id: user._id.toString(),
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      department: spec.departmentCode,
      employeeNumber: user.employeeNumber,
      capabilities: spec.capabilities.map((item) =>
        item.departmentCode
          ? `${item.capability}:${item.departmentCode}`
          : `${item.capability}:ORG`,
      ),
      status,
    });
  }

  const adminUser = usersByEmail.get("admin@deskflow.local");
  let grantsCreated = 0;

  for (const spec of SEED_USERS) {
    const recipient = usersByEmail.get(spec.email);
    for (const grantSpec of spec.capabilities) {
      const departmentId = grantSpec.departmentCode
        ? departmentsByCode.get(grantSpec.departmentCode)._id
        : null;
      const { created } = await ensureAccessGrant({
        organizationId: organization._id,
        userId: recipient._id,
        capability: grantSpec.capability,
        departmentId,
        grantedById: adminUser._id,
      });
      if (created) grantsCreated += 1;
    }
  }

  const itSupervisor = usersByEmail.get("supervisor@deskflow.local");
  const opsSupervisor = usersByEmail.get("ops.supervisor@deskflow.local");

  const itDepartment = departmentsByCode.get("IT");
  if (!itDepartment.designatedApprover && itSupervisor) {
    itDepartment.designatedApprover = itSupervisor._id;
    await itDepartment.save();
  }

  const opsDepartment = departmentsByCode.get("OPS");
  if (!opsDepartment.designatedApprover && opsSupervisor) {
    opsDepartment.designatedApprover = opsSupervisor._id;
    await opsDepartment.save();
  }

  if (!organization.backupApprover && itSupervisor) {
    organization.backupApprover = itSupervisor._id;
    await organization.save();
  }

  const catalog = await ensureCatalogAndSla(organization._id);

  return {
    organization: {
      id: organization._id.toString(),
      name: organization.name,
      created: organizationCreated,
    },
    departments: departmentSummaries,
    locations: locationSummaries,
    users: userSummaries,
    grantsCreated,
    catalog,
    password: resolved.password,
    passwordSource: resolved.source,
  };
}

export async function runSeedCli() {
  const resetPasswords = process.argv.includes("--reset-passwords");
  let connected = false;

  try {
    await connectDatabase();
    connected = true;
    const summary = await seedUsers({ resetPasswords });

    console.log("User & role seed completed.");
    console.log(
      `Organization: ${summary.organization.name} (${summary.organization.created ? "created" : "reused"})`,
    );
    console.log(`Password source: ${summary.passwordSource}`);
    console.log(`Password for newly created users: ${summary.password}`);
    console.table(
      summary.users.map((user) => ({
        email: user.email,
        role: user.role,
        department: user.department,
        capabilities: user.capabilities.join(", ") || "none",
        status: user.status,
      })),
    );
    console.log(`New access grants created: ${summary.grantsCreated}`);
  } catch (error) {
    process.exitCode = 1;
    console.error(`User & role seed failed: ${error.message}`);
  } finally {
    if (connected) {
      await disconnectDatabase();
    }
  }
}

const isMainModule =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  await runSeedCli();
}

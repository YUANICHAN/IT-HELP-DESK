import { connectDatabase, disconnectDatabase } from "../src/config/database.js";
import { User } from "../src/modules/users/user.model.js";

try {
  await connectDatabase();

  const result = await User.updateMany(
    { role: "SUPERVISOR" },
    {
      $set: { role: "TECHNICIAN" },
      $inc: { sessionVersion: 1 },
    },
  );

  console.log(
    `Migrated ${result.modifiedCount} supervisor account(s) to TECHNICIAN; their existing access grants were preserved and sessions invalidated.`,
  );
} finally {
  await disconnectDatabase();
}

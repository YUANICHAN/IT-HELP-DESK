import app from "./app.js";
import { env } from "./config/env.js";
import {
  connectDatabase,
  disconnectDatabase,
} from "./config/database.js";
import { processPendingOutboxEvents } from "./modules/outbox/outbox.service.js";

let server;
let outboxTimer;
let outboxDrain;
let shuttingDown = false;

function drainOutbox(errorMessage) {
  if (!outboxDrain) {
    outboxDrain = processPendingOutboxEvents()
      .catch((error) => {
        console.error(errorMessage, error.message);
      })
      .finally(() => {
        outboxDrain = undefined;
      });
  }
  return outboxDrain;
}

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;

  console.log(`\n${signal}: shutting down.`);
  if (outboxTimer) clearInterval(outboxTimer);

  const timeout = setTimeout(() => {
    console.error("Shutdown timed out.");
    process.exit(1);
  }, 10000);

  timeout.unref();

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    await drainOutbox("Shutdown outbox drain failed:");
    await disconnectDatabase();
    clearTimeout(timeout);
    process.exit(0);
  } catch (error) {
    console.error("Shutdown failed:", error.message);
    process.exit(1);
  }
}

async function startServer() {
  try {
    await connectDatabase();

    await drainOutbox("Initial outbox drain failed:");
    outboxTimer = setInterval(() => {
      void drainOutbox("Outbox poll failed:");
    }, 5000);
    outboxTimer.unref();

    server = app.listen(env.port, env.host, () => {
      console.log(`API running at http://${env.host}:${env.port}`);
      console.log(
        `Health: http://${env.host}:${env.port}/api/v1/health`,
      );
    });

    server.on("error", async (error) => {
      console.error("HTTP server failed:", error.message);
      if (outboxTimer) clearInterval(outboxTimer);

      try {
        if (outboxDrain) await outboxDrain;
        await disconnectDatabase();
      } finally {
        process.exit(1);
      }
    });

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
}

startServer();

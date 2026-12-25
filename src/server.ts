/* Local development and traditional Node startup only. Vercel serves src/app.ts. */
import { Server } from "node:http";
import mongoose from "mongoose";
import app from "./app";
import { envVers } from "./app/config/env";
import { connectMongo } from "./app/config/database";
import { connectRedis, redisClient } from "./app/config/redis.config";
import { seedSupperAdmin } from "./app/utils/seedSupperAdmin";

let server: Server | undefined;

const startServer = async () => {
  await Promise.all([connectMongo(), connectRedis()]);
  if (envVers.NODE_ENV === "development") await seedSupperAdmin();
  server = app.listen(Number(envVers.PORT), () => {
    console.log(`App listening on port ${envVers.PORT}`);
  });
};

const shutdown = async () => {
  if (server) await new Promise<void>((resolve, reject) => {
    server?.close((error) => error ? reject(error) : resolve());
  });
  if (redisClient.isOpen) await redisClient.close();
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
};

process.once("SIGINT", () => void shutdown().finally(() => process.exit(0)));
process.once("SIGTERM", () => void shutdown().finally(() => process.exit(0)));

void startServer().catch((error: unknown) => {
  console.error("Backend startup failed");
  console.error(error instanceof Error ? error.message : "Unknown startup error");
  process.exitCode = 1;
});

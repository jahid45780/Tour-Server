import { attachDatabasePool } from "@vercel/functions";
import mongoose from "mongoose";
import { envVers } from "./env";

type MongoGlobal = typeof globalThis & {
  __tourBookingMongoConnection?: Promise<void>;
};

const mongoGlobal = globalThis as MongoGlobal;
const attachedClients = new WeakSet<object>();

const attachPoolLifecycle = () => {
  if (process.env.VERCEL !== "1") return;
  const client = mongoose.connection.getClient();
  if (attachedClients.has(client)) return;
  attachDatabasePool(client);
  attachedClients.add(client);
};

mongoose.connection.on("disconnected", () => {
  mongoGlobal.__tourBookingMongoConnection = undefined;
});

export const connectMongo = async (): Promise<void> => {
  if (mongoose.connection.readyState === 1) {
    attachPoolLifecycle();
    return;
  }
  if (mongoose.connection.readyState === 2) {
    await mongoose.connection.asPromise();
    return;
  }

  if (!mongoGlobal.__tourBookingMongoConnection) {
    const connection = mongoose.connect(envVers.DB_URL, {
      maxPoolSize: 5,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 10_000,
      connectTimeoutMS: 10_000,
    }).then(() => {
      attachPoolLifecycle();
    });

    const pendingConnection = connection.catch((error: unknown) => {
      if (mongoGlobal.__tourBookingMongoConnection === pendingConnection) {
        mongoGlobal.__tourBookingMongoConnection = undefined;
      }
      throw error;
    });
    mongoGlobal.__tourBookingMongoConnection = pendingConnection;
  }

  await mongoGlobal.__tourBookingMongoConnection;
};

import { createClient } from "redis";
import { envVers } from "./env";

const createRedisClient = () => {
  const client = createClient({
    username: envVers.REDIS.REDIS_USERNAME,
    password: envVers.REDIS.REDIS_PASSWORD,
    socket: {
      host: envVers.REDIS.REDIS_HOST,
      port: Number(envVers.REDIS.REDIS_PORT),
      ...(envVers.REDIS.REDIS_TLS === "true" ? { tls: true as const } : {}),
      connectTimeout: 5_000,
      reconnectStrategy: (retries) => {
        if (retries >= 5) return new Error("Redis reconnect attempts exhausted");
        return Math.min(200 * 2 ** retries, 1_000);
      },
    },
  });

  client.on("error", () => {
    console.error("Redis client connection error");
  });
  return client;
};

export let redisClient = createRedisClient();
let connectionPromise: Promise<void> | undefined;

const waitUntilReady = (client: typeof redisClient) => new Promise<void>((resolve, reject) => {
  const timeout = setTimeout(() => finish(new Error("Redis readiness timed out")), 10_000);
  const onReady = () => finish();
  const onEnd = () => finish(new Error("Redis connection ended before becoming ready"));

  function finish(error?: Error) {
    clearTimeout(timeout);
    client.off("ready", onReady);
    client.off("end", onEnd);
    if (error) reject(error);
    else resolve();
  }

  client.once("ready", onReady);
  client.once("end", onEnd);
});

export const connectRedis = async (): Promise<void> => {
  if (redisClient.isReady) return;
  if (connectionPromise) return connectionPromise;

  const client = redisClient;
  connectionPromise = (async () => {
    try {
      if (client.isOpen) {
        await waitUntilReady(client);
      } else {
        await client.connect();
      }
    } catch (error) {
      if (client === redisClient && !client.isOpen) {
        client.destroy();
        redisClient = createRedisClient();
      }
      throw error;
    }
  })().finally(() => {
    connectionPromise = undefined;
  });

  return connectionPromise;
};

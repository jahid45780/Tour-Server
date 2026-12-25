import session from "express-session";
import { connectRedis, redisClient } from "./redis.config";

const sessionPrefix = "tourbooking:passport-session:";

const sessionTtlSeconds = (data: session.SessionData) => {
  const expiresAt = data.cookie.expires
    ? new Date(data.cookie.expires).getTime()
    : Date.now() + (data.cookie.maxAge ?? 24 * 60 * 60 * 1000);
  return Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
};

export class RedisSessionStore extends session.Store {
  get(sid: string, callback: (error: Error | null, data?: session.SessionData | null) => void): void {
    void (async () => {
      try {
        await connectRedis();
        const value = await redisClient.get(`${sessionPrefix}${sid}`);
        callback(null, value ? JSON.parse(value) as session.SessionData : null);
      } catch (error) {
        callback(error as Error);
      }
    })();
  }

  set(sid: string, data: session.SessionData, callback?: (error?: Error) => void): void {
    void (async () => {
      try {
        await connectRedis();
        await redisClient.set(`${sessionPrefix}${sid}`, JSON.stringify(data), {
          EX: sessionTtlSeconds(data),
        });
        callback?.();
      } catch (error) {
        callback?.(error as Error);
      }
    })();
  }

  destroy(sid: string, callback?: (error?: Error) => void): void {
    void (async () => {
      try {
        await connectRedis();
        await redisClient.del(`${sessionPrefix}${sid}`);
        callback?.();
      } catch (error) {
        callback?.(error as Error);
      }
    })();
  }

  touch(sid: string, data: session.SessionData, callback?: () => void): void {
    this.set(sid, data, (error) => {
      if (error) return;
      callback?.();
    });
  }
}

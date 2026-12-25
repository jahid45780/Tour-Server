import { JwtPayload, TokenExpiredError } from "jsonwebtoken";
import { envVers } from "../config/env";
import AppError from "../errorHerplrs/appError";
import { isActive, IUser } from "../modulars/users/user.interface";
import { User } from "../modulars/users/user.model";
import { generateToken, verifyToken } from "./jwt";
import { redisClient } from "../config/redis.config";
import { randomUUID } from "node:crypto";

const refreshKey = (tokenId: string) => `auth:refresh:{sessions}:${tokenId}`;

const tokenTtlSeconds = (token: string) => {
  const decoded = verifyToken(token, envVers.JWT_ACCESS_REFRESH_SECRET) as JwtPayload;
  const ttl = Number(decoded.exp) - Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ttl) || ttl <= 0) {
    throw new AppError(401, "Refresh token expired");
  }
  return ttl;
};

const issueUserTokens = (user: Partial<IUser>) => {
  if (!user._id || !user.email || !user.role) {
    throw new AppError(401, "Unable to issue authentication tokens");
  }
  const jwtPayload = { userId: user._id, email: user.email, role: user.role };
  return {
    accessToken: generateToken(jwtPayload, envVers.JWT_ACCESS_SECRET, envVers.JWT_ACCESS_EXPIRES),
    refreshToken: generateToken({ ...jwtPayload, jti: randomUUID() }, envVers.JWT_ACCESS_REFRESH_SECRET, envVers.JWT_ACCESS_REFRESH_EXPIRES),
  };
};

export const createUserToken = async (user: Partial<IUser>) => {
  const tokens = issueUserTokens(user);
  const decoded = verifyToken(tokens.refreshToken, envVers.JWT_ACCESS_REFRESH_SECRET) as JwtPayload;
  await redisClient.set(refreshKey(String(decoded.jti)), String(decoded.jti), {
    EX: tokenTtlSeconds(tokens.refreshToken),
  });
  return tokens;
}

export const createNewAccessTokenWithRefreshToken = async (refreshToken: string) => {
  let verified: JwtPayload;
  try {
    verified = verifyToken(refreshToken, envVers.JWT_ACCESS_REFRESH_SECRET) as JwtPayload;
  } catch (error) {
    if (error instanceof TokenExpiredError) throw new AppError(401, "Refresh token expired");
    throw new AppError(401, "Invalid refresh token");
  }

  if (!verified.userId || !verified.email) throw new AppError(401, "Invalid refresh token");
  const user = await User.findById(verified.userId);
  if (!user || user.email !== verified.email) throw new AppError(401, "User does not exist");
  if (user.IsActive === isActive.BLOCKED || user.IsActive === isActive.INACTIVE || user.IsDeleted) {
    throw new AppError(401, "User is not permitted to refresh this session");
  }

  if (typeof verified.jti !== "string") throw new AppError(401, "Invalid refresh token");
  const nextTokens = issueUserTokens(user);
  const nextDecoded = verifyToken(nextTokens.refreshToken, envVers.JWT_ACCESS_REFRESH_SECRET) as JwtPayload;
  const rotated = await redisClient.eval(
    'if redis.call("GET", KEYS[1]) ~= ARGV[1] then return 0 end redis.call("DEL", KEYS[1]) redis.call("SET", KEYS[2], ARGV[2], "EX", ARGV[3]) return 1',
    { keys: [refreshKey(verified.jti), refreshKey(String(nextDecoded.jti))], arguments: [verified.jti, String(nextDecoded.jti), String(tokenTtlSeconds(nextTokens.refreshToken))] },
  );
  if (rotated !== 1) throw new AppError(401, "Refresh token is invalid or has already been used");
  return nextTokens;
}

export const revokeRefreshToken = async (refreshToken?: string) => {
  if (!refreshToken) return;
  try {
    const decoded = verifyToken(refreshToken, envVers.JWT_ACCESS_REFRESH_SECRET) as JwtPayload;
    if (typeof decoded.jti !== "string") return;
    await redisClient.eval(
      'if redis.call("GET", KEYS[1]) == ARGV[1] then return redis.call("DEL", KEYS[1]) end return 0',
      { keys: [refreshKey(decoded.jti)], arguments: [decoded.jti] },
    );
  } catch {
    // Logout still clears the browser cookies when the supplied token is invalid or expired.
  }
}

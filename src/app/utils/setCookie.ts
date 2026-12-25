

import { Response } from "express";
import { envVers } from "../config/env";

export interface AuthTokens {
  accessToken?: string;
  refreshToken?: string;
}

export const authCookieOptions = () => ({
    httpOnly: true,
    secure: envVers.NODE_ENV === "production",
    sameSite: envVers.AUTH_COOKIE_SAME_SITE,
    path: "/",
  });

export const setAuthCookie = (res: Response, tokenInfo: AuthTokens) => {
  const cookieOptions = authCookieOptions();

  if (tokenInfo.accessToken) {
    res.cookie("AccessToken", tokenInfo.accessToken, {
      ...cookieOptions,
    });
  }

  if (tokenInfo.refreshToken) {
    res.cookie("refreshToken", tokenInfo.refreshToken, {
      ...cookieOptions,
    });
  }
};




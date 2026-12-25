
import express, { Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import expressSession from "express-session";
import passport from "passport";

import { router } from "./app/routes";
import { globalErrorHandler } from "./app/middleware/globalErrorHandler";
import NotFound from "./app/middleware/NotFound";
import { envVers } from "./app/config/env";
import { connectMongo } from "./app/config/database";
import { connectRedis } from "./app/config/redis.config";
import { RedisSessionStore } from "./app/config/redisSessionStore";
import AppError from "./app/errorHerplrs/appError";

import "./app/config/passport";

const app = express();

app.set("trust proxy", 1);

const allowedOrigins = new Set([new URL(envVers.FRONTEND_URL).origin]);
if (envVers.NODE_ENV !== "production") {
  allowedOrigins.add("http://localhost:5173");
  allowedOrigins.add("http://127.0.0.1:5173");
}

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.has(origin.replace(/\/$/, ""))) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  credentials: true,
  allowedHeaders: ["Content-Type", "Authorization"],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/healthz", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    message: "Welcome to TourWave backend",
  });
});

app.use(async (_req, _res, next) => {
  try {
    await Promise.all([connectMongo(), connectRedis()]);
    next();
  } catch {
    next(new AppError(503, "Backend dependencies are temporarily unavailable"));
  }
});

app.use(
  expressSession({
    name: "tourwave.sid",
    secret: envVers.EXPRESS_SESSION_SECRET,
    store: new RedisSessionStore(),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: envVers.NODE_ENV === "production",
      sameSite: envVers.AUTH_COOKIE_SAME_SITE,
      maxAge: 24 * 60 * 60 * 1000,
    },
  }),
);

app.use(passport.initialize());
app.use(passport.session());

app.use("/api/v1", router);

app.use(globalErrorHandler);
app.use(NotFound);

export default app;

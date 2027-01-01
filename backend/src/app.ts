import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import { isAllowedOrigin } from "./utils/origins.js";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes.js";
import snapshotRoutes from "./routes/snapshot.routes.js";
import leaderboardRoutes from "./routes/leaderboard.routes.js";
import contestRoutes from "./routes/contest.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import groupRoutes from "./routes/group.routes.js";
import userRoutes from "./routes/user.routes.js";
import errorHandler from "./middleware/error.middleware.js";
import { apiLimiter } from "./middleware/rateLimit.middleware.js";
import adminRoutes from "./routes/admin.routes.js";
import { registry } from "./utils/metrics.js";
import passport from "passport";
import oauthRoutes from "./routes/oauth.routes.js";
import helmet from "helmet";
import { requestMetrics } from "./middleware/requestMetrics.middleware.js";
import { requestContext } from "./utils/requestContext.js";
import healthRoutes from "./routes/health.routes.js";
import { marketingRoutes } from "./routes/marketing.routes.js";
import { csrfProtection } from "./middleware/csrf.middleware.js";
import { requireMetricsToken } from "./middleware/metrics.middleware.js";

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(requestContext, requestMetrics);

// Health probes: registered first so they bypass CORS, rate limiting and CSRF.
app.use(healthRoutes);

// Use Helmet to set default security headers
app.use(helmet());


// CORS configuration
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || isAllowedOrigin(origin)),
  credentials: true,
  exposedHeaders: ["X-Request-Id", "Location"],
  // Lets browsers reuse a preflight answer instead of asking before every call.
  maxAge: 7200,
}));

// Cookie parser
app.use(cookieParser());

// JSON body parser
app.use(express.json({ limit: "10kb" }));

// Passport initialization
app.use(passport.initialize());

// Rate limiting
app.use(apiLimiter);

// CSRF: Origin check on state-changing requests (cookie auth)
app.use(csrfProtection);

// Metrics (token protected; disabled unless METRICS_TOKEN is set)
app.get("/metrics", requireMetricsToken, async (_req, res) => {
  res.setHeader("Content-Type", registry.contentType);
  res.send(await registry.metrics());
});

// API Routes
app.use(marketingRoutes);
app.use("/auth", oauthRoutes);
app.use("/auth", authRoutes);
app.use("/users", userRoutes);
app.use("/snapshots", snapshotRoutes);
app.use("/leaderboard", leaderboardRoutes);
app.use("/groups", groupRoutes);
app.use("/contests", contestRoutes);
app.use("/notifications", notificationRoutes);
app.use("/admin", adminRoutes);

// Error handling (must stay after all routes)
app.use(errorHandler);

export default app;

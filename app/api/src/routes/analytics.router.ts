import express from "express";

import { optionalJwt } from "../middleware/jwt.js";
import { analyticsIngestLimit } from "../middleware/rate-limit.js";
import { AnalyticsController } from "../controllers/analytics.controller.js";

export const AnalyticsRouter = express.Router();

AnalyticsRouter.post("/", analyticsIngestLimit, optionalJwt, AnalyticsController.ingest);
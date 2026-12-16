import express from "express";

import { optionalJwt } from "../middleware/jwt";
import { analyticsIngestLimit } from "../middleware/rate-limit";
import { AnalyticsController } from "../controllers/analytics.controller";

export const AnalyticsRouter = express.Router();

AnalyticsRouter.post("/event", analyticsIngestLimit, optionalJwt, AnalyticsController.ingest);
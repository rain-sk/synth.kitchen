import express from "express";

import { jwt } from "../middleware/jwt";
import { requireAdmin } from "../middleware/require-admin";

import {
  crosstabs,
  cohorts,
  overview,
  series,
  timeline,
} from "../controllers/stats.controller";

export const AdminRouter = express.Router();

AdminRouter.get("/stats", jwt, requireAdmin, overview);
AdminRouter.get("/stats/series", jwt, requireAdmin, series);
AdminRouter.get("/stats/cohorts", jwt, requireAdmin, cohorts);
AdminRouter.get("/stats/crosstabs", jwt, requireAdmin, crosstabs);
AdminRouter.get("/stats/timeline", jwt, requireAdmin, timeline);
import express from "express";

import { jwt } from "../middleware/jwt.js";
import { requireAdmin } from "../middleware/require-admin.js";

import {
  crosstabs,
  cohorts,
  overview,
  series,
  timeline,
} from "../controllers/stats.controller.js";

export const AdminRouter = express.Router();

AdminRouter.get("/stats", jwt, requireAdmin, overview);
AdminRouter.get("/stats/series", jwt, requireAdmin, series);
AdminRouter.get("/stats/cohorts", jwt, requireAdmin, cohorts);
AdminRouter.get("/stats/crosstabs", jwt, requireAdmin, crosstabs);
AdminRouter.get("/stats/timeline", jwt, requireAdmin, timeline);
import express from "express";

import { jwt } from "../middleware/jwt";
import { requireAdmin } from "../middleware/require-admin";

import { overview, series } from "../controllers/stats.controller";

export const AdminRouter = express.Router();

AdminRouter.get("/stats", jwt, requireAdmin, overview);
AdminRouter.get("/stats/series", jwt, requireAdmin, series);
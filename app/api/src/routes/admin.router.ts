import express from "express";

import { jwt } from "../middleware/jwt";
import { requireAdmin } from "../middleware/require-admin";

import { overview } from "../controllers/stats.controller";

export const AdminRouter = express.Router();

AdminRouter.get("/stats", jwt, requireAdmin, overview);
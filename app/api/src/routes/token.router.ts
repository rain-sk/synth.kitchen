import express from "express";

import { TokenController } from "../controllers/token.controller.js";
import { jwt } from "../middleware/jwt.js";

export const TokenRouter = express.Router();

TokenRouter.get(`/`, jwt, TokenController.checkToken);
TokenRouter.get(`/refresh`, TokenController.refreshToken);

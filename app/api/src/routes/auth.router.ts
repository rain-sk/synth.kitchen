import express from "express";

import { jwt } from "../middleware/jwt.js";
import { captchaRequired } from "../middleware/captcha.js";
import { codeRateLimit , verifyCodeRateLimit } from "../middleware/rate-limit.js";

import { AuthController } from "../controllers/auth.controller.js";

export const AuthRouter = express.Router();

AuthRouter.get("/user", jwt, AuthController.getUser);
AuthRouter.patch("/user", jwt, AuthController.updateUser);
AuthRouter.delete("/user", jwt, AuthController.deleteUser);
AuthRouter.post("/request-code", captchaRequired, codeRateLimit, AuthController.requestCode);
AuthRouter.post("/verify-code", verifyCodeRateLimit, AuthController.verifyCode);

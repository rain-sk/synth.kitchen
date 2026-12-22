import { Request as ExpressRequest, Response } from "express";
import { Request as JwtRequest } from "express-jwt";
import { UserInfoAuthenticated, CodeRequestResponse, VerifyCodeResponse, ANALYTICS_VISITOR_ID_V4 } from "synth.kitchen-shared";

import { AppDataSource } from "../data-source.js";
import { AnalyticsEvent } from "../entity/AnalyticsEvent.js";
import { User } from "../entity/User.js";
import { jwtSign } from "../utils/jwt-sign.js";

import { UserService } from "../services/user.service.js";
import { CodeService, GENERIC_AUTH_ERROR } from "../services/code.service.js";
import { insertAnalyticsEvent } from "../services/analytics.service.js";

const isEmailShape = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

const toAuthorizedUser = (user: User): UserInfoAuthenticated => ({
  id: user.id,
  email: user.email,
  username: user.username,
  verified: user.verified,
  admin: user.admin,
  analyticsOptOut: user.analyticsOptOut,
});

export class AuthController {
  static getUser = async (req: JwtRequest, res: Response) => {
    try {
      if (
        !req.auth ||
        !req.auth.id ||
        !(await UserService.userExists({ id: req.auth.id }))
      ) {
        throw new Error("JWT represents non-existent user");
      }

      const user = await UserService.getUser({ id: req.auth.id });

      const authorizedUser: UserInfoAuthenticated = toAuthorizedUser(user!);

      res.json({
        user: authorizedUser,
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ error });
    }
  };

  static updateUser = async (req: JwtRequest, res: Response) => {
    const value = req.body?.analyticsOptOut;
    if (typeof value !== "boolean") {
      res.status(400).json({ error: "Invalid request." });
      return;
    }
    try {
      if (
        !req.auth ||
        !req.auth.id ||
        !(await UserService.userExists({ id: req.auth.id }))
      ) {
        throw new Error("JWT represents non-existent user");
      }
      const userId = req.auth.id;
      await AppDataSource.transaction(async (manager) => {
        await manager
          .getRepository(User)
          .update({ id: userId }, { analyticsOptOut: value });
        if (value) {
          await manager
            .getRepository(AnalyticsEvent)
            .createQueryBuilder()
            .delete()
            .from(AnalyticsEvent)
            .where('"userId" = :userId', { userId })
            .execute();
        }
      });

      const user = await UserService.getUser({ id: userId });
      res.status(200).json({ user: toAuthorizedUser(user!) });
    } catch (error) {
      console.error(error);
      res.sendStatus(500);
    }
  };

  static requestCode = async (req: ExpressRequest, res: Response) => {
    const email = req.body.email;

    if (!email || typeof email !== "string") {
      res.status(400).send("");
      return;
    }

    if (!isEmailShape(email)) {
      res.status(400).send("");
      return;
    }

    let loginCodeId: string | undefined;
    let echoCode: string | undefined;
    try {
      const result = await CodeService.requestCode(email);
      if (result && typeof result === "object") {
        loginCodeId = result.loginCodeId;
        echoCode = result.echoCode;
      }
    } catch (e) {
      console.error(e);
    }

    const response: CodeRequestResponse = {
      success: true,
      message: "If that email is valid, a sign-in code has been sent.",
      ...(loginCodeId ? { loginCodeId } : {}),
    };
    res.status(200).json(echoCode ? { ...response, code: echoCode } : response);
  };

  static verifyCode = async (req: ExpressRequest, res: Response) => {
    const code = req.body.code;
    const loginCodeId =
      typeof req.body.loginCodeId === "string" ? req.body.loginCodeId : undefined;
    const visitorId =
      typeof req.body.visitorId === "string" &&
      ANALYTICS_VISITOR_ID_V4.test(req.body.visitorId)
        ? req.body.visitorId
        : undefined;

    if (!loginCodeId || !code || typeof code !== "string") {
      // same shape as the service-level failure branches (WO-1 oracle)
      res.status(400).json({ error: GENERIC_AUTH_ERROR });
      return;
    }

    try {
      const result = await CodeService.verifyCode(loginCodeId, code);
      if ("jwt" in result) {
        if (visitorId) {
          const user = await UserService.getUser({ id: result.userId });
          if (user && !user.analyticsOptOut) {
            insertAnalyticsEvent({
              visitorId,
              userId: result.userId,
              type: "visitor_identified",
            }).catch((error) => console.error(error));
          }
        }
        res.status(200).json({ jwt: result.jwt });
        return;
      }
      const response: VerifyCodeResponse = { error: result.error };
      res.status(400).json(response);
    } catch (error) {
      console.error(error);
      res.status(500).send("");
    }
  };

  static deleteUser = async (req: JwtRequest, res: Response) => {
    try {
      if (!req.auth?.id) {
        res.sendStatus(401);
        return;
      }
      const success = await UserService.deleteUser(req.auth.id);
      if (!success) {
        res.sendStatus(500);
        return;
      }

      res.status(200).json({ success });
    } catch (error) {
      console.error(error);
      res.sendStatus(500);
    }
  };
}

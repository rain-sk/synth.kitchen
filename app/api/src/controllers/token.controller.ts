import { Response } from "express";
import { Request as JwtRequest } from "express-jwt";
import jsonwebtoken from "jsonwebtoken";

import { jwtSign } from "../utils/jwt-sign.js";

import { jwtSecret } from "../env.js";

const MAX_SESSION_AGE_MS =
  (parseInt(process.env.JWT_MAX_SESSION_DAYS ?? "", 10) || 30) *
  24 *
  60 *
  60 *
  1000;

export class TokenController {
  static checkToken = async (req: JwtRequest, res: Response) => {
    if (req.auth) {
      res.status(200).send("OK");
    } else {
      res.status(401).json({ err: "unauthorized" });
    }
  };

  static refreshToken = async (req: JwtRequest, res: Response) => {
    const authorization = req.headers.authorization;
    if (!authorization) {
      res.status(401).send("Missing authorization header.");
      return;
    }

    const token = authorization.split("Bearer ")[1];
    if (!token) {
      res.status(401).send("Malformed authorization header.");
      return;
    }

    try {
      const jwt = jsonwebtoken.verify(token, jwtSecret, {
        algorithms: ["HS256"],
        complete: true,
      }).signature;
      if (jwt) {
        res.status(200).json({ jwt: token });
        return;
      }
    } catch (e) {
      console.error(e);
    }

    try {
      const jwt = jsonwebtoken.verify(token, jwtSecret, {
        algorithms: ["HS256"],
        complete: true,
        ignoreExpiration: true,
      });
      let signature = jwt.signature;
      if (signature && typeof jwt.payload === "object") {
        const authedAt =
          typeof jwt.payload.authedAt === "number"
            ? jwt.payload.authedAt
            : typeof jwt.payload.iat === "number"
              ? jwt.payload.iat
              : undefined;
        if (
          authedAt === undefined ||
          Date.now() - authedAt * 1000 > MAX_SESSION_AGE_MS
        ) {
          res.status(401).send("Token Invalid or Expired");
          return;
        }
        delete jwt.payload.exp;
        delete jwt.payload.iat;
        delete jwt.payload.authedAt;
        signature = await jwtSign(jwt.payload, {
          authedAt: Math.floor(Date.now() / 1000),
        });
        res.status(200).json({ jwt: signature });
        return;
      }
    } catch (e) {
      console.error(e);
    }
    res.status(401).send("Token Invalid or Expired");
  };
}

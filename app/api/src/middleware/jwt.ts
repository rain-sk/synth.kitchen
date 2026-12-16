import type { Request, Response, NextFunction } from "express";
import { verify as verifyJwt } from "jsonwebtoken";

import { expressjwt } from "express-jwt";

import { jwtSecret } from "../env";

export const jwt = expressjwt({
  secret: jwtSecret,
  algorithms: ["HS256"],
  maxAge: "1y",
});

export function optionalJwt(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    try {
      const payload = verifyJwt(header.slice(7), jwtSecret, {
        algorithms: ["HS256"],
      });
      if (
        typeof payload === "object" &&
        payload !== null &&
        typeof (payload as { id?: unknown }).id === "string"
      ) {
        (req as Request & { auth?: { id: string } }).auth = {
          id: (payload as { id: string }).id,
        };
      }
    } catch {
      // invalid or expired token — treat the request as anonymous
    }
  }
  next();
}
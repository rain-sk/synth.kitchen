import jsonwebtoken, { JwtPayload } from "jsonwebtoken";
import type { AdminUser, UserInfoAuthenticated } from "synth.kitchen-shared";

import { User } from "../entity/User.js";

import { jwtSecret } from "../env.js";

export const jwtSign = async (user: JwtPayload | User) => {
  const data: UserInfoAuthenticated | AdminUser = user.admin
    ? {
        id: user.id,
        admin: user.admin,
        email: user.email,
        username: user.username,
        verified: user.verified,
        analyticsOptOut: user.analyticsOptOut === true,
      }
    : {
        id: user.id,
        admin: false,
        email: user.email,
        username: user.username,
        verified: user.verified,
        analyticsOptOut: user.analyticsOptOut === true,
      };
  return await jsonwebtoken.sign(data, jwtSecret, { expiresIn: "1d" });
};

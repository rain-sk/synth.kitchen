import type { Request, Response } from "express";

import { AppDataSource } from "../data-source.js";
import { User } from "../entity/User.js";
import {
  insertAnalyticsEvent,
  validateAnalyticsInput,
} from "../services/analytics.service.js";

type OptionalAuthRequest = Request & { auth?: { id: string } };

export const AnalyticsController = {
  ingest: async (req: OptionalAuthRequest, res: Response) => {
    const validation = validateAnalyticsInput(req.body);
    if ("error" in validation) {
      res.status(400).json({ error: validation.error });
      return;
    }
    try {
      let userId: string | null = req.auth?.id ?? null;
      if (userId) {
        const user = await AppDataSource.getRepository(User).findOne({
          where: { id: userId },
        });
        if (!user || user.analyticsOptOut) {
          userId = null;
        }
      }
      await insertAnalyticsEvent({
        ...validation.event,
        userId,
      });
      res.sendStatus(204);
    } catch (error) {
      console.error(error);
      res.sendStatus(500);
    }
  },
};
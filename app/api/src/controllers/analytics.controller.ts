import type { Request, Response } from "express";

import {
  insertAnalyticsEvent,
  validateAnalyticsInput,
} from "../services/analytics.service";

type OptionalAuthRequest = Request & { auth?: { id: string } };

export const AnalyticsController = {
  ingest: async (req: OptionalAuthRequest, res: Response) => {
    const validation = validateAnalyticsInput(req.body);
    if ("error" in validation) {
      res.status(400).json({ error: validation.error });
      return;
    }
    try {
      await insertAnalyticsEvent({
        ...validation.event,
        userId: req.auth?.id ?? null,
      });
      res.sendStatus(204);
    } catch (error) {
      console.error(error);
      res.sendStatus(500);
    }
  },
};
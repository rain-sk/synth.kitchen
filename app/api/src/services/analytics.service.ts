import {
  ANALYTICS_EVENT_TYPES,
  ANALYTICS_META_KEYS,
  ANALYTICS_VISITOR_ID_V4,
  AnalyticsEventType,
  AnalyticsMeta,
} from "synth.kitchen-shared";

import { AppDataSource } from "../data-source.js";
import { AnalyticsEvent } from "../entity/AnalyticsEvent.js";
import { ErrorEvent } from "../entity/ErrorEvent.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const META_VALUE_MAX = 200;

export type AnalyticsIngestInput = {
  visitorId: string;
  type: AnalyticsEventType;
  patchId?: string;
  meta?: AnalyticsMeta;
};

export type AnalyticsValidation =
  | { ok: true; event: AnalyticsIngestInput }
  | { ok: false; error: string };

export const validateAnalyticsInput = (body: unknown): AnalyticsValidation => {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Invalid event." };
  }
  const { visitorId, type, patchId, meta } = body as Record<string, unknown>;

  if (typeof type !== "string" || !ANALYTICS_EVENT_TYPES.includes(type as AnalyticsEventType)) {
    return { ok: false, error: "Invalid event type." };
  }
  if (type === "visitor_identified") {
    return { ok: false, error: "Invalid event type." };
  }
  if (typeof visitorId !== "string" || !ANALYTICS_VISITOR_ID_V4.test(visitorId)) {
    return { ok: false, error: "Invalid visitor id." };
  }
  let cleanPatchId: string | undefined;
  if (patchId !== undefined) {
    if (typeof patchId !== "string" || !UUID.test(patchId)) {
      return { ok: false, error: "Invalid patch id." };
    }
    cleanPatchId = patchId;
  }
  if (meta !== undefined) {
    if (typeof meta !== "object" || meta === null || Array.isArray(meta)) {
      return { ok: false, error: "Invalid meta." };
    }
    const cleaned: AnalyticsMeta = {};
    for (const [key, value] of Object.entries(meta)) {
      if (!ANALYTICS_META_KEYS.includes(key as (typeof ANALYTICS_META_KEYS)[number])) {
        return { ok: false, error: "Invalid meta key." };
      }
      if (typeof value !== "string" || value.length > META_VALUE_MAX) {
        return { ok: false, error: "Invalid meta value." };
      }
      cleaned[key as (typeof ANALYTICS_META_KEYS)[number]] = value;
    }
    if (Object.keys(cleaned).length > 0) {
      return {
        ok: true,
        event: {
          visitorId,
          type: type as AnalyticsEventType,
          ...(cleanPatchId !== undefined ? { patchId: cleanPatchId } : {}),
          meta: cleaned,
        },
      };
    }
  }
  return {
    ok: true,
    event: {
      visitorId,
      type: type as AnalyticsEventType,
      ...(cleanPatchId !== undefined ? { patchId: cleanPatchId } : {}),
    },
  };
};

export const insertAnalyticsEvent = async (
  input: AnalyticsIngestInput & { userId?: string | null },
): Promise<void> => {
  await AppDataSource.getRepository(AnalyticsEvent).insert({
    visitorId: input.visitorId,
    userId: input.userId ?? null,
    type: input.type,
    patchId: input.patchId ?? null,
    meta: input.meta ?? null,
  });
};

const ERROR_MESSAGE_MAX = 500;

export const recordErrorEvent = async (input: {
  method: string;
  route: string;
  statusCode: number;
  message: string;
}): Promise<void> => {
  await AppDataSource.getRepository(ErrorEvent).insert({
    method: input.method,
    route: input.route,
    statusCode: input.statusCode,
    message: input.message.slice(0, ERROR_MESSAGE_MAX),
  });
};
export const ANALYTICS_EVENT_TYPES = [
  "session_start",
  "page_view",
  "editor_view",
  "gate_hit",
  "patch_load",
  "patch_save",
  "patch_fork",
  "patch_view",
  "visitor_identified",
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

export const ANALYTICS_META_KEYS = ["page", "referrer", "device", "browser"] as const;

export type AnalyticsMetaKey = (typeof ANALYTICS_META_KEYS)[number];

export type AnalyticsMeta = Partial<Record<AnalyticsMetaKey, string>>;

export const ANALYTICS_VISITOR_ID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
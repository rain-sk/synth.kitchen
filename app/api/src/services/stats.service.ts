import { AnalyticsEventType } from "synth.kitchen-shared";

import { AppDataSource } from "../data-source";

type Row = Record<string, string>;

const q = async (sql: string, params: unknown[] = []): Promise<Row[]> => {
  const result = await AppDataSource.query(sql, params);
  return result as Row[];
};

const n = (value: string | undefined): number => (value === undefined ? 0 : Number(value));

const ACTIVE_TYPES = ("editor_view,patch_load,patch_save,patch_fork");

export const getTotals = async (): Promise<{
  users: number;
  patches: number;
  savedStates: number;
}> => {
  const users = await q(
    `SELECT count(*)::text AS c FROM "user" WHERE "deletedAt" IS NULL`
  );
  const patches = await q(`SELECT count(*)::text AS c FROM "patch"`);
  const states = await q(`SELECT count(*)::text AS c FROM saved_patch_state`);
  return {
    users: n(users[0]?.c),
    patches: n(patches[0]?.c),
    savedStates: n(states[0]?.c),
  };
};

export const getRegistrations = async (since: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM "user" WHERE "deletedAt" IS NULL AND "createdAt" >= $1`,
    [since]
  );
  return n(rows[0]?.c);
};

export const getDormant = async (days: number): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM "user"
     WHERE "deletedAt" IS NULL
       AND ("lastActiveAt" IS NULL OR "lastActiveAt" < now() - ($1 || ' days')::interval)`,
    [String(days)]
  );
  return n(rows[0]?.c);
};

export const getUnverified = async (): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM "user" WHERE verified = false AND "deletedAt" IS NULL`
  );
  return n(rows[0]?.c);
};

export const getDeleted = async (): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM "user" WHERE "deletedAt" IS NOT NULL`
  );
  return n(rows[0]?.c);
};

export const getActiveVisitors = async (from: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(DISTINCT "visitorId")::text AS total
     FROM analytics_event
     WHERE ts >= $1 AND type IN (${ACTIVE_TYPES.split(",").map((t, i) => `$${i + 2}`).join(", ")})`,
    [from, ...ACTIVE_TYPES.split(",")]
  );
  return n(rows[0]?.total);
};

export const getUniqueVisitors = async (from: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(DISTINCT "visitorId")::text AS c FROM analytics_event WHERE ts >= $1`,
    [from]
  );
  return n(rows[0]?.c);
};

export const getNewVisitors = async (from: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM (
       SELECT "visitorId" FROM analytics_event GROUP BY "visitorId" HAVING min(ts) >= $1
     ) AS first_seen`,
    [from]
  );
  return n(rows[0]?.c);
};

export const getEventCount = async (
  type: AnalyticsEventType,
  from: Date
): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM analytics_event WHERE ts >= $1 AND type = $2`,
    [from, type]
  );
  return n(rows[0]?.c);
};

export const getGateHits = async (from: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM analytics_event WHERE ts >= $1 AND type = 'gate_hit'`,
    [from]
  );
  return n(rows[0]?.c);
};

export const getTrafficSplit = async (
  from: Date,
  dimension: "referrer" | "device" | "browser"
): Promise<Array<{ key: string; count: number }>> => {
  if (!["referrer", "device", "browser"].includes(dimension)) {
    throw new Error("Invalid dimension");
  }
  const rows = await q(
    `SELECT coalesce(nullif(meta->>$2, ''), $3) AS key, count(*)::text AS count
     FROM analytics_event
     WHERE ts >= $1
     GROUP BY key ORDER BY count DESC LIMIT 20`,
    [from, dimension, dimension === "referrer" ? "(direct)" : "(unknown)"]
  );
  return rows.map((r) => ({ key: r.key, count: n(r.count) }));
};

export const getFunnel = async (from: Date): Promise<{
  visits: number;
  editor: number;
  signup: number;
  firstSave: number;
  complete: number;
}> => {
  const rows = await q(
    `WITH stages AS (
       SELECT "visitorId",
         bool_or(type = 'page_view') AS visited,
         bool_or(type IN ('editor_view', 'patch_view', 'patch_load')) AS editor,
         bool_or(type = 'visitor_identified') AS signed_up,
         bool_or(type = 'patch_save') AS saved
       FROM analytics_event WHERE ts >= $1 GROUP BY "visitorId"
     )
     SELECT count(*) FILTER (WHERE visited)::text AS visits,
            count(*) FILTER (WHERE visited AND editor)::text AS editor,
            count(*) FILTER (WHERE visited AND signed_up)::text AS signup,
            count(*) FILTER (WHERE saved)::text AS first_save,
            count(*) FILTER (WHERE visited AND editor AND signed_up AND saved)::text AS complete
     FROM stages`,
    [from]
  );
  const r = rows[0] ?? {};
  return {
    visits: n(r.visits),
    editor: n(r.editor),
    signup: n(r.signup),
    firstSave: n(r.first_save),
    complete: n(r.complete),
  };
};

const BUCKET_UNITS: Record<string, string> = {
  hour: "hour",
  day: "day",
  week: "week",
  month: "month",
  year: "year",
};

export const getSavesPerBucket = async (
  bucket: keyof typeof BUCKET_UNITS,
  from: Date
): Promise<Array<{ bucket: string; count: number }>> => {
  const unit = BUCKET_UNITS[bucket];
  if (!unit) throw new Error("Invalid bucket");
  const rows = await q(
    `SELECT date_trunc($2, "createdAt")::text AS bucket, count(*)::text AS count
     FROM saved_patch_state WHERE "createdAt" >= $1
     GROUP BY bucket ORDER BY bucket`,
    [from, unit]
  );
  return rows.map((r) => ({ bucket: r.bucket, count: n(r.count) }));
};

export const getTopPatches = async (
  metric: "views" | "forks",
  from: Date,
  limit = 10
): Promise<Array<{ patchId: string; count: number }>> => {
  const type = metric === "views" ? "patch_view" : "patch_fork";
  const rows = await q(
    `SELECT "patchId"::text AS "patchId", count(*)::text AS count
     FROM analytics_event
     WHERE ts >= $1 AND type = $2 AND "patchId" IS NOT NULL
     GROUP BY "patchId" ORDER BY count DESC LIMIT $3`,
    [from, type, String(limit)]
  );
  return rows.map((r) => ({ patchId: r.patchId, count: n(r.count) }));
};

export const getComplexity = async (): Promise<{
  patches: number;
  avgModules: number;
  avgBytes: number;
}> => {
  const rows = await q(
    `SELECT count(*)::text AS patches,
            coalesce(avg(m.cnt), 0)::text AS avg_modules,
            coalesce(avg(length(s.state::text)), 0)::text AS avg_bytes
     FROM saved_patch_state s
     JOIN "patch" p ON p."stateId" = s.id
     LEFT JOIN LATERAL (
       SELECT count(*) AS cnt FROM jsonb_object_keys(s.state::jsonb -> 'modules')
     ) m ON true`
  );
  const r = rows[0] ?? {};
  return {
    patches: n(r.patches),
    avgModules: Math.round(n(r.avg_modules) * 10) / 10,
    avgBytes: Math.round(n(r.avg_bytes)),
  };
};

export const getPreSignupRollup = async (
  userId: string
): Promise<{ visitorId: string | null; eventsBeforeSignup: number; firstSeen: Date | null }> => {
  const rows = await q(
    `WITH ident AS (
       SELECT "visitorId", ts AS signupTs FROM analytics_event
       WHERE type = 'visitor_identified' AND "userId" = $1
       ORDER BY ts DESC LIMIT 1
     )
     SELECT i."visitorId"::text AS "visitorId",
            (SELECT count(*)::text FROM analytics_event e
              WHERE e."visitorId" = i."visitorId" AND e.ts < i.signupTs) AS events_before,
            (SELECT min(e2.ts)::text FROM analytics_event e2
              WHERE e2."visitorId" = i."visitorId") AS first_seen
     FROM ident i`,
    [userId]
  );
  const r = rows[0];
  if (!r) return { visitorId: null, eventsBeforeSignup: 0, firstSeen: null };
  return {
    visitorId: r.visitorId,
    eventsBeforeSignup: n(r.events_before),
    firstSeen: r.first_seen ? new Date(r.first_seen) : null,
  };
};
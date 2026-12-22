import { AnalyticsEventType } from "synth.kitchen-shared";

import { AppDataSource } from "../data-source.js";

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

export const getRegistrations = async (since: Date, to?: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM "user" WHERE "deletedAt" IS NULL AND "createdAt" >= $1${to ? " AND \"createdAt\" < $2" : ""}`,
    to ? [since, to] : [since]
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

const NON_ADMIN_EVENTS = `AND ("userId" IS NULL OR "userId" NOT IN (SELECT id FROM "user" WHERE admin))`;

export const getActiveVisitors = async (from: Date, to?: Date): Promise<number> => {
  const types = ACTIVE_TYPES.split(",");
  const params: unknown[] = [from, ...types];
  let sql = `SELECT count(DISTINCT "visitorId")::text AS total
     FROM analytics_event
     WHERE ts >= $1 AND type IN (${types.map((_, i) => `$${i + 2}`).join(", ")}) ${NON_ADMIN_EVENTS}`;
  if (to) {
    sql += ` AND ts < $${types.length + 2}`;
    params.push(to);
  }
  const rows = await q(sql, params);
  return n(rows[0]?.total);
};

export const getUniqueVisitors = async (from: Date, to?: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(DISTINCT "visitorId")::text AS c FROM analytics_event WHERE ts >= $1${to ? " AND ts < $2" : ""} ${NON_ADMIN_EVENTS}`,
    to ? [from, to] : [from]
  );
  return n(rows[0]?.c);
};

export const getNewVisitors = async (from: Date, to?: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM (
       SELECT "visitorId" FROM analytics_event WHERE 1=1 ${NON_ADMIN_EVENTS} GROUP BY "visitorId" HAVING min(ts) >= $1${to ? " AND min(ts) < $2" : ""}
     ) AS first_seen`,
    to ? [from, to] : [from]
  );
  return n(rows[0]?.c);
};

export const getEventCount = async (
  type: AnalyticsEventType,
  from: Date,
  to?: Date
): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM analytics_event WHERE ts >= $1 AND type = $2${to ? " AND ts < $3" : ""} ${NON_ADMIN_EVENTS}`,
    to ? [from, type, to] : [from, type]
  );
  return n(rows[0]?.c);
};

export const getGateHits = async (from: Date, to?: Date): Promise<number> => {
  const rows = await q(
    `SELECT count(*)::text AS c FROM analytics_event WHERE ts >= $1 AND type = 'gate_hit'${to ? " AND ts < $2" : ""} ${NON_ADMIN_EVENTS}`,
    to ? [from, to] : [from]
  );
  return n(rows[0]?.c);
};

export const getDailySeries = async (
  from: Date,
  to: Date
): Promise<Array<{ date: string; events: number; visitors: number; saves: number; signups: number }>> => {
  const rows = await q(
    `SELECT date_trunc('day', ts AT TIME ZONE 'UTC')::date::text AS d,
            count(*)::text AS events,
            count(DISTINCT "visitorId")::text AS visitors,
            count(*) FILTER (WHERE type = 'patch_save')::text AS saves,
            count(*) FILTER (WHERE type = 'visitor_identified')::text AS signups
     FROM analytics_event WHERE ts >= $1 AND ts < $2 ${NON_ADMIN_EVENTS} GROUP BY 1`,
    [from, to]
  );
  const byDate = new Map(rows.map((r) => [r.d as string, r]));
  const out: Array<{ date: string; events: number; visitors: number; saves: number; signups: number }> = [];
  const DAY = 24 * 60 * 60 * 1000;
  for (let t = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()); t < to.getTime(); t += DAY) {
    const key = new Date(t).toISOString().slice(0, 10);
    const r = byDate.get(key);
    out.push({
      date: key,
      events: n(r?.events),
      visitors: n(r?.visitors),
      saves: n(r?.saves),
      signups: n(r?.signups),
    });
  }
  return out;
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
    WHERE ts >= $1 ${NON_ADMIN_EVENTS}
    GROUP BY key ORDER BY count DESC LIMIT 20`,
    [from, dimension, dimension === "referrer" ? "(direct)" : "(unknown)"]
  );
  return rows.map((r) => ({ key: r.key, count: n(r.count) }));
};

export const getFunnel = async (from: Date, to?: Date): Promise<{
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
       FROM analytics_event WHERE ts >= $1${to ? " AND ts < $2" : ""} ${NON_ADMIN_EVENTS} GROUP BY "visitorId"
     )
     SELECT count(*) FILTER (WHERE visited)::text AS visits,
            count(*) FILTER (WHERE visited AND editor)::text AS editor,
            count(*) FILTER (WHERE visited AND signed_up)::text AS signup,
            count(*) FILTER (WHERE saved)::text AS first_save,
            count(*) FILTER (WHERE visited AND editor AND signed_up AND saved)::text AS complete
     FROM stages`,
    to ? [from, to] : [from]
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

export const COHORT_STAGES = ["editor", "gate", "signup", "save"] as const;

export type CohortEntry = {
  visitorId: string;
  email: string | null;
  events: number;
  firstSeen: string;
  lastSeen: string;
  editor: boolean;
  gate: boolean;
  signup: boolean;
  saved: boolean;
};

const STAGE_FLAG: Record<string, string> = {
  editor: "editor",
  gate: "gate",
  signup: "signup",
  save: "saved",
};

export const getCohorts = async (
  from: Date,
  to: Date | undefined,
  stage: string
): Promise<CohortEntry[]> => {
  const flag = STAGE_FLAG[stage];
  if (!flag) throw new Error("Invalid stage");
  const rows = await q(
    `WITH per_visitor AS (
       SELECT "visitorId",
         count(*)::text AS events,
         min(ts)::text AS first_seen,
         max(ts)::text AS last_seen,
         bool_or(type IN ('editor_view', 'patch_view', 'patch_load')) AS editor,
         bool_or(type = 'gate_hit') AS gate,
         bool_or(type = 'visitor_identified') AS signup,
         bool_or(type = 'patch_save') AS saved,
         max("userId"::text) AS uid
       FROM analytics_event
       WHERE ts >= $1${to ? " AND ts < $2" : ""} ${NON_ADMIN_EVENTS}
       GROUP BY "visitorId"
     )
     SELECT v."visitorId", u.email, v.events, v.first_seen, v.last_seen,
            v.editor, v.gate, v.signup, v.saved
     FROM per_visitor v
     LEFT JOIN "user" u ON u.id::text = v.uid
     WHERE v.${flag}
     ORDER BY v.last_seen DESC
     LIMIT 50`,
    to ? [from, to] : [from]
  );
  const asBool = (v: unknown): boolean => v === true || v === "t" || v === "true";
  return rows.map((r) => ({
    visitorId: r.visitorId as string,
    email: (r.email as string | null) ?? null,
    events: n(r.events),
    firstSeen: r.first_seen as string,
    lastSeen: r.last_seen as string,
    editor: asBool(r.editor),
    gate: asBool(r.gate),
    signup: asBool(r.signup),
    saved: asBool(r.saved),
  }));
};

export const getCrosstabs = async (
  from: Date,
  to: Date | undefined
): Promise<{
  referrer: Array<{ key: string; visitors: number; savers: number; saveRate: number | null }>;
  device: Array<{ key: string; visitors: number; editors: number; editorRate: number | null }>;
  hour: Array<{ hour: number; events: number; visitors: number }>;
  landing: Array<{ page: string; visitors: number; editors: number; savers: number }>;
}> => {
  const win = `${to ? " AND ts < $2" : ""} ${NON_ADMIN_EVENTS}`;
  const params = to ? [from, to] : [from];
  const [refRows, devRows, hourRows, landRows] = await Promise.all([
    q(
      `SELECT coalesce(nullif(meta->>'referrer', ''), '(direct)') AS key,
              count(DISTINCT "visitorId")::text AS visitors,
              count(DISTINCT "visitorId") FILTER (WHERE type = 'patch_save')::text AS savers
       FROM analytics_event WHERE ts >= $1${win}
       GROUP BY key ORDER BY visitors DESC LIMIT 8`,
      params
    ),
    q(
      `SELECT coalesce(nullif(meta->>'device', ''), '(unknown)') AS key,
              count(DISTINCT "visitorId")::text AS visitors,
              count(DISTINCT "visitorId") FILTER (WHERE type IN ('editor_view', 'patch_view', 'patch_load'))::text AS editors
       FROM analytics_event WHERE ts >= $1${win}
       GROUP BY key ORDER BY visitors DESC LIMIT 6`,
      params
    ),
    q(
      `SELECT extract(hour FROM ts AT TIME ZONE 'UTC')::int AS h,
              count(*)::text AS events,
              count(DISTINCT "visitorId")::text AS visitors
       FROM analytics_event WHERE ts >= $1${win}
       GROUP BY h`,
      params
    ),
    q(
      `WITH fp AS (
         SELECT DISTINCT ON ("visitorId") "visitorId", meta->>'page' AS page
         FROM analytics_event
         WHERE ts >= $1${win} AND meta->>'page' IS NOT NULL
         ORDER BY "visitorId", ts ASC
       ), act AS (
         SELECT "visitorId",
           bool_or(type IN ('editor_view', 'patch_view', 'patch_load')) AS ed,
           bool_or(type = 'patch_save') AS sv
         FROM analytics_event WHERE ts >= $1${win}
         GROUP BY "visitorId"
       )
       SELECT fp.page,
              count(*)::text AS visitors,
              count(*) FILTER (WHERE act.ed)::text AS editors,
              count(*) FILTER (WHERE act.sv)::text AS savers
       FROM fp LEFT JOIN act USING ("visitorId")
       GROUP BY fp.page ORDER BY count(*) DESC, fp.page ASC LIMIT 12`,
      params
    ),
  ]);
  const ratio = (a: number, b: number): number | null =>
    b > 0 ? Math.round((a / b) * 1000) / 1000 : null;
  const byHour = new Map(hourRows.map((r) => [Number(r.h), r]));
  const hours = Array.from({ length: 24 }, (_, h) => {
    const r = byHour.get(h);
    return { hour: h, events: n(r?.events), visitors: n(r?.visitors) };
  });
  return {
    referrer: refRows.map((r) => ({
      key: r.key as string,
      visitors: n(r.visitors),
      savers: n(r.savers),
      saveRate: ratio(n(r.savers), n(r.visitors)),
    })),
    device: devRows.map((r) => ({
      key: r.key as string,
      visitors: n(r.visitors),
      editors: n(r.editors),
      editorRate: ratio(n(r.editors), n(r.visitors)),
    })),
    hour: hours,
    landing: landRows.map((r) => ({
      page: String(r.page),
      visitors: n(r.visitors),
      editors: n(r.editors),
      savers: n(r.savers),
    })),
  };
};

export type TimelineEvent = {
  ts: string;
  type: string;
  patchId: string | null;
  meta: Record<string, unknown>;
};

export const getTimeline = async (
  where: { visitorId?: string; patchId?: string },
  limit = 200
): Promise<TimelineEvent[]> => {
  const conds: string[] = [];
  const params: unknown[] = [];
  if (where.visitorId) {
    params.push(where.visitorId);
    conds.push(`"visitorId" = $${params.length}`);
  }
  if (where.patchId) {
    params.push(where.patchId);
    conds.push(`"patchId" = $${params.length}`);
  }
  const rows = await q(
    `SELECT ts, type, "patchId"::text AS "patchId", meta
     FROM analytics_event WHERE 1=1 ${NON_ADMIN_EVENTS}${
       conds.length ? ` AND ${conds.join(" AND ")}` : ""
     }
     ORDER BY ts ASC LIMIT ${Number.isInteger(limit) ? limit : 200}`,
    params
  );
  return rows.map((r) => ({
    ts: new Date(String(r.ts)).toISOString(),
    type: String(r.type),
    patchId: r.patchId ? String(r.patchId) : null,
    meta: (r.meta ?? {}) as unknown as Record<string, unknown>,
  }));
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
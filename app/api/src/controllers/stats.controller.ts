import type { Request, Response } from "express";

import {
  COHORT_STAGES,
  getActiveVisitors,
  getCohorts,
  getComplexity,
  getCrosstabs,
  getDailySeries,
  getTimeline,
  getDeleted,
  getDormant,
  getEventCount,
  getFunnel,
  getGateHits,
  getNewVisitors,
  getRegistrations,
  getTopPatches,
  getTotals,
  getTrafficSplit,
  getUnverified,
  getUniqueVisitors,
} from "../services/stats.service.js";

const DAY = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type Window = { key: string; label: string; from: Date; to: Date | undefined };

const defaultWindows = (): Window[] => {
  const now = Date.now();
  return [
    { key: "24h", label: "24h", from: new Date(now - DAY), to: undefined },
    { key: "7d", label: "7d", from: new Date(now - 7 * DAY), to: undefined },
    { key: "30d", label: "30d", from: new Date(now - 30 * DAY), to: undefined },
  ];
};

const dayWindows = (day: string): Window[] => {
  const from = new Date(`${day}T00:00:00Z`);
  const prevLabel = new Date(from.getTime() - DAY).toISOString().slice(5, 10);
  return [
    { key: day, label: day.slice(5), from, to: new Date(from.getTime() + DAY) },
    { key: "prev", label: prevLabel, from: new Date(from.getTime() - DAY), to: from },
  ];
};

type MetricRow = {
  key: string;
  label: string;
  counts: Record<string, number>;
  rates: Record<string, number | null>;
};

const rate = (count: number, visitors: number): number | null =>
  visitors > 0 ? Math.round((count / visitors) * 1000) / 1000 : null;

export const overview = async (req: Request, res: Response): Promise<void> => {
  try {
    const dayParam = typeof req.query.day === "string" ? req.query.day : "";
    const windows = DATE_RE.test(dayParam) && Number.isFinite(new Date(`${dayParam}T00:00:00Z`).getTime())
      ? dayWindows(dayParam)
      : defaultWindows();

    const visitorsByPeriod: Record<string, number> = {};
    const newVisitorsByPeriod: Record<string, number> = {};
    const series: Record<string, { funnel: Awaited<ReturnType<typeof getFunnel>>; active: number; gate: number; regs: number; saves: number }> = {};

    for (const { key, from, to } of windows) {
      visitorsByPeriod[key] = await getUniqueVisitors(from, to);
      newVisitorsByPeriod[key] = await getNewVisitors(from, to);
      series[key] = {
        funnel: await getFunnel(from, to),
        active: await getActiveVisitors(from, to),
        gate: await getGateHits(from, to),
        regs: await getRegistrations(from, to),
        saves: await getEventCount("patch_save", from, to),
      };
    }

    const rows: MetricRow[] = [];
    const push = (
      key: string,
      label: string,
      counts: Record<string, number>,
      isDenominator = false
    ) => {
      rows.push({
        key,
        label,
        counts,
        rates: Object.fromEntries(
          windows.map(({ key: p }) => [
            p,
            isDenominator ? null : rate(counts[p], visitorsByPeriod[p]),
          ])
        ),
      });
    };

    const across = (fn: (key: string) => number): Record<string, number> =>
      Object.fromEntries(windows.map(({ key }) => [key, fn(key)]));

    push("unique_visitors", "Unique visitors", across((p) => visitorsByPeriod[p]), true);
    push("new_visitors", "New visitors", across((p) => newVisitorsByPeriod[p]));
    push("active_visitors", "Active (engaged) visitors", across((p) => series[p].active));
    push("reached_editor", "Reached editor", across((p) => series[p].funnel.editor));
    push("gate_hits", "Save-gate hits", across((p) => series[p].gate));
    push("signed_up", "Signed up", across((p) => series[p].funnel.signup));
    push("saved", "Saved a patch", across((p) => series[p].funnel.firstSave));
    push("saves", "Saves (events)", across((p) => series[p].saves));
    push("registrations", "New registrations", across((p) => series[p].regs));

    const thirtyDaysAgo = new Date(Date.now() - 30 * DAY);
    res.json({
      periods: windows.map(({ key, label }) => ({ key, label })),
      rows,
      totals: await getTotals(),
      hygiene: {
        dormant30: await getDormant(30),
        dormant60: await getDormant(60),
        dormant90: await getDormant(90),
        unverified: await getUnverified(),
        deleted: await getDeleted(),
      },
      topPatches: {
        views: await getTopPatches("views", thirtyDaysAgo),
        forks: await getTopPatches("forks", thirtyDaysAgo),
      },
      complexity: await getComplexity(),
      traffic: {
        referrer: await getTrafficSplit(thirtyDaysAgo, "referrer"),
        device: await getTrafficSplit(thirtyDaysAgo, "device"),
        browser: await getTrafficSplit(thirtyDaysAgo, "browser"),
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "stats unavailable" });
  }
};

const resolveWindow = (
  req: Request
): { from: Date; to: Date | undefined } | { error: string } => {
  const dayParam = typeof req.query.day === "string" ? req.query.day : "";
  if (DATE_RE.test(dayParam) && Number.isFinite(new Date(`${dayParam}T00:00:00Z`).getTime())) {
    const from = new Date(`${dayParam}T00:00:00Z`);
    return { from, to: new Date(from.getTime() + DAY) };
  }
  const windowMs: Record<string, number> = { "24h": DAY, "7d": 7 * DAY, "30d": 30 * DAY };
  const w = typeof req.query.window === "string" ? req.query.window : "7d";
  if (!(w in windowMs)) return { error: "unknown window" };
  return { from: new Date(Date.now() - windowMs[w]), to: undefined };
};

export const cohorts = async (req: Request, res: Response): Promise<void> => {
  try {
    const stage = typeof req.query.stage === "string" ? req.query.stage : "editor";
    if (!COHORT_STAGES.includes(stage as (typeof COHORT_STAGES)[number])) {
      res.status(400).json({ error: "unknown stage" });
      return;
    }
    const win = resolveWindow(req);
    if ("error" in win) {
      res.status(400).json({ error: win.error });
      return;
    }
    res.json({ stage, cohorts: await getCohorts(win.from, win.to, stage) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "stats unavailable" });
  }
};

export const timeline = async (req: Request, res: Response): Promise<void> => {
  const UUID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const v = typeof req.query.visitor === "string" ? req.query.visitor : "";
  const p = typeof req.query.patch === "string" ? req.query.patch : "";
  if ((v && !UUID_RE.test(v)) || (p && !UUID_RE.test(p)) || !v === !p) {
    res
      .status(400)
      .json({ error: "exactly one of visitor|patch (a uuid) is required" });
    return;
  }
  try {
    const events = await getTimeline(v ? { visitorId: v } : { patchId: p });
    res.json({ events });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "stats unavailable" });
  }
};

export const crosstabs = async (req: Request, res: Response): Promise<void> => {
  try {
    const win = resolveWindow(req);
    if ("error" in win) {
      res.status(400).json({ error: win.error });
      return;
    }
    res.json(await getCrosstabs(win.from, win.to));
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "stats unavailable" });
  }
};

export const series = async (req: Request, res: Response): Promise<void> => {
  try {
    const days = Math.min(90, Math.max(1, Number(req.query.days) || 30));
    const now = new Date();
    const from = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1))
    );
    res.json({ days, series: await getDailySeries(from, new Date(now.getTime() + 60_000)) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "stats unavailable" });
  }
};
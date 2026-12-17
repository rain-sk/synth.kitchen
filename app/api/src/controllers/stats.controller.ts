import type { Request, Response } from "express";

import {
  getActiveVisitors,
  getComplexity,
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
} from "../services/stats.service";

const PERIODS: Array<{ key: string; ms: number }> = [
  { key: "24h", ms: 24 * 60 * 60 * 1000 },
  { key: "7d", ms: 7 * 24 * 60 * 60 * 1000 },
  { key: "30d", ms: 30 * 24 * 60 * 60 * 1000 },
];

type MetricRow = {
  key: string;
  label: string;
  counts: Record<string, number>;
  rates: Record<string, number | null>;
};

const rate = (count: number, visitors: number): number | null =>
  visitors > 0 ? Math.round((count / visitors) * 1000) / 1000 : null;

export const overview = async (_req: Request, res: Response): Promise<void> => {
  try {
    const visitorsByPeriod: Record<string, number> = {};
    const newVisitorsByPeriod: Record<string, number> = {};
    const series: Record<string, { funnel: Awaited<ReturnType<typeof getFunnel>>; active: number; gate: number; regs: number; saves: number }> = {};

    for (const { key, ms } of PERIODS) {
      const from = new Date(Date.now() - ms);
      visitorsByPeriod[key] = await getUniqueVisitors(from);
      newVisitorsByPeriod[key] = await getNewVisitors(from);
      series[key] = {
        funnel: await getFunnel(from),
        active: await getActiveVisitors(from),
        gate: await getGateHits(from),
        regs: await getRegistrations(from),
        saves: await getEventCount("patch_save", from),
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
          PERIODS.map(({ key: p }) => [
            p,
            isDenominator ? null : rate(counts[p], visitorsByPeriod[p]),
          ])
        ),
      });
    };

    const across = (fn: (key: string) => number): Record<string, number> =>
      Object.fromEntries(PERIODS.map(({ key }) => [key, fn(key)]));

    push("unique_visitors", "Unique visitors", across((p) => visitorsByPeriod[p]), true);
    push("new_visitors", "New visitors", across((p) => newVisitorsByPeriod[p]));
    push("active_visitors", "Active (engaged) visitors", across((p) => series[p].active));
    push("reached_editor", "Reached editor", across((p) => series[p].funnel.editor));
    push("gate_hits", "Save-gate hits", across((p) => series[p].gate));
    push("signed_up", "Signed up", across((p) => series[p].funnel.signup));
    push("saved", "Saved a patch", across((p) => series[p].funnel.firstSave));
    push("saves", "Saves (events)", across((p) => series[p].saves));
    push("registrations", "New registrations", across((p) => series[p].regs));

    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    res.json({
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
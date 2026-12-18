import { useContext, useEffect, useState } from 'react';
import { Link, Redirect, useLocation } from 'wouter';
import { useTitle } from 'react-use';

import { AuthContext } from '../../api/auth/context';
import { apiBase } from '../../api/uri';

import './styles.css';

type MetricRow = {
	key: string;
	label: string;
	counts: Record<string, number>;
	rates: Record<string, number | null>;
};

type Stats = {
	periods?: Array<{ key: string; label: string }>;
	rows: MetricRow[];
	totals: { users: number; patches: number; savedStates: number };
	hygiene: Record<string, number>;
	topPatches: {
		views: Array<{ patchId: string; count: number }>;
		forks: Array<{ patchId: string; count: number }>;
	};
	complexity: { patches: number; avgModules: number; avgBytes: number };
	traffic: Record<string, Array<{ key: string; count: number }>>;
};

type DayPoint = {
	date: string;
	events: number;
	visitors: number;
	saves: number;
	signups: number;
};

type CohortEntry = {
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

type CohortView = {
	stage: string;
	label: string;
	window: string;
	entries: CohortEntry[];
	loading: boolean;
};

const STAGE_OF_ROW: Record<string, { stage: string; label: string }> = {
	reached_editor: { stage: 'editor', label: 'Reached editor' },
	gate_hits: { stage: 'gate', label: 'Save-gate hits' },
	signed_up: { stage: 'signup', label: 'Signed up' },
	saved: { stage: 'save', label: 'Saved a patch' },
};

type TimelineSel = { kind: 'visitor' | 'patch'; id: string; label: string };

type TimelineEvent = {
	ts: string;
	type: string;
	patchId: string | null;
	meta: Record<string, unknown>;
};

const fmtStamp = (iso: string): string => iso.slice(5, 16).replace('T', ' ');

type CrosstabData = {
	referrer: Array<{ key: string; visitors: number; savers: number; saveRate: number | null }>;
	device: Array<{ key: string; visitors: number; editors: number; editorRate: number | null }>;
	hour: Array<{ hour: number; events: number; visitors: number }>;
	landing: Array<{ page: string; visitors: number; editors: number; savers: number }>;
};

const HourHistogram = ({ hour }: { hour: CrosstabData['hour'] }) => {
	const max = Math.max(1, ...hour.map((h) => h.events));
	return (
		<svg className="admin-hours" viewBox="0 0 240 46" role="img" aria-label="Events by hour of day, UTC">
			{hour.map((h) => {
				const bh = (h.events / max) * 32;
				return (
					<g key={h.hour}>
						<rect className="chart-bar" x={h.hour * 10 + 1} y={36 - bh} width={8} height={bh}>
							<title>{`${String(h.hour).padStart(2, '0')}:00 — ${h.events} events, ${h.visitors} visitors`}</title>
						</rect>
						{h.hour % 6 === 0 && (
							<text className="chart-label" x={h.hour * 10 + 1} y={45}>
								{String(h.hour).padStart(2, '0')}
							</text>
						)}
					</g>
				);
			})}
		</svg>
	);
};

const DEFAULT_PERIODS = ['24h', '7d', '30d'];

const ROW_GROUPS: Array<{ title: string; keys: string[] }> = [
	{ title: 'Audience', keys: ['unique_visitors', 'new_visitors', 'active_visitors'] },
	{ title: 'Funnel & saves', keys: ['reached_editor', 'gate_hits', 'saved', 'saves'] },
	{ title: 'Growth', keys: ['signed_up', 'registrations'] },
];

const readJwt = (): string | undefined => {
	try {
		const raw = localStorage.getItem('jwt');
		if (!raw) return undefined;
		const parsed: unknown = JSON.parse(raw);
		return typeof parsed === 'string' ? parsed : undefined;
	} catch {
		return undefined;
	}
};

const fmtRate = (rate: number | null | undefined): string =>
	rate === null || rate === undefined ? '—' : `${(rate * 100).toFixed(1)}%`;

const CHART_W = 640;
const ROW_H = 40;
const CHART_H = 2 * ROW_H + 22;

const DayChart = ({
	points,
	selected,
	onPick,
}: {
	points: DayPoint[];
	selected: string | null;
	onPick: (date: string) => void;
}) => {
	const maxEvents = Math.max(1, ...points.map((p) => p.events));
	const maxVisitors = Math.max(1, ...points.map((p) => p.visitors));
	const slot = CHART_W / Math.max(1, points.length);
	const barW = Math.max(1, slot - 2);
	const labelEvery = Math.ceil(points.length / 8);
	return (
		<svg
			className="admin-chart"
			viewBox={`0 0 ${CHART_W} ${CHART_H}`}
			role="img"
			aria-label="Daily activity chart"
		>
			{points.map((p, i) => (
				<rect
					key={`bg-${p.date}`}
					x={i * slot}
					y={0}
					width={slot}
					height={CHART_H - 16}
					fill={selected === p.date ? 'rgba(255,255,255,0.10)' : 'transparent'}
				/>
			))}
			{points.map((p, i) => {
				const eh = (p.events / maxEvents) * (ROW_H - 6);
				const vh = (p.visitors / maxVisitors) * (ROW_H - 6);
				return (
					<g key={p.date}>
						<rect
							className="chart-bar"
							x={i * slot + 1}
							y={ROW_H - eh}
							width={barW}
							height={eh}
						>
							<title>{`${p.date} — ${p.events} events, ${p.visitors} visitors, ${p.saves} saves`}</title>
						</rect>
						<rect
							className="chart-bar chart-bar-visitors"
							x={i * slot + 1}
							y={ROW_H + 6 + (ROW_H - 6 - vh)}
							width={barW}
							height={vh}
						/>
						{i % labelEvery === 0 && (
							<text className="chart-label" x={i * slot + 1} y={CHART_H - 5}>
								{p.date.slice(5)}
							</text>
						)}
						<rect
							x={i * slot}
							y={0}
							width={slot}
							height={CHART_H - 16}
							fill="transparent"
							style={{ cursor: 'pointer' }}
							onClick={() => onPick(selected === p.date ? '' : p.date)}
						/>
					</g>
				);
			})}
			<text className="chart-row-label" x={0} y={10}>
				events
			</text>
			<text className="chart-row-label" x={0} y={ROW_H + 16}>
				visitors
			</text>
		</svg>
	);
};

const PAGES = ['', 'funnel', 'content', 'sources'] as const;
type PageKey = (typeof PAGES)[number];

const PAGE_NAV: Array<{ slug: PageKey; label: string }> = [
	{ slug: '', label: 'Overview' },
	{ slug: 'funnel', label: 'Funnel' },
	{ slug: 'content', label: 'Content' },
	{ slug: 'sources', label: 'Sources' },
];

const PAGE_GROUPS: Record<PageKey, string[]> = {
	'': ['Audience', 'Growth'],
	funnel: ['Funnel & saves'],
	content: [],
	sources: [],
};

export const AdminRoute = () => {
	useTitle('Admin — synth.kitchen');
	const [location] = useLocation();
	const rawPage = location.split('/')[2] ?? '';
	const page: PageKey = (PAGES as readonly string[]).includes(rawPage)
		? (rawPage as PageKey)
		: '';
	const { loading, user } = useContext(AuthContext);
	const [stats, setStats] = useState<Stats | null>(null);
	const [series, setSeries] = useState<DayPoint[] | null>(null);
	const [range, setRange] = useState(30);
	const [day, setDay] = useState('');
	const [cohort, setCohort] = useState<CohortView | null>(null);
	const [cross, setCross] = useState<CrosstabData | null>(null);
	const [timeline, setTimeline] = useState<TimelineSel | null>(null);
	const [events, setEvents] = useState<TimelineEvent[] | null>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		setTimeline(null);
		setCohort(null);
	}, [page]);

	useEffect(() => {
		if (!timeline || !user?.admin) return;
		const jwt = readJwt();
		if (!jwt) return;
		setEvents(null);
		const qs =
			timeline.kind === 'visitor'
				? `visitor=${encodeURIComponent(timeline.id)}`
				: `patch=${encodeURIComponent(timeline.id)}`;
		void fetch(`${apiBase}/admin/stats/timeline?${qs}`, {
			headers: { Accept: 'application/json', Authorization: `Bearer ${jwt}` },
		})
			.then((res) => {
				if (!res.ok) throw new Error(String(res.status));
				return res.json() as Promise<{ events: TimelineEvent[] }>;
			})
			.then((d) => setEvents(d.events))
			.catch(() => setEvents([]));
	}, [timeline, user?.admin]);

	useEffect(() => {
		if (!user?.admin) return;
		const jwt = readJwt();
		if (!jwt) return;
		const qs = day ? `day=${encodeURIComponent(day)}` : 'window=30d';
		void fetch(`${apiBase}/admin/stats/crosstabs?${qs}`, {
			headers: { Accept: 'application/json', Authorization: `Bearer ${jwt}` },
		})
			.then((res) => {
				if (!res.ok) throw new Error(String(res.status));
				return res.json() as Promise<CrosstabData>;
			})
			.then(setCross)
			.catch(() => setCross(null));
	}, [user?.admin, day]);

	const openCohort = (rowKey: string, windowKey: string) => {
		const meta = STAGE_OF_ROW[rowKey];
		if (!meta) return;
		if (cohort && cohort.stage === meta.stage && cohort.window === windowKey) {
			setCohort(null);
			return;
		}
		const jwt = readJwt();
		if (!jwt) return;
		setCohort({ ...meta, window: windowKey, entries: [], loading: true });
		const qs = day
			? `day=${encodeURIComponent(day)}`
			: `window=${encodeURIComponent(windowKey)}`;
		void fetch(`${apiBase}/admin/stats/cohorts?stage=${meta.stage}&${qs}`, {
			headers: { Accept: 'application/json', Authorization: `Bearer ${jwt}` },
		})
			.then((res) => {
				if (!res.ok) throw new Error(String(res.status));
				return res.json() as Promise<{ cohorts: CohortEntry[] }>;
			})
			.then((body) =>
				setCohort((c) => (c && c.stage === meta.stage && c.window === windowKey ? { ...c, entries: body.cohorts, loading: false } : c))
			)
			.catch(() => setCohort(null));
	};

	useEffect(() => {
		if (!user?.admin) return;
		const jwt = readJwt();
		if (!jwt) {
			setFailed(true);
			return;
		}
		const qs = day ? `?day=${encodeURIComponent(day)}` : '';
		void fetch(`${apiBase}/admin/stats${qs}`, {
			headers: { Accept: 'application/json', Authorization: `Bearer ${jwt}` },
		})
			.then((res) => {
				if (!res.ok) throw new Error(String(res.status));
				return res.json() as Promise<Stats>;
			})
			.then(setStats)
			.catch(() => setFailed(true));
	}, [user?.admin, day]);

	useEffect(() => {
		if (!user?.admin) return;
		const jwt = readJwt();
		if (!jwt) return;
		void fetch(`${apiBase}/admin/stats/series?days=${range}`, {
			headers: { Accept: 'application/json', Authorization: `Bearer ${jwt}` },
		})
			.then((res) => {
				if (!res.ok) throw new Error(String(res.status));
				return res.json() as Promise<{ days: number; series: DayPoint[] }>;
			})
			.then((body) => setSeries(body.series))
			.catch(() => setSeries([]));
	}, [user?.admin, range]);

	if (loading) return null;
	if (!user?.admin) return <Redirect to="/" replace />;
	if (failed) {
		return (
			<main>
				<section>
					<p role="alert">Stats unavailable.</p>
				</section>
			</main>
		);
	}
	if (!stats) return null;

	const periods = stats.periods?.map((p) => p.key) ?? DEFAULT_PERIODS;

	return (
		<main>
			<section className="admin-page">
				<h1>Admin stats</h1>

				<nav className="admin-nav" data-testid="admin-nav">
					{PAGE_NAV.map(({ slug, label }) => (
						<Link
							key={slug}
							href={`/admin${slug ? `/${slug}` : ''}`}
							className={page === slug ? 'on' : ''}
						>
							{label}
						</Link>
					))}
				</nav>

				{day && (
					<p className="admin-day-chip" data-testid="admin-day-chip">
						viewing {day} vs prior day{' '}
						<button type="button" onClick={() => setDay('')}>
							clear
						</button>
					</p>
				)}

				{page === '' && (
					<section className="admin-group" data-testid="admin-chart-panel">
					<h2>
						Activity
						<span className="admin-chart-range">
							{[30, 90].map((r) => (
								<button
									key={r}
									type="button"
									className={r === range ? 'on' : ''}
									onClick={() => setRange(r)}
								>
									{r}d
								</button>
							))}
						</span>
					</h2>
					{series && series.length > 0 ? (
						<DayChart points={series} selected={day || null} onPick={setDay} />
					) : (
						<p className="admin-empty">no events yet</p>
					)}
				</section>
					)}

				{ROW_GROUPS.filter((group) => PAGE_GROUPS[page].includes(group.title)).map((group) => {
					const rows = stats.rows.filter((row) => group.keys.includes(row.key));
					if (rows.length === 0) return null;
					return (
						<section className="admin-group" key={group.title}>
							<h2>{group.title}</h2>
							<div className="admin-stats-scroll">
								<table className="admin-stats-table">
									<thead>
										<tr>
											<th>Metric</th>
											{periods.map((p) => (
												<th key={p} colSpan={2}>
													{stats.periods?.find((x) => x.key === p)?.label ?? p}
												</th>
											))}
										</tr>
										<tr>
											<th aria-hidden="true" />
											{periods.flatMap((p) => [
												<th className="sub" key={`${p}-count`}>
													count
												</th>,
												<th className="sub" key={`${p}-rate`}>
													rate
												</th>,
											])}
										</tr>
									</thead>
									<tbody>
										{rows.map((row) => {
											const cohortable = Boolean(STAGE_OF_ROW[row.key]);
											return (
												<tr
													key={row.key}
													className={cohortable ? 'admin-cohort-row' : undefined}
													data-testid={cohortable ? 'cohort-row' : undefined}
													onClick={
														cohortable
															? () => openCohort(row.key, day || '30d')
															: undefined
													}
												>
													<td>{row.label}</td>
													{periods.flatMap((p) => [
														<td
															key={`${p}-${row.key}-count`}
															onClick={
																cohortable
																	? (ev) => {
																			ev.stopPropagation();
																			openCohort(row.key, p);
																	  }
																	: undefined
															}
														>
															{row.counts[p]}
														</td>,
														<td key={`${p}-${row.key}-rate`} className="rate">
															{fmtRate(row.rates[p])}
														</td>,
													])}
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
							{cohort && group.title === 'Funnel & saves' && (
								<div className="admin-cohort" data-testid="admin-cohort">
									<div className="admin-cohort-head">
										<span>
											Cohort — {cohort.label} · {day ? `day ${day}` : cohort.window}
										</span>
										<button type="button" onClick={() => setCohort(null)}>
											close
										</button>
									</div>
									<p className="admin-cohort-legend">
										flags: ed = editor · gt = save-gate · su = signed up · sv =
										saved a patch · ev = events
									</p>
									{cohort.loading ? (
										<p className="admin-empty">loading…</p>
									) : cohort.entries.length === 0 ? (
										<p className="admin-empty">no visitors in this window</p>
									) : (
										<ul className="admin-cohort-list">
											{cohort.entries.map((e) => (
												<li key={e.visitorId}>
													<button
														type="button"
														className="admin-id-link"
														data-testid="cohort-timeline"
														onClick={() =>
															setTimeline({
																kind: 'visitor',
																id: e.visitorId,
																label: e.email ?? `${e.visitorId.slice(0, 8)}…`,
															})
														}
													>
														<span className="v">
															{e.email ?? `${e.visitorId.slice(0, 8)}…`}
														</span>
													</button>
													<span className="k">
														{e.events} ev · {fmtStamp(e.firstSeen)} →{' '}
														{fmtStamp(e.lastSeen)}
													</span>
													<span className="admin-cohort-flags">
														{(
															[
																['editor', 'ed'],
																['gate', 'gt'],
																['signup', 'su'],
																['saved', 'sv'],
															] as const
														).map(([f, l]) => (
															<i key={f} className={e[f] ? 'on' : ''} title={f}>
																{l}
															</i>
														))}
													</span>
												</li>
											))}
										</ul>
									)}
								</div>
							)}
						</section>
					);
				})}

				{page === '' && (
					<div className="admin-duo">
						<section className="admin-panel">
							<h2>Totals</h2>
						<ul className="admin-tiles admin-tiles-duo admin-tiles-totals">
							<li>
								<span className="v">{stats.totals.users}</span>
								<span className="k">Users</span>
							</li>
							<li>
								<span className="v">{stats.totals.patches}</span>
								<span className="k">Patches</span>
							</li>
							<li>
								<span className="v">{stats.totals.savedStates}</span>
								<span className="k">Saved states</span>
							</li>
							<li className="wide">
								<span className="v">
									~{stats.complexity.avgModules} modules / ~{stats.complexity.avgBytes} B
								</span>
								<span className="k">Complexity</span>
							</li>
						</ul>
					</section>
					<section className="admin-panel">
						<h2>Hygiene</h2>
						<ul className="admin-tiles admin-tiles-duo">
							{Object.entries(stats.hygiene).map(([k, v]) => (
								<li key={k}>
									<span className="v">{v}</span>
									<span className="k">{k}</span>
								</li>
							))}
						</ul>
						</section>
					</div>
				)}

				{page === 'content' && (
					<section className="admin-panel">
						<h2>Top patches (30d)</h2>
						<div className="admin-rank-cols">
							<div>
								<span className="k">views</span>
								<ul className="admin-rank">
									{stats.topPatches.views.slice(0, 5).map((v) => (
										<li key={v.patchId}>
											<span className="v">{v.count}</span>
											<button
												type="button"
												className="admin-id-link"
												onClick={() =>
													setTimeline({
														kind: 'patch',
														id: v.patchId,
														label: v.patchId.slice(0, 8),
													})
												}
											>
												{v.patchId.slice(0, 8)}
											</button>
										</li>
									))}
									{stats.topPatches.views.length === 0 && (
										<li className="empty">
											<span className="k">none yet</span>
										</li>
									)}
								</ul>
							</div>
							<div>
								<span className="k">forks</span>
								<ul className="admin-rank">
									{stats.topPatches.forks.slice(0, 5).map((v) => (
										<li key={v.patchId}>
											<span className="v">{v.count}</span>
											<button
												type="button"
												className="admin-id-link"
												onClick={() =>
													setTimeline({
														kind: 'patch',
														id: v.patchId,
														label: v.patchId.slice(0, 8),
													})
												}
											>
												{v.patchId.slice(0, 8)}
											</button>
										</li>
									))}
									{stats.topPatches.forks.length === 0 && (
										<li className="empty">
											<span className="k">none yet</span>
										</li>
									)}
								</ul>
							</div>
						</div>
					</section>

				)}

				{page === 'sources' && (
					<section className="admin-panel" data-testid="admin-sources">
						<h2>Sources ({day ? `day ${day}` : '30d'})</h2>
						{cross ? (
							<>
								<div className="admin-rank-cols">
									<div>
										<span className="k">referrer → save rate</span>
										<ul className="admin-rank">
											{cross.referrer.map((r) => (
												<li key={r.key}>
													<span className="v">{r.visitors}</span>
													<span className="k">
														{r.key} · {fmtRate(r.saveRate)} save
													</span>
												</li>
											))}
											{cross.referrer.length === 0 && (
												<li className="empty">
													<span className="k">none yet</span>
												</li>
											)}
										</ul>
									</div>
									<div>
										<span className="k">device → editor reach</span>
										<ul className="admin-rank">
											{cross.device.map((d) => (
												<li key={d.key}>
													<span className="v">{d.visitors}</span>
													<span className="k">
														{d.key} · {fmtRate(d.editorRate)} editor
													</span>
												</li>
											))}
											{cross.device.length === 0 && (
												<li className="empty">
													<span className="k">none yet</span>
												</li>
											)}
										</ul>
									</div>
								</div>
								<div className="admin-sublist">
									<span className="k">browser — events</span>
									<ul className="admin-rank">
										{(stats.traffic.browser ?? []).slice(0, 5).map((e) => (
											<li key={e.key}>
												<span className="v">{e.count}</span>
												<span className="k">{e.key}</span>
											</li>
										))}
										{(stats.traffic.browser ?? []).length === 0 && (
											<li className="empty">
												<span className="k">none yet</span>
											</li>
										)}
									</ul>
								</div>
								<div className="admin-sublist">
									<span className="k">
										landing pages — first tracked page per visitor
									</span>
									<ul className="admin-rank">
										{cross.landing.map((l) => (
											<li key={l.page}>
												<span className="v">{l.visitors}</span>
												<span className="k">
													{l.page} · {l.editors} to editor · {l.savers} saved
												</span>
											</li>
										))}
										{cross.landing.length === 0 && (
											<li className="empty">
												<span className="k">none yet</span>
											</li>
										)}
									</ul>
								</div>
								<div className="admin-sublist">
									<span className="k">hour of day (UTC) — events</span>
									<HourHistogram hour={cross.hour} />
								</div>
							</>
						) : (
							<p className="admin-empty">none yet</p>
						)}
					</section>
				)}

				{timeline && (
					<section className="admin-panel" data-testid="admin-timeline">
						<div className="admin-cohort-head">
							<span>
								Timeline — {timeline.kind} {timeline.label}
							</span>
							<button type="button" onClick={() => setTimeline(null)}>
								close
							</button>
						</div>
						{events === null ? (
							<p className="admin-empty">loading…</p>
						) : events.length === 0 ? (
							<p className="admin-empty">
								no events (or excluded as admin traffic)
							</p>
						) : (
							<ul className="admin-timeline">
								{events.map((ev, i) => (
									<li key={`${ev.ts}-${i}`}>
										<span className="v">{fmtStamp(ev.ts)}</span>
										<span className="k">
											{ev.type}
											{ev.meta && typeof ev.meta.page === 'string'
												? ` · ${ev.meta.page}`
												: ''}
											{ev.patchId ? ` · patch ${ev.patchId.slice(0, 8)}` : ''}
										</span>
									</li>
								))}
							</ul>
						)}
					</section>
				)}

			</section>
		</main>
	);
};
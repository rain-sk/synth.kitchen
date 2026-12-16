import { useContext, useEffect, useState } from 'react';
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

const PERIODS = ['24h', '7d', '30d'] as const;

const ROW_GROUPS: Array<{ title: string; keys: string[] }> = [
	{ title: 'Audience', keys: ['unique_visitors', 'active_visitors'] },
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

export const AdminRoute = () => {
	useTitle('Admin — synth.kitchen');
	const { loading, user } = useContext(AuthContext);
	const [stats, setStats] = useState<Stats | null>(null);
	const [failed, setFailed] = useState(false);

	useEffect(() => {
		if (!user?.admin) return;
		const jwt = readJwt();
		if (!jwt) {
			setFailed(true);
			return;
		}
		void fetch(`${apiBase}/admin/stats`, {
			headers: { Accept: 'application/json', Authorization: `Bearer ${jwt}` },
		})
			.then((res) => {
				if (!res.ok) throw new Error(String(res.status));
				return res.json() as Promise<Stats>;
			})
			.then(setStats)
			.catch(() => setFailed(true));
	}, [user?.admin]);

	if (loading) return null;
	if (!user?.admin) {
		return (
			<main>
				<section>
					<p data-testid="admin-denied">Not available for this account.</p>
				</section>
			</main>
		);
	}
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

	return (
		<main>
			<section className="admin-page">
				<h1>Admin stats</h1>
				{ROW_GROUPS.map((group) => {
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
											{PERIODS.map((p) => (
												<th key={p} colSpan={2}>
													{p}
												</th>
											))}
										</tr>
										<tr>
											<th aria-hidden="true" />
											{PERIODS.flatMap((p) => [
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
										{rows.map((row) => (
											<tr key={row.key}>
												<td>{row.label}</td>
												{PERIODS.flatMap((p) => [
													<td key={`${p}-${row.key}-count`}>{row.counts[p]}</td>,
													<td key={`${p}-${row.key}-rate`} className="rate">
														{fmtRate(row.rates[p])}
													</td>,
												])}
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</section>
					);
				})}

				<h2>Totals</h2>
				<ul className="admin-tiles">
					<li>Users: {stats.totals.users}</li>
					<li>Patches: {stats.totals.patches}</li>
					<li>Saved states: {stats.totals.savedStates}</li>
					<li>Complexity: ~{stats.complexity.avgModules} modules / ~{stats.complexity.avgBytes} B</li>
				</ul>

				<h2>Hygiene</h2>
				<ul className="admin-tiles">
					{Object.entries(stats.hygiene).map(([k, v]) => (
						<li key={k}>
							{k}: {v}
						</li>
					))}
				</ul>

				<h2>Top patches (30d)</h2>
				<ul className="admin-tiles">
					{stats.topPatches.views.slice(0, 5).map((v) => (
						<li key={v.patchId}>
							views {v.count}: {v.patchId.slice(0, 8)}
						</li>
					))}
					{stats.topPatches.forks.slice(0, 5).map((v) => (
						<li key={v.patchId}>
							forks {v.count}: {v.patchId.slice(0, 8)}
						</li>
					))}
				</ul>

				<h2>Traffic (30d)</h2>
				{Object.entries(stats.traffic).map(([dim, entries]) => (
					<ul className="admin-tiles" key={dim}>
						{entries.slice(0, 5).map((e) => (
							<li key={e.key}>
								{dim}: {e.key} — {e.count}
							</li>
						))}
					</ul>
				))}
			</section>
		</main>
	);
};
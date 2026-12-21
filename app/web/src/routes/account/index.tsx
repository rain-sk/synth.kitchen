import { useCallback, useContext, useEffect, useState } from 'react';
import { useTitle } from 'react-use';
import { Link, Redirect } from 'wouter';

import { AuthContext } from '../../api/auth/context';
import { Loader } from '../../lib/shared/components/loader';
import { useApi } from '../../lib/patch/api';
import { t } from '../../lang';

import './styles.css';

export const AccountRoute: React.FC = () => {
	useTitle('synth.kitchen | account');
	const { user, loading, deleteUser, logout, setAnalyticsOptOut } =
		useContext(AuthContext);
	const { getPatches } = useApi();

	const [confirmDelete, setConfirmDelete] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [patchCount, setPatchCount] = useState<number | null>(null);
	const [patchesFailed, setPatchesFailed] = useState(false);
	const [reloadKey, setReloadKey] = useState(0);
	const [optOut, setOptOut] = useState(user?.analyticsOptOut ?? false);
	const [savingOptOut, setSavingOptOut] = useState(false);

	useEffect(() => {
		if (user) {
			setOptOut(user.analyticsOptOut);
		}
	}, [user]);

	const onToggleTracking = useCallback(() => {
		if (savingOptOut) {
			return;
		}
		const next = !optOut;
		setOptOut(next);
		setSavingOptOut(true);
		void setAnalyticsOptOut(next).finally(() => setSavingOptOut(false));
	}, [optOut, savingOptOut, setAnalyticsOptOut]);

	useEffect(() => {
		if (!user?.id) {
			return;
		}
		let cancelled = false;
		setPatchCount(null);
		setPatchesFailed(false);
		getPatches({ creatorId: user.id }).then((list) => {
			if (cancelled) {
				return;
			}
			if (list === undefined) {
				setPatchesFailed(true);
				return;
			}
			setPatchCount(list.length);
		});
		return () => {
			cancelled = true;
		};
	}, [getPatches, reloadKey, user]);

	const onSubmitDeleteAccount = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			if (!confirmDelete || deleting) {
				return;
			}
			setDeleting(true);
			await deleteUser();
			setDeleting(false);
		},
		[confirmDelete, deleting, deleteUser],
	);

	if (loading) {
		return <Loader />;
	}
	if (!user) {
		return <Redirect to="/login" />;
	}

	return (
		<main>
			<section className="account-page">
				<h1>{t('account.title')}</h1>

				<section className="account-panel">
					<h2>{t('account.identity')}</h2>
					<dl className="account-identity">
						<div>
							<dt>{t('account.email')}</dt>
							<dd id="account-email" className="account-email">
								{user.email}
							</dd>
						</div>
						<div>
							<dt>{t('account.status')}</dt>
							<dd
								id="account-status"
								className={`account-pill${user.verified ? ' is-verified' : ''}`}
							>
								{user.verified ? t('account.verified') : t('account.notVerified')}
							</dd>
						</div>
					</dl>
				</section>

				<section className="account-panel">
					<h2>{t('account.activity')}</h2>
					{patchesFailed ? (
						<div className="account-state" role="alert">
							<p>{t('account.loadFailed')}</p>
							<button
								type="button"
								className="account-btn"
								onClick={() => setReloadKey((key) => key + 1)}
							>
								{t('account.retry')}
							</button>
						</div>
					) : patchCount === null ? (
						<p className="account-loading" aria-hidden={true}>
							—
						</p>
					) : patchCount === 0 ? (
						<div className="account-state">
							<p>{t('account.noPatches')}</p>
							<p className="account-hint">{t('account.noPatchesHint')}</p>
							<Link className="account-btn" to="/patch/new">
								{t('account.newPatch')}
							</Link>
						</div>
					) : (
						<ul className="account-tiles">
							<li>
								<span id="account-patch-count" className="v">
									{patchCount}
								</span>
								<span className="k">
									{patchCount === 1 ? t('account.patch') : t('account.patches')}
								</span>
							</li>
						</ul>
					)}
					<div className="account-actions">
						<Link className="account-btn" to="/dashboard">
							{t('account.openDashboard')}
						</Link>
					</div>
				</section>

				<section className="account-panel">
					<h2>{t('account.session')}</h2>
					<button id="account-signout" type="button" className="account-btn" onClick={logout}>
						{t('account.signOut')}
					</button>
				</section>

				<section className="account-panel">
					<h2>{t('account.privacy')}</h2>
					<label className="account-tracking">
						<input
							id="tracking-toggle"
							type="checkbox"
							checked={optOut}
							disabled={savingOptOut}
							onChange={onToggleTracking}
						/>
						<span>{t('account.trackingToggle')}</span>
					</label>
					<p className="account-hint">{t('account.trackingHint')}</p>
					<div className="account-actions">
						<Link className="account-btn" to="/datenschutz">
							{t('account.trackingPolicy')}
						</Link>
					</div>
				</section>

				<section className="account-panel account-danger">
					<h2>{t('account.danger')}</h2>
					{confirmDelete ? (
						<form onSubmit={onSubmitDeleteAccount}>
							<p className="account-danger-copy">{t('account.deleteConfirm')}</p>
							<p className="account-hint">{t('account.deleteHint')}</p>
							<div className="account-actions">
								<button
									id="confirm-delete"
									type="submit"
									className="account-btn is-danger-fill"
									disabled={deleting}
								>
									{deleting ? t('account.deleting') : t('account.confirmDelete')}
								</button>
								<button
									id="cancel-delete"
									type="button"
									className="account-btn"
									onClick={() => setConfirmDelete(false)}
								>
									{t('account.cancelDelete')}
								</button>
							</div>
						</form>
					) : (
						<>
							<p className="account-hint">{t('account.deleteHint')}</p>
							<button
								id="delete"
								type="button"
								className="account-btn is-danger"
								onClick={() => setConfirmDelete(true)}
							>
								{t('account.delete')}
							</button>
						</>
					)}
				</section>
			</section>
		</main>
	);
};
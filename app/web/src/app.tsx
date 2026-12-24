import React, { lazy, Suspense, useEffect, useRef } from 'react';
import { Redirect, Route, Switch, useRoute, useLocation } from 'wouter';

import { AccountRoute } from './routes/account';
import { DashboardRoute } from './routes/dashboard';
import { IndexRoute } from './routes/index';
import { LoginRoute } from './routes/login';
import { LogoutRoute } from './routes/logout';
import { AboutRoute, DatenschutzRoute, ImpressumRoute, PrivacyRoute } from './routes/legal';
import { Nav } from './lib/shared/components/nav';
import { AuthModal } from './lib/shared/components/auth-modal';
import { crashHooksEnabled, crashKind } from './crash-hooks';
import { track, trackSessionStart } from './lib/analytics';
import {
	ErrorBoundary,
	ThrowOnPurpose,
} from './lib/shared/components/error-boundary';
import { ToastsProvider } from './lib/shared/components/toasts';
// import { LearnRoute } from './routes/learn';

const AdminRoute = lazy(() =>
	import('./routes/admin').then((m) => ({ default: m.AdminRoute })),
);
const PatchRoute = lazy(() =>
	import('./routes/patch').then((m) => ({ default: m.PatchRoute })),
);

const RedirectToPatch = () => {
	const [match, params] = useRoute('/p/:slug');
	return match ? (
		<Redirect to={`/patch/${params.slug}`} replace />
	) : (
		<Redirect to="/patch/new" replace />
	);
};

const AnalyticsBeats = () => {
	const [location] = useLocation();
	const lastPath = useRef<string | undefined>(undefined);

	useEffect(() => {
		trackSessionStart();
	}, []);

	useEffect(() => {
		const pathname = location.split('?')[0];
		if (lastPath.current === pathname) return;
		lastPath.current = pathname;
		track('page_view');
	}, [location]);

	return null;
};

export const SynthKitchen: React.FC = () => {
	return (
		<ToastsProvider>
			<AnalyticsBeats />
			<Nav />
			<ErrorBoundary region="app">
				{crashHooksEnabled && crashKind() === 'app' ? (
					<ThrowOnPurpose />
				) : (
					<Suspense fallback={null}>
						<Switch>
						<Route path="/" component={IndexRoute} />
						<Route path="/dashboard" component={DashboardRoute} />
						<Route path="/admin" component={AdminRoute} />
						<Route path="/admin/:page" component={AdminRoute} />

						<Route path="/beta" component={RedirectToPatch} />
						<Route path="/p" component={RedirectToPatch} />
						<Route path="/p/:slug" component={RedirectToPatch} />
						<Route path="/patch" component={RedirectToPatch} />
						<Route path="/patch/:slug" component={PatchRoute} />

						{/* <Route path="/learn" component={LearnRoute} /> */}

						<Route path="/account" component={AccountRoute} />
						<Route path="/login" component={LoginRoute} />
						<Route path="/register" component={() => <Redirect to="/login" replace />} />
						<Route path="/logout" component={LogoutRoute} />
						<Route path="/impressum" component={ImpressumRoute} />
						<Route path="/privacy" component={PrivacyRoute} />
						<Route path="/datenschutz" component={DatenschutzRoute} />
						<Route path="/about" component={AboutRoute} />
						</Switch>
					</Suspense>
				)}
			</ErrorBoundary>
			<ErrorBoundary region="auth">
				<AuthModal />
			</ErrorBoundary>
		</ToastsProvider>
	);
};

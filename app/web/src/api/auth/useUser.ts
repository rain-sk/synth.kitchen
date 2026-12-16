import { useEffect, useRef, useState } from 'react';
import { AdminUser, UserInfoAuthenticated } from 'synth.kitchen-shared';

import { apiBase } from '../uri';

export const useUser = (jwt?: string) => {
	const [loading, setLoading] = useState(jwt !== undefined);
	const [user, setUser] = useState<
		UserInfoAuthenticated | AdminUser | undefined
	>();

	const inFlight = useRef(false);
	useEffect(() => {
		if (!jwt || user || inFlight.current) {
			return;
		}
		inFlight.current = true;
		(async () => {
			try {
				setLoading(true);
				const headers = {
					authorization: `Bearer ${jwt}`,
					Accept: 'application/json',
				};
				let res = await fetch(`${apiBase}/auth/user`, { headers });
				if (res.status === 304) {
					res = await fetch(`${apiBase}/auth/user`, {
						headers,
						cache: 'no-store',
					});
				}
				if (!res.ok) {
					if (res.status === 401) {
						setUser(undefined);
					}
					return;
				}
				const response = (await res.json()) as {
					user?: UserInfoAuthenticated;
				};
				if (response.user) {
					setUser(response.user);
				}
			} catch (_) {
			} finally {
				inFlight.current = false;
				setLoading(false);
			}
		})();
	}, [jwt, user]);

	useEffect(() => {
		if (jwt === undefined) {
			setUser(undefined);
		}
	}, [jwt]);

	const timeoutRef = useRef<any>(undefined);
	useEffect(() => {
		if (loading) {
			if (!jwt) {
				timeoutRef.current = setTimeout(() => {
					setLoading(false);
				}, 100);
			} else if (timeoutRef.current !== undefined) {
				clearTimeout(timeoutRef.current);
			}
		}
	}, [jwt, loading]);

	return { user, loading };
};

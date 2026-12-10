import { useEffect, useRef, useState } from 'react';
import { AdminUser, UserInfoAuthenticated } from 'synth.kitchen-shared';

import { apiBase } from '../uri';

export const useUser = (jwt?: string) => {
	const [loading, setLoading] = useState(jwt !== undefined);
	const [user, setUser] = useState<
		UserInfoAuthenticated | AdminUser | undefined
	>();

	const blockingRef = useRef(false);
	useEffect(() => {
		let cancelled = false;
		(async () => {
			if (jwt && !user && !blockingRef.current) {
				try {
					blockingRef.current = true;
					setLoading(blockingRef.current);

					const user = await fetch(`${apiBase}/auth/user`, {
						headers: {
							authorization: `Bearer ${jwt}`,
							Accept: 'application/json',
						},
					})
						.then((res) => res.json())
						.then((response) => response.user as UserInfoAuthenticated);
					if (!cancelled) {
						setUser(user);
					}
				} catch (_) {
					if (!cancelled) {
						setUser(undefined);
					}
				} finally {
					blockingRef.current = false;
					setLoading(blockingRef.current);
				}
			}
		})();
		return () => {
			cancelled = true;
		};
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

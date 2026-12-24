import { useLocalStorage } from 'react-use';
import { useCallback, useEffect, useRef } from 'react';
import { navigate } from 'wouter/use-browser-location';

import { fetchWithJwt } from '../../lib/shared/utils';
import { apiBase } from '../uri';

export const useJwt = () => {
	const syncing = useRef(false);
	const [jwt, setJwt, removeJwt] = useLocalStorage<string | undefined>('jwt', undefined);

	const logout = useCallback(() => {
		removeJwt();
		navigate('/login');
	}, [removeJwt]);

	const sync = useCallback(async () => {
		if (jwt !== undefined) {
			syncing.current = true;
			try {
				const response = await fetchWithJwt(`${apiBase}/token/refresh`);
				if (response.status === 401) {
					removeJwt();
					return;
				}
				if (response.ok) {
					const body = (await response.json().catch(
						() => undefined,
					)) as { jwt?: string } | undefined;
					if (body?.jwt && typeof body.jwt === 'string') {
						setJwt(body.jwt);
					}
				}
			} catch (error) {
				console.error(error);
			} finally {
				syncing.current = false;
			}
		}
	}, [jwt, setJwt, removeJwt]);

	const checkToken = useCallback(async () => {
		if (!syncing.current && jwt) {
			try {
				const response = await fetchWithJwt(`${apiBase}/token`);
				if (!syncing.current && response.status !== 200) {
					await sync();
				}
			} catch (error) {
				console.error(error);
			}
		}
	}, [jwt, sync]);

	useEffect(() => {
		checkToken();
	}, [checkToken]);

	return { checkToken, jwt, setJwt, logout };
};

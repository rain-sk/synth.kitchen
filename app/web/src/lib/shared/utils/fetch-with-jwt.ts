export const fetchWithJwt = async (
	path: string,
	init: RequestInit = { headers: { Accept: 'application/json' } },
): Promise<Response> => {
	const localJwt = localStorage.getItem('jwt')?.slice(1, -1);

	const headers: Record<string, string> =
		'headers' in init && init.headers
			? { ...(init.headers as Record<string, string>) }
			: {};
	if (localJwt) {
		headers.authorization = `Bearer ${localJwt}`;
	}

	return await fetch(path, {
		...init,
		headers,
	});
};

import {
	ANALYTICS_VISITOR_ID_V4,
	AnalyticsEventType,
	AnalyticsMetaKey,
} from 'synth.kitchen-shared';

import { apiBase } from '../../api/uri';

const VISITOR_KEY = 'synth.kitchen:visitor';
const SESSION_KEY = 'synth.kitchen:session';
const OPTOUT_KEY = 'synth.kitchen:tracking-optout';
const JWT_KEY = 'jwt';
const META_VALUE_MAX = 200;

export const isTrackingOptOut = (): boolean => {
	try {
		return localStorage.getItem(OPTOUT_KEY) === 'true';
	} catch {
		return false;
	}
};

export const setTrackingOptOut = (value: boolean): void => {
	try {
		if (value) {
			if (localStorage.getItem(OPTOUT_KEY) === 'true') {
				return;
			}
			localStorage.setItem(OPTOUT_KEY, 'true');
			localStorage.setItem(VISITOR_KEY, crypto.randomUUID());
		} else {
			localStorage.removeItem(OPTOUT_KEY);
		}
	} catch {
	}
};

export const getVisitorId = (): string => {
	try {
		const existing = localStorage.getItem(VISITOR_KEY);
		if (existing && ANALYTICS_VISITOR_ID_V4.test(existing)) {
			return existing;
		}
		const minted = crypto.randomUUID();
		localStorage.setItem(VISITOR_KEY, minted);
		return minted;
	} catch {
		return '';
	}
};

export const clearVisitorId = (): void => {
	try {
		localStorage.removeItem(VISITOR_KEY);
	} catch {
	}
};

export const isAuthenticated = (): boolean => {
	try {
		return localStorage.getItem(JWT_KEY) !== null;
	} catch {
		return false;
	}
};

const readJwt = (): string | undefined => {
	try {
		const raw = localStorage.getItem(JWT_KEY);
		if (!raw) return undefined;
		const parsed: unknown = JSON.parse(raw);
		return typeof parsed === 'string' && parsed.length > 0 ? parsed : undefined;
	} catch {
		return undefined;
	}
};

const classifyDevice = (ua: string): string =>
	/Mobi|Android|iPhone|iPad|iPod/i.test(ua) ? 'mobile' : 'desktop';

const classifyBrowser = (ua: string): string => {
	if (/Edg\//.test(ua)) return 'edge';
	if (/OPR\//.test(ua)) return 'opera';
	if (/Firefox\//.test(ua)) return 'firefox';
	if (/Chrome\//.test(ua)) return 'chrome';
	if (/Safari\//.test(ua)) return 'safari';
	return 'other';
};

let cachedClassification: { device: string; browser: string } | undefined;
const classify = () => {
	if (!cachedClassification) {
		const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
		cachedClassification = { device: classifyDevice(ua), browser: classifyBrowser(ua) };
	}
	return cachedClassification;
};

const referrerOrigin = (): string => {
	try {
		if (!document.referrer) return '';
		const origin = new URL(document.referrer).origin;
		return origin === window.location.origin ? '' : origin.slice(0, META_VALUE_MAX);
	} catch {
		return '';
	}
};

const buildMeta = (): Partial<Record<AnalyticsMetaKey, string>> => ({
	page: window.location.pathname.slice(0, META_VALUE_MAX),
	referrer: referrerOrigin(),
	...classify(),
});

let beatQueue: Promise<unknown> = Promise.resolve();

const sendBeat = (url: string, init: Record<string, unknown>): void => {
	beatQueue = beatQueue.then(async () => {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 5000);
		try {
			await fetch(url, { ...init, keepalive: true, signal: controller.signal });
		} catch {
		} finally {
			clearTimeout(timer);
		}
	});
};

export const track = (type: AnalyticsEventType, patchId?: string): void => {
	try {
		if (isTrackingOptOut()) return;

		const visitorId = getVisitorId();
		if (!visitorId) return;

		const body: Record<string, unknown> = { visitorId, type, meta: buildMeta() };
		if (patchId) body.patchId = patchId;

		const headers: Record<string, string> = { 'Content-Type': 'application/json' };
		const jwt = readJwt();
		if (jwt) headers.Authorization = `Bearer ${jwt}`;

		sendBeat(`${apiBase}/beat`, {
			method: 'post',
			headers,
			body: JSON.stringify(body),
		});
	} catch {
	}
};

export const trackSessionStart = (): void => {
	try {
		if (sessionStorage.getItem(SESSION_KEY)) return;
		sessionStorage.setItem(SESSION_KEY, '1');
	} catch {
	}
	track('session_start');
};
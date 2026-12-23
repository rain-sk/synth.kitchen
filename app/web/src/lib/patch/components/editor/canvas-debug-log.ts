type Entry = {
	t: number;
	type: string;
	data?: Record<string, unknown>;
};

const CAP = 3000;

let entries: Entry[] = [];
let installed = false;

const push = (type: string, data?: Record<string, unknown>) => {
	entries.push({ t: Math.round(performance.now()), type, data });
	if (entries.length > CAP) {
		entries.splice(0, entries.length - CAP);
	}
	console.log(`[canvas] ${type}`, data ?? '');
};

const scrollState = () => {
	const el = document.getElementById('patch');
	if (!el) return null;
	return {
		top: Math.round(el.scrollTop),
		left: Math.round(el.scrollLeft),
		maxTop: Math.round(el.scrollHeight - el.clientHeight),
		maxLeft: Math.round(el.scrollWidth - el.clientWidth),
	};
};

const describe = (target: EventTarget | null) => {
	const el = target as HTMLElement | null;
	if (!el || !el.tagName) return String(target);
	const module = el.closest ? el.closest('.module') : null;
	return (
		el.tagName.toLowerCase() +
		(el.id ? `#${el.id}` : '') +
		(module ? ' (module)' : '')
	);
};

const shouldInstall = () =>
	location.hostname.includes('staging') ||
	location.hostname === 'localhost' ||
	location.hostname === '127.0.0.1' ||
	new URLSearchParams(location.search).has('canvasDebug');

export const logCanvas = (type: string, data?: Record<string, unknown>) =>
	push(type, data);

export const installCanvasDebugLog = () => {
	if (installed || !shouldInstall()) return;
	installed = true;

	let drag: { x: number; y: number; target: string } | null = null;

	window.addEventListener(
		'wheel',
		(e) =>
			push('wheel', {
				dx: e.deltaX,
				dy: e.deltaY,
				mode: e.deltaMode,
				target: describe(e.target),
				...scrollState(),
			}),
		{ capture: true, passive: true },
	);

	window.addEventListener(
		'scroll',
		(e) => {
			const target = e.target as HTMLElement | null;
			if (target && target.id === 'patch') {
				push('scroll', scrollState() ?? undefined);
			}
		},
		{ capture: true, passive: true },
	);

	window.addEventListener(
		'pointerdown',
		(e) => {
			const target = describe(e.target);
			drag = { x: e.clientX, y: e.clientY, target };
			push('pointerdown', {
				button: e.button,
				target,
				...scrollState(),
			});
		},
		{ capture: true },
	);

	const endDrag = (type: 'pointerup' | 'pointercancel') =>
		window.addEventListener(type, (e) => {
			if (!drag) return;
			const pointer = e as PointerEvent;
			push(type, {
				from: drag.target,
				dx: pointer.clientX - drag.x,
				dy: pointer.clientY - drag.y,
				...scrollState(),
			});
			drag = null;
		});
	endDrag('pointerup');
	endDrag('pointercancel');

	window.addEventListener(
		'keydown',
		(e) => {
			if (
				[
					'ArrowUp',
					'ArrowDown',
					'ArrowLeft',
					'ArrowRight',
					'PageUp',
					'PageDown',
					'Home',
					'End',
					' ',
				].includes(e.key)
			) {
				push('keydown', { key: e.key, ...scrollState() });
			}
		},
		{ capture: true },
	);

	window.addEventListener('resize', () =>
		push('resize', {
			w: window.innerWidth,
			h: window.innerHeight,
			dpr: window.devicePixelRatio,
			...scrollState(),
		}),
	);

	(window as unknown as Record<string, unknown>).__canvasLog = {
		dump: () => JSON.stringify(entries, null, 1),
		clear: () => {
			entries = [];
		},
		get size() {
			return entries.length;
		},
	};

	push('installed', {
		viewport: { w: window.innerWidth, h: window.innerHeight },
		dpr: window.devicePixelRatio,
		history: location.pathname + location.search,
	});
};
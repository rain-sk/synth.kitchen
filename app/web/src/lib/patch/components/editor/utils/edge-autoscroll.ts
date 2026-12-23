// Edge auto-scroll shared by marquee and module drags: while a drag is held
// and the mouse sits near a viewport edge, the world scrolls that way (both
// axes near a corner). Speed ramps up from a slow floor on a fixed tick so a
// stray hold near an edge crawls instead of flying; leaving the zone decays
// it back to zero. onStep receives the exact deltas applied to the scroller
// so the caller can carry content (selection end / dragged positions) along.
export type EdgeAutoScroll = {
	start: () => void;
	stop: () => void;
};

export type EdgeAutoScrollHandlers = {
	getContainer: () => HTMLElement | null;
	getMouse: () => { x: number; y: number } | null;
	onStep: (dx: number, dy: number) => void;
};

const EDGE_ZONE = 90;
const TICK_MS = 30;
const SPEED_FLOOR = 2;
const SPEED_MAX = 20;
const SPEED_DECAY = 6;

export const createEdgeAutoScroll = (
	handlers: EdgeAutoScrollHandlers,
): EdgeAutoScroll => {
	let timer: ReturnType<typeof setInterval> | undefined;
	let speed = { x: 0, y: 0 };

	const axis = (pos: number, size: number) => {
		const dLeft = pos;
		const dRight = size - pos;
		const nearest = Math.min(dLeft, dRight);
		if (nearest >= EDGE_ZONE) {
			return { intensity: 0, dir: 0 };
		}
		const intensity = Math.min(
			1,
			(EDGE_ZONE - nearest) / EDGE_ZONE,
		);
		return { intensity, dir: dLeft <= dRight ? -1 : 1 };
	};

	const ramp = (current: number, intensity: number, dir: number) => {
		if (intensity <= 0) {
			return Math.max(0, current - SPEED_DECAY);
		}
		const magnitude = Math.min(
			SPEED_MAX,
			Math.max(Math.abs(current), SPEED_FLOOR) + intensity,
		);
		return dir * magnitude;
	};

	const tick = () => {
		const container = handlers.getContainer();
		const mouse = handlers.getMouse();
		if (!container || !mouse) {
			return;
		}
		const rect = container.getBoundingClientRect();
		const ix = axis(mouse.x - rect.x, rect.width);
		const iy = axis(mouse.y - rect.y, rect.height);

		const next = {
			x: ramp(speed.x, ix.intensity, ix.dir),
			y: ramp(speed.y, iy.intensity, iy.dir),
		};
		speed = next;

		if (next.x !== 0) {
			container.scrollLeft += next.x;
		}
		if (next.y !== 0) {
			container.scrollTop += next.y;
		}
		handlers.onStep(next.x, next.y);
	};

	return {
		start: () => {
			if (timer) {
				return;
			}
			speed = { x: 0, y: 0 };
			timer = setInterval(tick, TICK_MS);
		},
		stop: () => {
			if (timer) {
				clearInterval(timer);
				timer = undefined;
			}
			speed = { x: 0, y: 0 };
		},
	};
};

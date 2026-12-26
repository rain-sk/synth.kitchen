
export type Edge = "top" | "bottom" | "left" | "right";

export function growthNeeded(s: {
	scrollTop: number;
	scrollLeft: number;
	clientWidth: number;
	clientHeight: number;
	scrollWidth: number;
	scrollHeight: number;
}): {
	growUp: boolean;
	growLeft: boolean;
	growDown: boolean;
	growRight: boolean;
} {
	return {
		growUp: s.scrollTop < s.clientHeight,
		growLeft: s.scrollLeft < s.clientWidth,
		growDown:
			s.scrollHeight - s.scrollTop - s.clientHeight < s.clientHeight,
		growRight:
			s.scrollWidth - s.scrollLeft - s.clientWidth < s.clientWidth,
	};
}

export type MachineHooks = {
	onGeometry?: (g: {
		marginTop: number;
		marginLeft: number;
		spacerW: number;
		spacerH: number;
	}) => void;
};

export type MachineDeps = {
	container: HTMLElement;
	world: HTMLElement;
	spacer: HTMLElement;
	floorMarginX: number;
	floorMarginY: number;
	floorSpacerX: number;
	floorSpacerY: number;
	reclaimMs?: number;
};

type Extra = Record<Edge, number>;

export class CanvasScrollMachine {
	private readonly container: HTMLElement;
	private readonly world: HTMLElement;
	private readonly spacer: HTMLElement;
	private floors: { mx: number; my: number; sx: number; sy: number };
	private readonly reclaimMs: number;
	private readonly hooks: MachineHooks;

	private extra: Extra = { top: 0, bottom: 0, left: 0, right: 0 };

	private mintRaf = 0;
	private shrinkRunning = false;

	private reclaimTimer = 0;
	private reclaimFailures = 0;
	reclaimDisabled = false;
	private busy = false;

	constructor(deps: MachineDeps, hooks: MachineHooks = {}) {
		this.container = deps.container;
		this.world = deps.world;
		this.spacer = deps.spacer;
		this.floors = {
			mx: deps.floorMarginX,
			my: deps.floorMarginY,
			sx: deps.floorSpacerX,
			sy: deps.floorSpacerY,
		};
		this.reclaimMs = deps.reclaimMs ?? 5000;
		this.hooks = hooks;
		this.applyWorld();
	}

	destroy(): void {
		if (this.mintRaf) cancelAnimationFrame(this.mintRaf);
		window.clearTimeout(this.reclaimTimer);
		this.mintRaf = 0;
	}

	panDirect(dx: number, dy: number): void {
		const c = this.container;
		c.scrollTop += dy;
		c.scrollLeft += dx;
	}

	scroll(): void {
		window.clearTimeout(this.reclaimTimer);
		this.reclaimTimer = window.setTimeout(() => this.settle(), this.reclaimMs);
		this.scheduleMint();
	}

	private scheduleMint(): void {
		if (this.mintRaf) return;
		this.mintRaf = requestAnimationFrame(() => {
			this.mintRaf = 0;
			this.mintFrame();
		});
	}

	private mintFrame(): void {
		if (this.shrinkRunning) return;
		const c = this.container;
		const grown = this.proximityGrowth();
		if (!grown.any) return;
		if (grown.top) {
			this.extra.top += grown.top;
			this.applyWorld();
			void c.scrollHeight;
			const want = c.scrollTop + grown.top;
			c.scrollTop = want;
			if (Math.abs(c.scrollTop - want) > 1) {
				this.extra.top -= grown.top;
				this.applyWorld();
					}
		}
		if (grown.left) {
			this.extra.left += grown.left;
			this.applyWorld();
			void c.scrollWidth;
			const want = c.scrollLeft + grown.left;
			c.scrollLeft = want;
			if (Math.abs(c.scrollLeft - want) > 1) {
				this.extra.left -= grown.left;
				this.applyWorld();
					}
		}
		if (grown.bottom) this.extra.bottom += grown.bottom;
		if (grown.right) this.extra.right += grown.right;
		if (grown.any) {
			this.applyWorld();
			}
	}

	private proximityGrowth(): {
		top: number;
		bottom: number;
		left: number;
		right: number;
		any: boolean;
	} {
		const c = this.container;
		const g = growthNeeded({
			scrollTop: c.scrollTop,
			scrollLeft: c.scrollLeft,
			clientWidth: c.clientWidth,
			clientHeight: c.clientHeight,
			scrollWidth: c.scrollWidth,
			scrollHeight: c.scrollHeight,
		});
		const top = g.growUp ? c.clientHeight : 0;
		const bottom = g.growDown ? c.clientHeight : 0;
		const left = g.growLeft ? c.clientWidth : 0;
		const right = g.growRight ? c.clientWidth : 0;
		return {
			top,
			bottom,
			left,
			right,
			any: Boolean(top || bottom || left || right),
		};
	}

	setBusy(b: boolean): void {
		this.busy = b;
	}

	resetExtra(): void {
		this.extra = { top: 0, bottom: 0, left: 0, right: 0 };
		this.applyWorld();
	}

	setFloors(f: {
		mx: number;
		my: number;
		sx: number;
		sy: number;
	}): void {
		this.floors.mx = f.mx;
		this.floors.my = f.my;
		this.floors.sx = f.sx;
		this.floors.sy = f.sy;
		this.applyWorld();
	}

	private settle(): void {
		if (this.reclaimDisabled) return;
		if (this.busy) {
			this.reclaimTimer = window.setTimeout(() => this.settle(), 250);
			return;
		}
		const c = this.container;
		const stillTop = c.scrollTop;
		const stillLeft = c.scrollLeft;
		const still = (frame: number) => {
			if (c.scrollTop !== stillTop || c.scrollLeft !== stillLeft) {
				this.reclaimTimer = window.setTimeout(
					() => this.settle(),
					250,
				);
				return;
			}
			if (frame === 0) {
				requestAnimationFrame(() => still(1));
				return;
			}
			this.shrinkFrame();
		};
		requestAnimationFrame(() => still(0));
	}

	private shrinkFrame(): void {
		const c = this.container;
		if (this.shrinkRunning) return;
		const extra = this.extra;
		if (!extra.top && !extra.bottom && !extra.left && !extra.right) return;
		this.shrinkRunning = true;

		const ml = parseFloat(this.world.style.marginLeft) || 0;
		const mt = parseFloat(this.world.style.marginTop) || 0;
		const contentRight = c.scrollWidth - this.spacer.offsetWidth;
		const contentBottom = c.scrollHeight - this.spacer.offsetHeight;
		const dropped = {
			top: c.scrollTop > mt ? extra.top : 0,
			bottom:
				c.scrollTop + c.clientHeight < contentBottom - c.clientHeight
					? extra.bottom
					: 0,
			left: c.scrollLeft > ml ? extra.left : 0,
			right:
				c.scrollLeft + c.clientWidth < contentRight - c.clientWidth
					? extra.right
					: 0,
		};
		if (!dropped.top && !dropped.bottom && !dropped.left && !dropped.right) {
			this.shrinkRunning = false;
			return;
		}
		const base = {
			top: c.scrollTop,
			left: c.scrollLeft,
		};
		const next = {
			top: Math.max(0, base.top - dropped.top),
			left: Math.max(0, base.left - dropped.left),
		};
		const extraBefore = { ...this.extra };
		this.extra = {
			top: Math.max(0, extra.top - dropped.top),
			bottom: Math.max(0, extra.bottom - dropped.bottom),
			left: Math.max(0, extra.left - dropped.left),
			right: Math.max(0, extra.right - dropped.right),
		};
		this.applyWorld();
		void c.scrollHeight;
		c.scrollTop = next.top;
		c.scrollLeft = next.left;
		requestAnimationFrame(() => {
			this.shrinkRunning = false;
			const reverted =
				Math.abs(c.scrollTop - next.top) > 16 ||
				Math.abs(c.scrollLeft - next.left) > 16;
			if (!reverted) return;
			this.extra = extraBefore;
			this.applyWorld();
			c.scrollTop = base.top;
			c.scrollLeft = base.left;
			this.reclaimFailures += 1;
			if (this.reclaimFailures >= 3) {
				this.reclaimDisabled = true;
				return;
			}
			this.reclaimTimer = window.setTimeout(
				() => this.settle(),
				250,
			);
		});
	}

	private applyWorld(): void {
		const top = this.floors.my + this.extra.top;
		const left = this.floors.mx + this.extra.left;
		this.world.style.marginTop = `${top}px`;
		this.world.style.marginLeft = `${left}px`;
		this.spacer.style.height = `${this.floors.sy + this.extra.bottom}px`;
		this.spacer.style.width = `${this.floors.sx + this.extra.right}px`;
		this.hooks.onGeometry?.({
			marginTop: top,
			marginLeft: left,
			spacerW: this.floors.sx + this.extra.right,
			spacerH: this.floors.sy + this.extra.bottom,
		});
	}

	getExtra(): Extra {
		return { ...this.extra };
	}
}
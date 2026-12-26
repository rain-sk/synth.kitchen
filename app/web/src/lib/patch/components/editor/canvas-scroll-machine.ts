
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
		bankTop: number;
		bankLeft: number;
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
	private bank: { top: number; left: number } = { top: 0, left: 0 };

	private mintRaf = 0;
	private shrinkRunning = false;

	private reclaimTimer = 0;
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
		const grown = this.proximityGrowth();
		if (!grown.any) return;
		this.extra.top += grown.top;
		this.extra.left += grown.left;
		this.extra.bottom += grown.bottom;
		this.extra.right += grown.right;
		this.bank.top += grown.top;
		this.bank.left += grown.left;
		this.applyWorld();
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
			scrollTop: c.scrollTop + this.bank.top,
			scrollLeft: c.scrollLeft + this.bank.left,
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
		this.bank = { top: 0, left: 0 };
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
			if (this.bank.top || this.bank.left) {
				this.releaseFrame();
				return;
			}
			this.shrinkFrame();
		};
		requestAnimationFrame(() => still(0));
	}

	private releaseFrame(): void {
		const c = this.container;
		const base = { top: c.scrollTop, left: c.scrollLeft };
		const want = {
			top: base.top + this.bank.top,
			left: base.left + this.bank.left,
		};
		const bankBefore = { ...this.bank };
		this.bank = { top: 0, left: 0 };
		c.scrollTop = want.top;
		c.scrollLeft = want.left;
		this.applyWorld();
		requestAnimationFrame(() => {
			const reverted =
				Math.abs(c.scrollTop - want.top) > 1 ||
				Math.abs(c.scrollLeft - want.left) > 1;
			if (reverted) {
				this.bank = bankBefore;
				c.scrollTop = base.top;
				c.scrollLeft = base.left;
				this.applyWorld();
				this.reclaimTimer = window.setTimeout(
					() => this.settle(),
					250,
				);
				return;
			}
			this.shrinkFrame();
		});
	}

	private shrinkFrame(): void {
		const c = this.container;
		if (this.shrinkRunning) return;
		const extra = this.extra;
		if (!extra.bottom && !extra.right) return;
		this.shrinkRunning = true;

		const contentRight = c.scrollWidth - this.spacer.offsetWidth;
		const contentBottom = c.scrollHeight - this.spacer.offsetHeight;
		const droppedBottom =
			c.scrollTop + c.clientHeight < contentBottom - c.clientHeight
				? extra.bottom
				: 0;
		const droppedRight =
			c.scrollLeft + c.clientWidth < contentRight - c.clientWidth
				? extra.right
				: 0;
		if (!droppedBottom && !droppedRight) {
			this.shrinkRunning = false;
			return;
		}
		this.extra = {
			...this.extra,
			bottom: Math.max(0, extra.bottom - droppedBottom),
			right: Math.max(0, extra.right - droppedRight),
		};
		this.applyWorld();
		void c.scrollHeight;
		requestAnimationFrame(() => {
			this.shrinkRunning = false;
		});
	}

	private applyWorld(): void {
		const top = this.floors.my + this.extra.top;
		const left = this.floors.mx + this.extra.left;
		this.world.style.marginTop = `${top}px`;
		this.world.style.marginLeft = `${left}px`;
		this.spacer.style.height = `${this.floors.sy + this.extra.bottom}px`;
		this.spacer.style.width = `${this.floors.sx + this.extra.right}px`;
		this.world.style.transform =
			this.bank.top || this.bank.left
				? `translate(${-this.bank.left}px, ${-this.bank.top}px)`
				: "";
		this.hooks.onGeometry?.({
			marginTop: top,
			marginLeft: left,
			spacerW: this.floors.sx + this.extra.right,
			spacerH: this.floors.sy + this.extra.bottom,
			bankTop: this.bank.top,
			bankLeft: this.bank.left,
		});
	}

	getExtra(): Extra {
		return { ...this.extra };
	}

	getBank(): { top: number; left: number } {
		return { ...this.bank };
	}
}
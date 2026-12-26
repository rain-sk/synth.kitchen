import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
	CanvasScrollMachine,
	growthNeeded,
} from "../src/lib/patch/components/editor/canvas-scroll-machine";

type Style = Record<string, string>;

class FakeWorld {
	style: Style = { marginTop: "0px", marginLeft: "0px" };
}

class FakeSpacer {
	style: Style = { width: "1000px", height: "600px" };
	get offsetWidth(): number {
		return parseInt(this.style.width) || 0;
	}
	get offsetHeight(): number {
		return parseInt(this.style.height) || 0;
	}
}

const CONTENT = { w: 4000, h: 3000 };

class FakeContainer {
	clientWidth = 1000;
	clientHeight = 600;
	private _top = 0;
	private _left = 0;
	constructor(
		public world: FakeWorld,
		public spacer: FakeSpacer,
	) {}
	get scrollTop(): number {
		return this._top;
	}
	set scrollTop(v: number) {
		this._top = Math.min(Math.max(0, v), this.scrollHeight - this.clientHeight);
	}
	get scrollLeft(): number {
		return this._left;
	}
	set scrollLeft(v: number) {
		this._left = Math.min(Math.max(0, v), this.scrollWidth - this.clientWidth);
	}
	get scrollHeight(): number {
		return (
			(parseInt(this.world.style.marginTop) || 0) +
			CONTENT.h +
			this.spacer.offsetHeight
		);
	}
	get scrollWidth(): number {
		return (
			(parseInt(this.world.style.marginLeft) || 0) +
			CONTENT.w +
			this.spacer.offsetWidth
		);
	}
}

let rafQueue: { id: number; cb: () => void }[] = [];
let rafId = 0;
const rafShim = {
	requestAnimationFrame: (cb: () => void) => {
		rafQueue.push({ id: ++rafId, cb });
		return rafId;
	},
	cancelAnimationFrame: (id: number) => {
		rafQueue = rafQueue.filter((e) => e.id !== id);
	},
};
const flushFrames = (rounds = 2) => {
	for (let r = 0; r < rounds; r++) {
		const q = rafQueue;
		rafQueue = [];
		for (const e of q) e.cb();
	}
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const installGlobals = () => {
	(globalThis as any).requestAnimationFrame = rafShim.requestAnimationFrame;
	(globalThis as any).cancelAnimationFrame = rafShim.cancelAnimationFrame;
	(globalThis as any).window = {
		setTimeout: (...a: any[]) => setTimeout(...(a as [() => void, number])),
		clearTimeout: (id: any) => clearTimeout(id),
	};
};

describe("growthNeeded (pure)", () => {
	const geo = {
		clientWidth: 1000,
		clientHeight: 600,
		scrollWidth: 4000,
		scrollHeight: 3000,
	};
	it("nothing in the middle of a big world", () => {
		expect(
			growthNeeded({ ...geo, scrollTop: 1500, scrollLeft: 1500 }),
		).toEqual({
			growUp: false,
			growLeft: false,
			growDown: false,
			growRight: false,
		});
	});
	it("one viewport near an edge grows exactly that edge", () => {
		expect(
			growthNeeded({ ...geo, scrollTop: 300, scrollLeft: 1500 }),
		).toEqual({
			growUp: true,
			growLeft: false,
			growDown: false,
			growRight: false,
		});
		expect(
			growthNeeded({ ...geo, scrollTop: 1500, scrollLeft: 3900 }),
		).toEqual({
			growUp: false,
			growLeft: false,
			growDown: false,
			growRight: true,
		});
	});
	it("a corner grows both edges", () => {
		expect(
			growthNeeded({ ...geo, scrollTop: 100, scrollLeft: 50 }),
		).toEqual({
			growUp: true,
			growLeft: true,
			growDown: false,
			growRight: false,
		});
	});
	it("the boundary is strict: exactly one viewport away does not grow", () => {
		expect(
			growthNeeded({ ...geo, scrollTop: 600, scrollLeft: 1000 }),
		).toEqual({
			growUp: false,
			growLeft: false,
			growDown: false,
			growRight: false,
		});
	});
});

describe("CanvasScrollMachine", () => {
	let world: FakeWorld;
	let spacer: FakeSpacer;
	let container: FakeContainer;

	beforeEach(() => {
		installGlobals();
		rafQueue = [];
		world = new FakeWorld();
		spacer = new FakeSpacer();
		container = new FakeContainer(world, spacer);
	});
	afterEach(() => {
		delete (globalThis as any).window;
	});

	const make = (reclaimMs = 60) =>
		new CanvasScrollMachine(
			{
				container: container as unknown as HTMLElement,
				world: world as unknown as HTMLElement,
				spacer: spacer as unknown as HTMLElement,
				floorMarginX: 0,
				floorMarginY: 0,
				floorSpacerX: 1000,
				floorSpacerY: 600,
				reclaimMs,
			},
		);

	it("top growth writes no scroll position: the transform cancels the shift", () => {
		const m = make();
		container.scrollLeft = 1500;
		container.scrollTop = 100;
		m.scroll();
		flushFrames();
		expect(m.getExtra().top).toBe(600);
		expect(parseInt(world.style.marginTop)).toBe(600);
		expect(container.scrollTop).toBe(100);
		expect(m.getBank().top).toBe(600);
		expect(world.style.transform).toBe("translate(0px, -600px)");
		m.destroy();
	});

	it("the bank holds the growth band: further approaches mint only after release", () => {
		const m = make();
		container.scrollTop = 100;
		m.scroll();
		flushFrames();
		container.scrollTop = 50;
		m.scroll();
		flushFrames();
		expect(m.getExtra().top).toBe(600);
		container.scrollTop = 2000;
		m.scroll();
		flushFrames();
		expect(m.getExtra().top).toBe(600);
		m.destroy();
	});

	it("the rAF guard collapses many scroll requests in one frame into one mint", () => {
		const m = make();
		container.scrollTop = 100;
		for (let i = 0; i < 10; i++) m.scroll();
		flushFrames();
		expect(m.getExtra().top).toBe(600);
		m.destroy();
	});

	it("stays still without growth: no scroll event, no mint", () => {
		const m = make();
		container.scrollTop = 50;
		flushFrames();
		expect(m.getExtra().top).toBe(0);
		expect(container.scrollTop).toBe(50);
		m.destroy();
	});

	it("settle releases the bank with one compensated write; top margin is never reclaimed", async () => {
		const m = make();
		container.scrollTop = 100;
		m.scroll();
		flushFrames();
		expect(m.getExtra().top).toBe(600);
		container.scrollTop = 3000;
		m.scroll();
		await sleep(120);
		flushFrames(4);
		await sleep(20);
		flushFrames(2);
		expect(m.getExtra().top).toBe(600);
		expect(parseInt(world.style.marginTop)).toBe(600);
		expect(m.getBank().top).toBe(0);
		expect(world.style.transform).toBe("");
		expect(container.scrollTop).toBe(3600);
		m.destroy();
	});

	it("after release the next approach mints again", async () => {
		const m = make();
		container.scrollTop = 100;
		m.scroll();
		flushFrames();
		container.scrollTop = 2000;
		m.scroll();
		await sleep(120);
		flushFrames(4);
		await sleep(20);
		flushFrames(2);
		container.scrollTop = 300;
		m.scroll();
		flushFrames();
		expect(m.getExtra().top).toBe(1200);
		m.destroy();
	});

	it("reclaim drops bottom growth with clearance and writes no position", async () => {
		const m = make();
		container.scrollLeft = 1500;
		container.scrollTop = container.scrollHeight - 600 - 50;
		m.scroll();
		flushFrames();
		expect(m.getExtra().bottom).toBe(600);
		container.scrollTop = 1500;
		m.scroll();
		await sleep(120);
		flushFrames(4);
		await sleep(20);
		flushFrames(2);
		expect(m.getExtra().bottom).toBe(0);
		expect(parseInt(spacer.style.height)).toBe(600);
		expect(container.scrollTop).toBe(1500);
		m.destroy();
	});

	it("never reclaims a section that would shift the visible area", async () => {
		const m = make();
		container.scrollTop = container.scrollHeight - 600 - 50;
		m.scroll();
		flushFrames();
		expect(m.getExtra().bottom).toBe(600);
		const before = container.scrollTop;
		m.scroll();
		await sleep(120);
		flushFrames(4);
		await sleep(20);
		flushFrames(2);
		expect(m.getExtra().bottom).toBe(600);
		expect(container.scrollTop).toBe(before);
		m.destroy();
	});

	it("bottom growth rides the spacer and needs no compensation", () => {
		const m = make();
		container.scrollTop = container.scrollHeight - 600 - 50;
		const before = container.scrollTop;
		m.scroll();
		flushFrames();
		expect(m.getExtra().bottom).toBe(600);
		expect(parseInt(spacer.style.height)).toBe(1200);
		expect(container.scrollTop).toBe(before);
		m.destroy();
	});

	it("panDirect writes position 1:1, no interpolation", () => {
		const m = make();
		container.scrollTop = 2000;
		m.panDirect(0, -400);
		expect(container.scrollTop).toBe(1600);
		m.destroy();
	});

});
const SPEAKER = "#0_0_0";
const OSC_SELECTOR = "#module-canvas > div:not(#0)";

const modules = () => cy.get("#module-canvas > div");
const cable = () => cy.get("#connections [data-connection-key]");

type ModuleFrame = {
	id: string;
	left: string;
	top: string;
	w: number;
	h: number;
};

type CableFrame = { key: string; d: string };

type Frame = {
	modules: ModuleFrame[];
	cables: CableFrame[];
	scrollTop: number;
	spacerHeight: number;
};

const startFrameSampler = () =>
	cy.window().then((win) => {
		const w = win as unknown as { __frames: Frame[] };
		w.__frames = [];
		const tick = () => {
			const main = win.document.getElementById("patch");
			const spacer = win.document.getElementById("spacer");
			const world = win.document.getElementById("world");
			w.__frames.push({
				worldMargin: world ? world.style.marginTop : "?",
				vpY: (() => {
					const ref = win.document.getElementById("0");
					return ref ? ref.getBoundingClientRect().top : 0;
				})(),
				modules: Array.from(
					main.querySelectorAll("#module-canvas > div"),
				).map((el) => {
					const m = el as HTMLElement;
					return {
						id: m.id,
						left: m.style.left,
						top: m.style.top,
						w: m.offsetWidth,
						h: m.offsetHeight,
					};
				}),
				cables: Array.from(
					main.querySelectorAll("#connections [data-connection-key]"),
				).map((g) => ({
					key: g.getAttribute("data-connection-key") as string,
					d: g.querySelector(".cable-outline")?.getAttribute("d") ?? "",
				})),
				scrollTop: main.scrollTop,
				spacerHeight: spacer ? spacer.offsetHeight : 0,
			});
			if (w.__frames.length >= 3000) {
				win.clearInterval(handle);
			}
		};
		const handle = win.setInterval(tick, 4);
	});

const mid = (a: [number, number], b: [number, number]): [number, number] => [
	(a[0] + b[0]) / 2,
	(a[1] + b[1]) / 2,
];

const readPosition = (el: HTMLElement): [number, number] => [
	parseFloat(el.style.left),
	parseFloat(el.style.top),
];

const analyzeFrames = (frames: Frame[]) => {
	const unpositioned: string[] = [];
	const detached: string[] = [];
	const detachedFrames: number[] = [];
		// Viewport continuity: the reference module's on-screen position may drift
	// (focus centering is intentional and smooth) but must never teleport.
	// Threshold sized from measured runs: quiet-machine smooth-scroll peaks
	// ~100px/tick, loaded shards batch up to ~210px/tick (observed 208); the
	// bug class this catches — an uncorrected world offset — jumps by whole
	// margin quanta (660px+), so 400 sits between legitimate peak and bug.
const jumps: string[] = [];
	for (let i = 1; i < frames.length; i++) {
		const delta = Math.abs(
			(frames[i] as any).vpY - (frames[i - 1] as any).vpY,
		);
		if (delta > 400) {
			jumps.push(
				`frame ${i}: moved ${Math.round(delta)}px margin=${(frames[i] as any).worldMargin} st=${(frames[i] as any).scrollTop}`,
			);
		}
	}
	const spacerHeights = new Set(frames.map((f) => f.spacerHeight));

	for (const frame of frames) {
		const byId = new Map(frame.modules.map((m) => [m.id, m]));
		for (const m of frame.modules) {
			if (!m.left || !m.top) {
				unpositioned.push(`${m.id} painted without inline position`);
			}
		}
		for (const c of frame.cables) {
			if (!c.d) continue;
			const v = c.d
				.replace("M", " ")
				.replace("L", " ")
				.trim()
				.split(/\s+/)
				.map(Number);
			const owners = c.key
				.split("|")
				.map((connector) => connector.split("_")[0]);
			const boxes = owners
				.map((id) => byId.get(id))
				.filter((m): m is ModuleFrame => !!m && !!m.left && !!m.top);
			if (boxes.length !== owners.length) continue;
			for (const [x, y] of [
				[v[0], v[1]],
				[v[2], v[3]],
			]) {
				const attached = boxes.some((m) => {
					const left = parseFloat(m.left);
					const top = parseFloat(m.top);
					return (
						Math.abs(x - left) <= m.w / 2 + 40 &&
						Math.abs(y - top) <= m.h / 2 + 40
					);
				});
				if (!attached) {
					const ownersDump = boxes
						.map(
							(m) =>
								`${m.id}:(${parseFloat(m.left)},${parseFloat(m.top)},${m.w}x${m.h})`,
						)
						.join(" ");
					detached.push(
						`${c.key} endpoint (${Math.round(x)},${Math.round(
							y,
						)}) outside every owner ${ownersDump} frame=${frames.indexOf(frame)}`,
					);
					detachedFrames.push(frames.indexOf(frame));
				}
			}
		}
	}

	return { unpositioned, detached, detachedFrames, jumps, spacerHeights };
};

describe("patch: insert-in-place geometry", () => {
	beforeEach(() => {
		cy.clearAllLocalStorage();
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		modules().should("have.length", 2);

		cy.get(OSC_SELECTOR)
			.should(($el) => expect($el[0].style.left).to.not.equal(""))
			.then(() => {
				cy.get('.connector[aria-roledescription="output connector"]')
					.then(($c) => {
						const extra = $c.toArray().filter((el) => el.id !== "0_1_0");
						expect(extra.length, "oscillator output").to.be.greaterThan(
							0,
						);
						cy.get(`#${extra[0].id}`).then(($c) => {
							const cr = $c[0].getBoundingClientRect();
							cy.get("#patch").then(($p) => {
								const patch = $p[0] as HTMLElement;
								const pr = patch.getBoundingClientRect();
								patch.scrollTop +=
									cr.top + cr.height / 2 - (pr.top + pr.height / 2);
								patch.scrollLeft +=
									cr.left + cr.width / 2 - (pr.left + pr.width / 2);
							});
						});
						cy.get(`#${extra[0].id}`).click();
						cy.get(SPEAKER).click();
					});
			});

		cable().should("have.attr", "aria-pressed", "true");
		startFrameSampler();
	});

	it("keeps every painted frame positioned, attached, and continuous", () => {
		let oscId = "";
		let firstId = "";
		let secondId = "";
		let oscPos: [number, number] = [0, 0];
		let speakerPos: [number, number] = [0, 0];
		let firstPos: [number, number] = [0, 0];

		modules().should("have.length", 2).then(($els) => {
			const osc = $els.toArray().find((el) => el.id !== "0") as HTMLElement;
			const spk = $els.toArray().find((el) => el.id === "0") as HTMLElement;
			oscId = osc.id;
			oscPos = readPosition(osc);
			speakerPos = readPosition(spk);
		});

		cy.get("#patch").then(($el) => {
			$el[0].scrollTop = 1400;
		});

		cy.get("body").type("f");
		modules().should("have.length", 3);
		cable().should("have.length", 2);

		modules().then(($els) => {
			firstId = $els
				.toArray()
				.map((el) => el.id)
				.find((id) => id !== "0" && id !== oscId) as string;
			expect(firstId, "first insert created a module")
				.to.be.a("string")
				.and.not.empty;
		});

		cy.then(() => {
			cy.waitSettled(`#${firstId}`);
			cy.get(`#${firstId}`).should(($el) => {
				const [x, y] = readPosition($el[0]);
				const [mx, my] = mid(oscPos, speakerPos);
				expect(x, "first insert x").to.closeTo(mx, 0.01);
				expect(y, "first insert y").to.closeTo(my, 0.01);
			});
		});

		cable().then(($els) => {
			const pairs = $els.toArray().map((el) =>
				`${el.getAttribute("data-output-key")}>${el.getAttribute(
					"data-input-key",
				)}`,
			);
			expect(
				pairs,
				"first insert rewired through the new module",
			).to.have.members([
				`${oscId}_1_0>${firstId}_0_0`,
				`${firstId}_1_0>0_0_0`,
			]);
		});

		cy.then(() => {
			cy.get(`[data-connection-key^="${firstId}_1_0|"]`)
				.focus()
				.should("have.attr", "aria-pressed", "true");
		});

		cy.get("body").type("f");
		modules().should("have.length", 4);
		cable().should("have.length", 3);

		modules().then(($els) => {
			secondId = $els
				.toArray()
				.map((el) => el.id)
				.find(
					(id) => id !== "0" && id !== oscId && id !== firstId,
				) as string;
			expect(secondId, "second insert created a module")
				.to.be.a("string")
				.and.not.empty;
		});

		cy.then(() => {
			cy.get(`#${firstId}`).then(($el) => {
				firstPos = readPosition($el[0]);
			});
			cy.waitSettled(`#${secondId}`);
			cy.get(`#${secondId}`).should(($el) => {
				const [x, y] = readPosition($el[0]);
				const [mx, my] = mid(firstPos, speakerPos);
				expect(x, "second insert x").to.closeTo(mx, 0.01);
				expect(y, "second insert y").to.closeTo(my, 0.01);
			});
		});

		cable().then(($els) => {
			const pairs = $els.toArray().map((el) =>
				`${el.getAttribute("data-output-key")}>${el.getAttribute(
					"data-input-key",
				)}`,
			);
			expect(
				pairs,
				"second insert rewired through its module",
			).to.have.members([
				`${oscId}_1_0>${firstId}_0_0`,
				`${firstId}_1_0>${secondId}_0_0`,
				`${secondId}_1_0>0_0_0`,
			]);
		});

		cy.window().then((win) => {
			const frames = (win as unknown as { __frames: Frame[] }).__frames;
			expect(frames.length, "frames sampled").to.be.greaterThan(10);
			const { unpositioned, detached, jumps, spacerHeights } =
				analyzeFrames(frames);
			expect(unpositioned, "no painted frame lacks a position").to.be
				.empty;
			if (detached.length) {
				const f47 = frames[47] as unknown as Record<string, unknown>;
				throw new Error(
					"DETACHED-SAMPLES " +
						JSON.stringify(detached.slice(0, 3)) +
						" frame47=" +
						JSON.stringify({
							worldMargin: f47?.worldMargin,
							offsetY: f47?.offsetY,
							scrollTop: f47?.scrollTop,
						}),
				);
			}
			if (jumps.length) {
				throw new Error("JUMP-SAMPLES " + JSON.stringify(jumps.slice(0, 5)));
			}
			expect(spacerHeights.size, "spacer never grows").to.equal(1);
		});
	});

	it("brings an off-screen insert into view at its real position", () => {
		cy.get("body").type("{esc}");
		cy.get(OSC_SELECTOR).click(20, 8);
		cy.get("body").type("{downarrow}".repeat(80));
		cy.get("#0").click(20, 8);
		cy.get("body").type("{downarrow}".repeat(80));

		let oscId = "";
		let oscPos: [number, number] = [0, 0];
		let speakerPos: [number, number] = [0, 0];
		cy.waitSettled(OSC_SELECTOR);
		modules()
			.should("have.length", 2)
			.then(($els) => {
				const osc = $els
					.toArray()
					.find((el) => el.id !== "0") as HTMLElement;
				const spk = $els
					.toArray()
					.find((el) => el.id === "0") as HTMLElement;
				oscId = osc.id;
				oscPos = readPosition(osc);
				speakerPos = readPosition(spk);
			})
			.then(() => {
				expect(oscPos[1], "oscillator moved down").to.be.greaterThan(
					1000,
				);
				expect(speakerPos[1], "speaker moved down").to.be.greaterThan(
					1000,
				);
			});

		cable().focus().should("have.attr", "aria-pressed", "true");
		cy.get("body").type("f");
		modules().should("have.length", 3);

		let insertedId = "";
		modules().then(($els) => {
			insertedId = $els
				.toArray()
				.map((el) => el.id)
				.find((id) => id !== "0" && id !== oscId) as string;
			expect(insertedId, "off-screen insert created a module")
				.to.be.a("string")
				.and.not.empty;
		});

		cy.then(() => {
			const [mx, my] = mid(oscPos, speakerPos);
			cy.waitSettled(`#${insertedId}`);
			cy.get(`#${insertedId}`).should(($el) => {
				const [x, y] = readPosition($el[0]);
				expect(x, "off-screen insert x").to.closeTo(mx, 0.01);
				expect(y, "off-screen insert y").to.closeTo(my, 0.01);
			});
			cy.get("#patch").then(($main) => {
				const m = $main[0];
				cy.get(`#${insertedId}`).then(($mod) => {
					const rect = $mod[0].getBoundingClientRect();
					const mainRect = m.getBoundingClientRect();
					expect(rect.top, "insert below the scrollport top").to.be.greaterThan(
						mainRect.top - 2,
					);
					expect(
						rect.bottom,
						"insert inside the scrollport",
					).to.be.lessThan(mainRect.bottom + 2);
					expect(
						m.scrollTop,
						"viewport scrolled toward it",
					).to.be.greaterThan(0);
				});
			});
		});

		cy.window().then((win) => {
			const frames = (win as unknown as { __frames: Frame[] }).__frames;
			const { unpositioned, detached, detachedFrames } = analyzeFrames(frames);
			expect(unpositioned, "no painted frame lacks a position").to.be.empty;
			const key = (f: Frame) =>
				JSON.stringify([
					f.scrollTop,
					f.spacerHeight,
					f.modules.map((m) => [m.id, m.left, m.top]),
				]);
			let lastMotion = 0;
			for (let i = 1; i < frames.length; i++) {
				if (key(frames[i]) !== key(frames[i - 1])) lastMotion = i;
			}
			const LAG_BUDGET = 25;
			const settled = detachedFrames.filter(
				(f) => f > lastMotion + LAG_BUDGET || f === frames.length - 1,
			);
			const settledMsgs = settled.map((f) => detached[detachedFrames.indexOf(f)]);
			expect(
				settledMsgs,
				`cables stay attached once settled (lastMotion=${lastMotion}, transient lag: ${
					detachedFrames.length - settled.length
				}): ${JSON.stringify(settledMsgs)}`,
			).to.be.empty;
		});
	});
});

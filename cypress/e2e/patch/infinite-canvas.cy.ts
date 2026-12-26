const EMAIL = "e2e-infinite-canvas@synth.kitchen";
const PASSWORD = "***";
const SEEDED_SLUG = "agile-able-attitude-c090f09e";

const modules = () => cy.get("#module-canvas > div");

const patchEl = () => cy.get("#patch");

const readWorld = () =>
	patchEl().then(($el) => {
		const world = $el[0].querySelector("#world") as HTMLElement;
		const patch = $el[0];
		const view = patch.ownerDocument.defaultView!;
		return {
			marginTop: parseFloat(world.style.marginTop) || 0,
			marginLeft: parseFloat(world.style.marginLeft) || 0,
			transform: world.style.transform || "",
			scrollTop: patch.scrollTop,
			scrollLeft: patch.scrollLeft,
			scrollHeight: patch.scrollHeight,
			spacerTop: world.querySelector("#spacer")!.getBoundingClientRect().top,
			viewH: patch.clientHeight,
			winH: view.innerHeight,
			winW: view.innerWidth,
		};
	});

const scrollBy = (dx: number, dy: number): Cypress.Chainable<void> =>
	patchEl().then(($el) => {
		const el = $el[0];
		if (dx !== 0) el.scrollLeft += dx;
		if (dy !== 0) el.scrollTop += dy;
	});

describe("patch: infinite canvas in every direction", () => {

	beforeEach(() => {
		cy.clearAllLocalStorage();
		cy.deleteUserByApi(EMAIL, PASSWORD);
		cy.loginByApi(EMAIL, PASSWORD);
		(cy as any).visitEditor(`/patch/${SEEDED_SLUG}`);
		cy.get("main#patch", { timeout: 20000 }).should("exist");
		cy.get("[data-connection-key]").should("have.length.gt", 0);
		modules().should("have.length.gt", 1);
	});

	after(() => {
		cy.deleteUserByApi(EMAIL, PASSWORD);
	});

	it("opens centered on the patch's modules", () => {
		// a patch greets you looking at its content: scroll centered on the modules' bbox
		patchEl().then(($el) => {
			const world = $el[0].querySelector("#world") as HTMLElement;
			const offX = parseFloat(world.style.marginLeft) || 0;
			const offY = parseFloat(world.style.marginTop) || 0;
			expect(offX, "world carries a left margin").to.be.greaterThan(0);
			expect(offY, "world carries a top margin").to.be.greaterThan(0);

			let minX = Infinity;
			let minY = Infinity;
			let maxX = -Infinity;
			let maxY = -Infinity;
			world.querySelectorAll(".module").forEach((m) => {
				minX = Math.min(minX, m.offsetLeft);
				minY = Math.min(minY, m.offsetTop);
				maxX = Math.max(maxX, m.offsetLeft);
				maxY = Math.max(maxY, m.offsetTop);
			});
			const wantLeft = offX + (minX + maxX) / 2 - $el[0].clientWidth / 2;
			const wantTop = offY + (minY + maxY) / 2 - $el[0].clientHeight / 2;
			expect($el[0].scrollLeft, "centered on content X").to.be.closeTo(
				Math.max(0, wantLeft),
				40,
			);
			expect($el[0].scrollTop, "centered on content Y").to.be.closeTo(
				Math.max(0, wantTop),
				40,
			);
		});
	});

	it("panning toward the top edge extends the world upward", () => {
		readWorld().then(({ marginTop }) => {
			for (let i = 1; i <= 12; i++) {
				scrollBy(0, -200);
				cy.wait(350);
			}
			readWorld().then((after) => {
				expect(after.marginTop, "top margin grew").to.be.greaterThan(marginTop);
			});
		});
	});

	it("panning toward the left edge extends the world leftward", () => {
		readWorld().then(({ marginLeft }) => {
			for (let i = 0; i < 8; i++) {
				scrollBy(-200, 0);
				cy.wait(350);
			}
			readWorld().then((after) => {
				expect(after.marginLeft, "left margin grew").to.be.greaterThan(
					marginLeft,
				);
			});
		});
	});

	it("grown space persists; settle releases the bank without moving the view", () => {
		readWorld().then(({ marginTop }) => {
			for (let i = 0; i < 12; i++) {
				scrollBy(0, -200);
				cy.wait(350);
			}
			let screenBefore = 0;
			readWorld().then((grown) => {
				expect(grown.marginTop, "grew while panning").to.be.greaterThan(
					marginTop,
				);
				expect(grown.transform, "growth is banked behind a transform").to.not.equal(
					"",
				);
			});
			for (let i = 0; i < 20; i++) {
				scrollBy(0, 200);
				cy.wait(100);
			}
			modules().first().then(($m) => {
				screenBefore = $m[0].getBoundingClientRect().top;
			});
			cy.wait(6500);
			readWorld().then((settled) => {
				expect(
					settled.marginTop,
					"top growth persists — margins are never reclaimed",
				).to.be.greaterThan(marginTop);
				expect(settled.transform, "settle released the bank").to.equal("");
			});
			modules().first().then(($m) => {
				expect(
					$m[0].getBoundingClientRect().top,
					"the release never moves the view",
				).to.be.closeTo(screenBefore, 24);
			});
		});
	});

	it("scrolling into the bottom edge still extends the world downward", () => {
		// bottom growth rides the spacer — scroll space can extend past content downward
		let before = 0;
		patchEl().then(($el) => {
			before = $el[0].querySelector("#spacer")!.getBoundingClientRect().height;
		});
		patchEl().scrollTo("bottom");
		cy.wait(200);
		patchEl().scrollTo("bottom");
		cy.wait(350);
		patchEl().then(($el) => {
			const after = $el[0]
				.querySelector("#spacer")!
				.getBoundingClientRect().height;
			expect(after, "world grew downward").to.be.greaterThan(before + 100);
		});
	});

	it("marquee selection maps mouse coordinates onto modules under the offset", () => {
		// the offset wrapper maps mouse space onto world space; selection must follow the mapped rect
		cy.get("#patch")
			.trigger("mousedown", 40, 40, { button: 0 })
			.trigger("mousemove", 1000, 560, { button: 0, force: true })
			.trigger("mouseup", 1000, 560, { button: 0, force: true });
		cy.wait(300);
		cy.get(".module.selected").should("have.length.greaterThan", 0);
	});

	const edgeHoldPoints = () =>
		cy.get("#patch").then(($el) => {
			const p = $el[0] as HTMLElement;
			const r = p.getBoundingClientRect();
			const mods = Array.from(p.querySelectorAll(".module")).map((m) =>
				m.getBoundingClientRect(),
			);
			const clear = (x: number, y: number) =>
				!mods.some(
					(m) =>
						x + r.x >= m.left - 20 &&
						x + r.x <= m.right + 20 &&
						y + r.y >= m.top - 20 &&
						y + r.y <= m.bottom + 20,
				);
			const right: [number, number][] = [];
			for (let y = 60; y < r.height - 30; y += 30) {
				right.push([r.width - 50, y]);
			}
			const rightFree = right.find(([x, y]) => clear(x, y));
			const cornerFree =
				[
					[r.width - 50, r.height - 35],
					[r.width - 50, r.height - 65],
					[r.width - 80, r.height - 35],
					[r.width - 80, r.height - 65],
				].find(([x, y]) => clear(x, y)) ?? rightFree;
			return { right: rightFree ?? [r.width - 50, 300], corner: cornerFree! };
		});

	it("a marquee dragged toward the right edge scrolls right with a ramping speed", () => {
		const readLeft = () =>
			cy.get("#patch").then(($el) => ($el[0] as HTMLElement).scrollLeft);

		let s0 = 0;
		let s1 = 0;
		let pt: [number, number] = [940, 300];
		edgeHoldPoints().then((v) => {
			pt = v.right;
		});
		cy.then(() => {
			readLeft().then((v) => {
				s0 = v;
			});
			cy.get("#patch").trigger("mousedown", pt[0], pt[1], { button: 0 });
			cy.window().then((win) => {
				const el = win.document.getElementById("patch")!;
				let n = 0;
				const iv = win.setInterval(() => {
					n += 1;
					el.dispatchEvent(
						new win.MouseEvent("mousemove", {
							clientX: pt[0] + n * 2,
							clientY: pt[1],
							button: 0,
							bubbles: true,
						}),
					);
					if (n >= 30) win.clearInterval(iv);
				}, 40);
			});
			cy.wait(400);
			readLeft().then((v) => {
				s1 = v;
			});
			cy.wait(850);
			readLeft().then((s2) => {
				cy.get("#patch").trigger("mouseup", pt[0] + 60, pt[1], {
					button: 0,
					force: true,
				});
				expect(s1 - s0, "scrolling started").to.be.greaterThan(5);
				expect(s2 - s0, "a dragged edge scroll travels").to.be.greaterThan(50);
				expect(
					s2 - s1,
					"speed ramps up the longer the edge is pushed",
				).to.be.greaterThan((s1 - s0) * 1.5);
			});
		});
	});

	it("holding still after a toward-edge push keeps scrolling", () => {
		const readLeft = () =>
			cy.get("#patch").then(($el) => ($el[0] as HTMLElement).scrollLeft);

		let s0 = 0;
		let sh1 = 0;
		let pt: [number, number] = [940, 300];
		edgeHoldPoints().then((v) => {
			pt = v.right;
		});
		cy.then(() => {
			readLeft().then((v) => {
				s0 = v;
			});
			cy.get("#patch").trigger("mousedown", pt[0], pt[1], { button: 0 });
			cy.window().then((win) => {
				const el = win.document.getElementById("patch")!;
				let n = 0;
				const iv = win.setInterval(() => {
					n += 1;
					el.dispatchEvent(
						new win.MouseEvent("mousemove", {
							clientX: pt[0] + n * 2,
							clientY: pt[1],
							button: 0,
							bubbles: true,
						}),
					);
					if (n >= 10) win.clearInterval(iv);
				}, 40);
			});
			cy.wait(500);
			readLeft().then((v) => {
				sh1 = v;
			});
			cy.wait(600);
			readLeft().then((sh2) => {
				cy.get("#patch").trigger("mouseup", pt[0] + 20, pt[1], {
					button: 0,
					force: true,
				});
				expect(
					sh2 - sh1,
					"the hold keeps scrolling after the push stops",
				).to.be.greaterThan(10);
			});
		});
	});

	it("a brief drag toward the edge only crawls", () => {
		let s0 = 0;
		let pt: [number, number] = [950, 300];
		edgeHoldPoints().then((v) => {
			pt = v.right;
		});
		cy.then(() => {
			cy.get("#patch").then(($el) => {
				s0 = ($el[0] as HTMLElement).scrollLeft;
			});
			cy.get("#patch")
				.trigger("mousedown", pt[0], pt[1], { button: 0 })
				.trigger("mousemove", pt[0] + 5, pt[1], { button: 0, force: true });
			cy.wait(350);
			cy.get("#patch").then(($el) => {
				const moved = ($el[0] as HTMLElement).scrollLeft - s0;
				cy.get("#patch").trigger("mouseup", pt[0], pt[1], {
					button: 0,
					force: true,
				});
				expect(moved, "ramp floor keeps short edge holds local").to.be.lessThan(
					100,
				);
			});
		});
	});

	it("a marquee sweeping over modules keeps scrolling at the edge", () => {
		// selection keeps tracking the mouse as the world slides beneath it
		const points = () =>
			cy.get("#patch").then(($el) => {
				const p = $el[0] as HTMLElement;
				const r = p.getBoundingClientRect();
				const mods = Array.from(p.querySelectorAll(".module")).map((m) =>
					m.getBoundingClientRect(),
				);
				const clear = (x: number, y: number) =>
					!mods.some(
						(m) =>
							x + r.x >= m.left - 20 &&
							x + r.x <= m.right + 20 &&
							y + r.y >= m.top - 20 &&
							y + r.y <= m.bottom + 20,
					);
				let press: [number, number] | null = null;
				for (let x = 120; x < 600 && !press; x += 40) {
					for (let y = 100; y < 400; y += 40) {
						if (clear(x, y)) {
							press = [x, y];
							break;
						}
					}
				}
				const right = edgeHoldPoints().then((v) => v.right);
				return right.then((rp) => ({ press: press ?? [140, 160], rp }));
			});

		let s0 = 0;
		points().then(({ press, rp }) => {
			cy.get("#patch").then(($el) => {
				s0 = ($el[0] as HTMLElement).scrollLeft;
			});
			cy.get("#patch")
				.trigger("mousedown", press[0], press[1], { button: 0 })
				.trigger("mousemove", rp[0], rp[1], { button: 0, force: true });
			cy.window().then((win) => {
				const el = win.document.getElementById("patch")!;
				let n = 0;
				const iv = win.setInterval(() => {
					n += 1;
					el.dispatchEvent(
						new win.MouseEvent("mousemove", {
							clientX: rp[0] + n * 2,
							clientY: rp[1],
							button: 0,
							bubbles: true,
						}),
					);
					if (n >= 18) win.clearInterval(iv);
				}, 40);
			});
			cy.wait(750);
			cy.get("#patch").then(($el) => {
				const moved = ($el[0] as HTMLElement).scrollLeft - s0;
				cy.get("#patch").trigger("mouseup", rp[0], rp[1], {
					button: 0,
					force: true,
				});
				expect(
					moved,
					"marquee scrolls over module-covered canvas",
				).to.be.greaterThan(20);
				cy.get(".module.selected").should("have.length.greaterThan", 0);
			});
		});
	});

	it("dragging a module into the edge auto-scrolls and the module follows", () => {
		cy.get("#patch").then(($el) => {
			const p = $el[0] as HTMLElement;
			const r = p.getBoundingClientRect();
			const mods = Array.from(
				p.querySelectorAll("#module-canvas .module"),
			) as HTMLElement[];
			const el =
				mods.find((m) => {
					const mr = m.getBoundingClientRect();
					return (
						mr.left > r.left + 40 &&
						mr.right < r.right - 40 &&
						mr.top > r.top + 40 &&
						mr.bottom < r.bottom - 40
					);
				}) ?? mods[0];

			cy.wrap(el)
				.trigger("mousedown", 20, 8, { button: 0 })
				.then(() => {
					cy.get("body").trigger("mousemove", 950, 240, {
						button: 0,
						force: true,
					});
					// baseline after the drag's own displacement settles
					cy.wait(400);
					let s0 = 0;
					let x0 = 0;
					cy.get("#patch").then(($p2) => {
						s0 = ($p2[0] as HTMLElement).scrollLeft;
						x0 = el.getBoundingClientRect().x;
					});
					cy.wait(500);
					cy.get("#patch").then(($p2) => {
						const moved = ($p2[0] as HTMLElement).scrollLeft - s0;
						const x1 = el.getBoundingClientRect().x;
						cy.get("body").trigger("mouseup", 950, 240, {
							button: 0,
							force: true,
						});
						expect(
							moved,
							"module drag auto-scrolls at the edge",
						).to.be.greaterThan(20);
						// 40px absorbs ramp-peak phase jitter between the baseline
						// read and the last scroll tick under shard load; a module
						// that fails to follow drifts the whole scroll (100+ px)
						expect(
							Math.abs(x1 - x0),
							"the dragged module stays under the mouse",
						).to.be.lessThan(40);
					});
				});
		});
	});

	it("edge auto-scroll carries a multi-selection together", () => {
		cy.get("#patch").then(($el) => {
			const p = $el[0] as HTMLElement;
			const r = p.getBoundingClientRect();
			const mods = Array.from(
				p.querySelectorAll("#module-canvas .module"),
			) as HTMLElement[];
			const visible = mods.filter((m) => {
				const mr = m.getBoundingClientRect();
				return (
					mr.left > r.left + 40 &&
					mr.right < r.right - 40 &&
					mr.top > r.top + 40 &&
					mr.bottom < r.bottom - 40
				);
			});
			const [a, b] = visible;

			// marquee-select both modules (the mapping test proves marquee
			// selection commits on mouseup)
			const ax =
				Math.min(a.getBoundingClientRect().x, b.getBoundingClientRect().x) - 10;
			const ay =
				Math.min(a.getBoundingClientRect().y, b.getBoundingClientRect().y) - 10;
			const bx =
				Math.max(a.getBoundingClientRect().x, b.getBoundingClientRect().x) +
				a.offsetWidth +
				10;
			const by =
				Math.max(a.getBoundingClientRect().y, b.getBoundingClientRect().y) +
				a.offsetHeight +
				10;
			cy.get("#patch")
				.trigger(
					"mousedown",
					ax - p.getBoundingClientRect().x,
					ay - p.getBoundingClientRect().y,
					{ button: 0 },
				)
				.then(() => {
					cy.get("body").trigger(
						"mousemove",
						bx - p.getBoundingClientRect().x,
						by - p.getBoundingClientRect().y,
						{ button: 0, force: true },
					);
					cy.get("body").trigger(
						"mouseup",
						bx - p.getBoundingClientRect().x,
						by - p.getBoundingClientRect().y,
						{ button: 0, force: true },
					);
				});
			cy.get("#module-canvas .module.selected").should("have.length.gte", 2);

			cy.wrap(a)
				.trigger("mousedown", 20, 8, { button: 0 })
				.then(() => {
					cy.get("body").trigger("mousemove", 950, 240, {
						button: 0,
						force: true,
					});
					cy.wait(400);
					let s0 = 0;
					let xa0 = 0;
					let xb0 = 0;
					cy.get("#patch").then(($p2) => {
						s0 = ($p2[0] as HTMLElement).scrollLeft;
						xa0 = a.getBoundingClientRect().x;
						xb0 = b.getBoundingClientRect().x;
					});
					cy.wait(500);
					cy.get("#patch").then(($p2) => {
						const moved = ($p2[0] as HTMLElement).scrollLeft - s0;
						const dxa = a.getBoundingClientRect().x - xa0;
						const dxb = b.getBoundingClientRect().x - xb0;
						cy.get("body").trigger("mouseup", 950, 240, {
							button: 0,
							force: true,
						});
						// with the mouse held still, the whole selection stays
						// screen-glued while the world scrolls beneath it — every
						// member rides the same delta, none lags behind
						expect(
							moved,
							"multi-drag auto-scrolls at the edge",
						).to.be.greaterThan(20);
						// tolerances sized for loaded runs (see single-drag test):
						// phase jitter at ramp peak vs real detachment drift
						expect(
							Math.abs(dxa),
							"the grabbed module stays under the mouse",
						).to.be.lessThan(40);
						expect(
							Math.abs(dxb),
							"the other selected module rides along",
						).to.be.lessThan(40);
						expect(
							Math.abs(dxa - dxb),
							"the selection moves together",
						).to.be.lessThan(25);
					});
				});
		});
	});

	it("a corner-held marquee scrolls diagonally", () => {
		let s0 = { x: 0, y: 0 };
		let pt: [number, number] = [950, 540];
		edgeHoldPoints().then((v) => {
			pt = v.corner;
		});
		cy.then(() => {
			cy.get("#patch").then(($el) => {
				s0 = {
					x: ($el[0] as HTMLElement).scrollLeft,
					y: ($el[0] as HTMLElement).scrollTop,
				};
			});
			cy.get("#patch")
				.trigger("mousedown", pt[0] - 120, pt[1] - 120, { button: 0 })
				.trigger("mousemove", pt[0], pt[1], { button: 0, force: true });
			cy.wait(700);
			cy.get("#patch").then(($el) => {
				const moved = {
					x: ($el[0] as HTMLElement).scrollLeft - s0.x,
					y: ($el[0] as HTMLElement).scrollTop - s0.y,
				};
				cy.get("#patch").trigger("mouseup", pt[0], pt[1], {
					button: 0,
					force: true,
				});
				expect(moved.x, "corner drag scrolls right").to.be.greaterThan(20);
				expect(moved.y, "corner drag scrolls down").to.be.greaterThan(20);
			});
		});
	});

	it("a fast up-left drag keeps every module within one viewport of the scroll extreme", () => {
		// Rain's invariant: no direction lets you scroll more than one viewport
		// away from any module, while modules drag indefinitely. The rising-edge
		// margin growth loses that race — a fast drag outruns the
		// once-per-crossing growth and strands the module above/left of the
		// scrollable world. Ticks of 1400px, no pauses: each exceeds one growth
		// quantum, so the old code grows at most a few quanta total.
		cy.get("#patch").then(($el) => {
			const p = $el[0] as HTMLElement;
			const r = p.getBoundingClientRect();
			const mods = Array.from(
				p.querySelectorAll("#module-canvas .module"),
			) as HTMLElement[];
			const el =
				mods.find((m) => {
					const mr = m.getBoundingClientRect();
					return (
						mr.left > r.left + 40 &&
						mr.right < r.right - 40 &&
						mr.top > r.top + 40 &&
						mr.bottom < r.bottom - 40
					);
				}) ?? mods[0];
			const gr = el.getBoundingClientRect();
			const mx = gr.x + 20;
			const my = gr.y + 8;

			cy.wrap(el)
				.trigger("mousedown", 20, 8, { button: 0 })
				.then(() => {
					cy.get("body")
						.trigger("mousemove", mx - 1400, my - 1400, {
							button: 0,
							force: true,
						})
						.trigger("mousemove", mx - 2800, my - 2800, {
							button: 0,
							force: true,
						})
						.trigger("mousemove", mx - 4200, my - 4200, {
							button: 0,
							force: true,
						})
						.trigger("mouseup", mx - 4200, my - 4200, {
							button: 0,
							force: true,
						});
				});
		});
		cy.wait(400);

		// at the top-left scroll extreme every module must still lie within one
		// viewport of the viewport; stranded = stranded by more than that
		patchEl().then(($el) => {
			($el[0] as HTMLElement).scrollTop = 0;
			($el[0] as HTMLElement).scrollLeft = 0;
		});
		cy.wait(150);
		cy.window().then((win) => {
			modules().each(($m) => {
				const mr = $m[0].getBoundingClientRect();
				expect(
					mr.bottom,
					"module within one viewport below the top edge at scroll 0",
				).to.be.greaterThan(-win.innerHeight);
				expect(
					mr.right,
					"module within one viewport right of the left edge at scroll 0",
				).to.be.greaterThan(-win.innerWidth);
			});
		});
	});

	it("expanding in each direction then returning stays smooth and homes", () => {
		const TICK = 200;
		const TICKS = 8;

		const ref = () =>
			modules().first().then(($m) => {
				const box = $m[0].getBoundingClientRect();
				return { top: box.top, left: box.left };
			});

		const tick = (
			axis: "up" | "down" | "left" | "right",
			expected: number,
		): Cypress.Chainable<void> => {
			const dx = axis === "left" ? -TICK : axis === "right" ? TICK : 0;
			const dy = axis === "up" ? -TICK : axis === "down" ? TICK : 0;
			return ref().then((before) => {
				scrollBy(dx, dy);
				return cy
					.wait(60)
					.then(() => ref())
					.then((early) => {
						const movedEarly =
							axis === "up" || axis === "down"
								? early.top - before.top
								: early.left - before.left;
						expect(
							Math.abs(movedEarly),
							`no growth pulse on ${axis} tick (saw ${movedEarly})`,
						).to.be.lessThan(300);
					})
					.then(() => cy.wait(390))
					.then(() => ref())
					.then((after) => {
						const moved =
							axis === "up" || axis === "down"
								? after.top - before.top
								: after.left - before.left;
						expect(
							Math.abs(moved),
							`tick toward ${axis} moved ${moved} (expected ${expected})`,
						).to.be.lessThan(900);
					});
			});
		};

		const run = (
			axis: "up" | "down" | "left" | "right",
			expected: number,
			n: number,
			max = TICKS,
		): Cypress.Chainable<void> => {
			if (n >= max) return cy.wrap(null);
			return tick(axis, expected).then(() => run(axis, expected, n + 1, max));
		};

		const phase = (
			edge: "top" | "left" | "right" | "bottom",
			toward: "up" | "down" | "left" | "right",
			towardExpected: number,
			away: "up" | "down" | "left" | "right",
			awayExpected: number,
		) => {
			let start = {
				top: 0,
				left: 0,
				marginTop: 0,
				marginLeft: 0,
			};
			return patchEl()
				.scrollTo(edge)
				.then(() => cy.wait(400))
				.then(() => ref())
				.then((r) => {
					start = { ...r };
					return readWorld();
				})
				.then((w) => {
					start = {
						...start,
						marginTop: w.marginTop,
						marginLeft: w.marginLeft,
					};
				})
				.then(() => run(toward, towardExpected, 0))
				.then(() => run(away, awayExpected, 0, 20))
				.then(() => cy.wait(1200))
				.then(() => ref())
				.then((preSettle) => {
					cy.wait(600);
					return ref().then((after) => ({ preSettle, after }));
				})
				.then(({ preSettle, after }) => {
					expect(
						Math.abs(after.top - preSettle.top),
						`settle never pushes the view vertically after ${edge}`,
					).to.be.lessThan(40);
					expect(
						Math.abs(after.left - preSettle.left),
						`settle never pushes the view horizontally after ${edge}`,
					).to.be.lessThan(40);
				});
		};

		cy.wait(600);

		phase("top", "up", TICK, "down", -TICK)
			.then(() => phase("left", "left", TICK, "right", -TICK))
			.then(() => phase("right", "right", -TICK, "left", TICK))
			.then(() => phase("bottom", "down", -TICK, "up", TICK));
	});

	it("momentum-only scrolling into the edge still grows the world (growth is input-agnostic)", () => {
		readWorld().then((before) => {
			patchEl().then(($el) => {
				const el = $el[0];
				el.scrollTop = 100;
				el.dispatchEvent(new Event("scroll"));
				cy.wait(300);
				el.scrollTop = 40;
				el.dispatchEvent(new Event("scroll"));
				cy.wait(300);
				el.scrollTop = 0;
				el.dispatchEvent(new Event("scroll"));
				cy.wait(600);
				readWorld().then((after) => {
					expect(
						after.marginTop,
						"coasting into the top edge grows upward",
					).to.be.greaterThan(before.marginTop);
					expect(
						after.marginLeft,
						"vertical coasting does not grow sideways",
					).to.be.closeTo(before.marginLeft, 2);
				});
			});
		});
	});

	it("growth persists until a verified reclaim (stillness-gated, 5s timer)", () => {
		readWorld().then((before) => {
			patchEl().then(($el) => {
				const el = $el[0];
				el.scrollTop = 100;
				el.dispatchEvent(new Event("scroll"));
				for (let y = 100; y <= 320; y += 20) {
					el.scrollTop = y;
					el.dispatchEvent(new Event("scroll"));
				}
				cy.wait(1300);
				readWorld().then((grown) => {
					expect(
						grown.marginTop - before.marginTop,
						"the approach minted at least one container viewport",
					).to.be.at.least(grown.viewH - 1);
					el.scrollTop = el.scrollHeight;
					el.dispatchEvent(new Event("scroll"));
					cy.wait(1300);
					readWorld().then((after) => {
						expect(
							after.marginTop,
							"touch-grown margin survives the view leaving",
						).to.equal(grown.marginTop);
					});
				});
			});
		});
	});

	it("one episode mints one viewport; the release re-arms the next approach", () => {
		readWorld().then((before) => {
			patchEl().then(($el) => {
				const el = $el[0];
				const worldEl = el.querySelector("#world") as HTMLElement;
				el.scrollTop = 100;
				el.dispatchEvent(new Event("scroll"));
				const trace: string[] = [];
				let y = 500;
				const sample = () => {
					const mt = worldEl
						? parseFloat(worldEl.style.marginTop) || 0
						: -1;
					trace.push(`${Math.round(el.scrollTop)}/${mt}`);
				};
				const runMove = (i: number): Cypress.Chainable<void> => {
					if (i >= 5) {
						return cy
							.then(() => sampleWorldFrames(2))
							.then(() => readWorld())
							.then((during) => {
								expect(
									during.marginTop - before.marginTop,
									`one episode mints exactly one quantum, st/margin per frame [${trace.join(" ")}]`,
								).to.be.closeTo(during.viewH, 1);
								expect(during.transform, "the mint is banked").to.not.equal("");
								expect(el.scrollTop, "the mint wrote no position").to.equal(0);
							});
					}
					y -= 100;
					el.scrollTop = y;
					el.dispatchEvent(new Event("scroll"));
					return cy
						.then(() => sampleWorldFrames(2))
						.then(() => runMove(i + 1));
				};
				const sampleWorldFrames = (n: number) =>
					new Promise<void>((resolve) => {
						let k = 0;
						const step = () => {
							sample();
							if (++k >= n) resolve();
							else requestAnimationFrame(step);
						};
						requestAnimationFrame(step);
					});
			cy.then(() => runMove(0))
				.then(() => cy.wait(6500))
				.then(() => readWorld())
				.then((released) => {
					expect(released.transform, "settle released the bank").to.equal("");
					expect(
						el.scrollTop,
						"the release is one compensated write",
					).to.be.closeTo(released.viewH, 2);
				})
				.then(() => {
					el.scrollTop = 300;
					el.dispatchEvent(new Event("scroll"));
				})
				.then(() => cy.wait(400))
				.then(() => readWorld())
				.then((again) => {
					expect(
						again.marginTop - before.marginTop,
							"the next approach mints again",
						).to.be.closeTo(2 * again.viewH, 1);
					});
				});
				});
				});
	it("the canvas scrolls natively (touch-action stays auto, pan is 1:1)", () => {
		readWorld().then((before) => {
			patchEl().then(($el) => {
				const el = $el[0];
				const worldEl = el.querySelector("#world") as HTMLElement;
				expect(
					el.ownerDocument.defaultView!.getComputedStyle(el).touchAction,
					"touch-action stays auto: the browser scrolls, no JS pan layer",
				).to.equal("auto");
				el.scrollTop = 100;
				el.dispatchEvent(new Event("scroll"));
				el.scrollTop = 0;
				el.dispatchEvent(new Event("scroll"));
				const startTop = 0;
				const trace: string[] = [];
				const sampleFrames = (n: number) =>
					new Promise<void>((resolve) => {
						let k = 0;
						const step = () => {
							const mt = worldEl
								? parseFloat(worldEl.style.marginTop) || 0
								: -1;
							trace.push(`${Math.round(el.scrollTop)}/${mt}`);
							if (++k >= n) resolve();
							else requestAnimationFrame(step);
						};
						requestAnimationFrame(step);
					});
				let grown = 0;
				cy.then(() => sampleFrames(6))
					.then(() => readWorld())
					.then((during) => {
						grown = during.marginTop - before.marginTop;
						expect(
							grown,
							`the approach minted at least one container viewport st/margin per frame [${trace.join(" ")}]`,
						).to.be.at.least(during.viewH - 1);
						expect(
							during.transform,
							`growth is banked behind the transform [${trace.join(" ")}]`,
						).to.not.equal("");
						expect(
							el.scrollTop,
							"pan is 1:1: the mint wrote no position",
						).to.equal(startTop);
					})
					.then(() => cy.wait(6500))
					.then(() => readWorld())
					.then((released) => {
						expect(released.transform, "settle released the bank").to.equal("");
						expect(
							el.scrollTop,
							"the release lands as one compensated write",
						).to.be.closeTo(grown, 2);
					});
			});
		});
	});
});

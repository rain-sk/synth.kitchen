const EMAIL = "e2e-infinite-canvas@synth.kitchen";
const PASSWORD = "***";
const SEEDED_SLUG = "agile-able-attitude-c090f09e";

const modules = () => cy.get("#module-canvas > div");

const patchEl = () => cy.get("#patch");

const readWorld = () =>
	patchEl().then(($el) => {
		const world = $el[0].querySelector("#world") as HTMLElement;
		const patch = $el[0];
		return {
			marginTop: parseFloat(world.style.marginTop) || 0,
			marginLeft: parseFloat(world.style.marginLeft) || 0,
			scrollTop: patch.scrollTop,
			scrollLeft: patch.scrollLeft,
			spacerTop: world.querySelector("#spacer")!.getBoundingClientRect().top,
			winH: window.innerHeight,
			winW: window.innerWidth,
		};
	});

describe("patch: infinite canvas in every direction", () => {
	beforeEach(() => {
		cy.clearAllLocalStorage();
		cy.deleteUserByApi(EMAIL, PASSWORD);
		cy.loginByApi(EMAIL, PASSWORD);
		(cy as any).visitEditor(`/patch/${SEEDED_SLUG}`);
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
		// growth widens the top margin, compensated in the same frame — content
		// holds still while the wheel's scroll pans into the fresh space.
		// Read inside the settle window (< 500ms after the last wheel).
		readWorld().then(({ marginTop }) => {
			const wheelUp = (n: number) => {
				patchEl().then(($el) => {
					const p = $el[0] as HTMLElement;
					p.scrollTop = Math.max(0, p.scrollTop - 200);
				});
				patchEl().trigger("wheel", { deltaY: -200, force: true });
				cy.wait(60);
			};
			wheelUp(1);
			wheelUp(2);
			wheelUp(3);
			wheelUp(4);
			readWorld().then((after) => {
				expect(after.marginTop, "top margin grew").to.be.greaterThan(marginTop);
			});
		});
	});

	it("panning toward the left edge extends the world leftward", () => {
		readWorld().then(({ marginLeft }) => {
			const wheelLeft = () => {
				patchEl().then(($el) => {
					const p = $el[0] as HTMLElement;
					p.scrollLeft = Math.max(0, p.scrollLeft - 200);
				});
				patchEl().trigger("wheel", { deltaX: -200, force: true });
				cy.wait(60);
			};
			wheelLeft();
			wheelLeft();
			wheelLeft();
			wheelLeft();
			readWorld().then((after) => {
				expect(after.marginLeft, "left margin grew").to.be.greaterThan(
					marginLeft,
				);
			});
		});
	});

	it("scroll growth settles back to the floor when scrolling stops", () => {
		// Rain: wheel far toward an edge, the world grows; once the wheel stops
		// for a short timeout the extra retracts (compensated — content stays
		// put), wrapping the modules with one viewport again
		readWorld().then(({ marginTop }) => {
			const wheelUp = () => {
				patchEl().then(($el) => {
					const p = $el[0] as HTMLElement;
					p.scrollTop = Math.max(0, p.scrollTop - 200);
				});
				patchEl().trigger("wheel", { deltaY: -200, force: true });
				cy.wait(60);
			};
			wheelUp();
			wheelUp();
			wheelUp();
			wheelUp();
			// grew while wheeling...
			readWorld().then((grown) => {
				expect(grown.marginTop, "grew while panning").to.be.greaterThan(
					marginTop,
				);
			});
			// ...and settled once the wheel stopped
			cy.wait(900);
			readWorld().then((settled) => {
				expect(
					Math.abs(settled.marginTop - marginTop),
					"retracted to the floor",
				).to.be.lessThan(4);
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
		patchEl().trigger("wheel", { deltaY: 200, force: true });
		cy.wait(120);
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

	it("held marquee near the right edge scrolls right with a ramping speed", () => {
		// speed ramps up from the floor on a sustained hold — early ticks stay small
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
			cy.get("#patch")
				.trigger("mousedown", pt[0], pt[1], { button: 0 })
				.trigger("mousemove", pt[0], pt[1], { button: 0, force: true });
			cy.wait(400);
			readLeft().then((v) => {
				s1 = v;
			});
			cy.wait(1100);
			readLeft().then((s2) => {
				cy.get("#patch").trigger("mouseup", pt[0], pt[1], {
					button: 0,
					force: true,
				});
				expect(s1 - s0, "scrolling started").to.be.greaterThan(5);
				expect(s2 - s0, "a held edge drag travels").to.be.greaterThan(50);
				expect(
					s2 - s1,
					"speed ramps up the longer the edge is held",
				).to.be.greaterThan((s1 - s0) * 1.5);
			});
		});
	});

	it("a brief stray drag near the edge only crawls", () => {
		// a hold shorter than the ramp's warm-up crawls instead of flying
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
				.trigger("mousemove", pt[0], pt[1], { button: 0, force: true });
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
			cy.wait(700);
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
		// both axes engage at once near a corner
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
				.trigger("mousedown", pt[0], pt[1], { button: 0 })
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

	it("expanding in each direction then returning stays smooth and settles", () => {
		const TICK = 250;
		const TICKS = 8;

		const ref = () =>
			modules().first().then(($m) => {
				const box = $m[0].getBoundingClientRect();
				return { top: box.top, left: box.left };
			});

		const tick = (
			axis: "up" | "down" | "left" | "right",
		): Cypress.Chainable<number> => {
			const dy = axis === "up" ? -TICK : axis === "down" ? TICK : 0;
			const dx = axis === "left" ? -TICK : axis === "right" ? TICK : 0;
			return ref().then((before) => {
				patchEl().trigger("wheel", { deltaX: dx, deltaY: dy, force: true });
				patchEl().then(($el) => {
					const el = $el[0] as HTMLElement;
					if (dy) el.scrollTop = Math.max(0, el.scrollTop + dy);
					if (dx) el.scrollLeft = Math.max(0, el.scrollLeft + dx);
				});
				return cy.wait(30).then(() => ref()).then((after) => {
					if (dy) return after.top - before.top;
					return after.left - before.left;
				});
			});
		};

		const phase = (edge: "top" | "left" | "right" | "bottom", axis: "up" | "down" | "left" | "right", away: "up" | "down" | "left" | "right") => {
			let start = { top: 0, left: 0, scrollTop: 0, scrollLeft: 0, marginTop: 0, marginLeft: 0 };
			return readWorld().then((w) => {
				start = {
					...start,
					scrollTop: w.scrollTop,
					scrollLeft: w.scrollLeft,
					marginTop: w.marginTop,
					marginLeft: w.marginLeft,
				};
				return ref().then((r) => {
					start = { ...start, top: r.top, left: r.left };
					patchEl().scrollTo(edge);
					return cy.wait(80);
				});
			}).then(() => {
				const deltas: number[] = [];
				const run = (): Cypress.Chainable<void> => {
					if (deltas.length >= TICKS) return cy.wrap(null);
					return tick(axis).then((d) => {
						deltas.push(d);
						return run();
					});
				};
				return run().then(() => {
					for (const d of deltas) {
						expect(Math.abs(d), `smooth tick toward ${edge} (got ${d})`).to.be.lessThan(TICK + 80);
					}
				});
			}).then(() => {
				const runBack = (n: number): Cypress.Chainable<void> => {
					if (n >= TICKS) return cy.wrap(null);
					return tick(away).then(() => runBack(n + 1));
				};
				return runBack(0);
			}).then(() => {
				// a user returning to center scrolls back through the whole
				// prepaid transient space; emulate that accounting (restore =
				// start + whatever extra is still grown) before settle runs
				return readWorld().then((w) => {
					const extraY = w.marginTop - start.marginTop;
					const extraX = w.marginLeft - start.marginLeft;
					patchEl().then(($el) => {
						const el = $el[0] as HTMLElement;
						el.scrollTop = start.scrollTop + extraY;
						el.scrollLeft = start.scrollLeft + extraX;
					});
				});
			}).then(() => cy.wait(900)).then(() => readWorld()).then((w) => {
				expect(Math.abs(w.scrollTop - start.scrollTop), `scrollTop restored after ${edge}`).to.be.lessThan(60);
				expect(Math.abs(w.scrollLeft - start.scrollLeft), `scrollLeft restored after ${edge}`).to.be.lessThan(60);
				expect(Math.abs(w.marginTop - start.marginTop), `marginTop settled after ${edge}`).to.be.lessThan(4);
				expect(Math.abs(w.marginLeft - start.marginLeft), `marginLeft settled after ${edge}`).to.be.lessThan(4);
			});
		};

		phase("top", "up", "down")
			.then(() => phase("left", "left", "right"))
			.then(() => phase("right", "right", "left"))
			.then(() => phase("bottom", "down", "up"));
	});
});

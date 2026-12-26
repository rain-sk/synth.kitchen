
const SPEAKER = "#0_0_0";

const cable = () => cy.get("#connections [data-connection-key]");

const cablePath = ($el: JQuery<HTMLElement>) =>
	($el[0] as unknown as SVGPathElement).getAttribute("d");

const clickCable = (options: Partial<Cypress.ClickOptions> = {}) =>
	cy.window().then((win) => {
		const hit = win.document.querySelector(
			"#connections [data-connection-key] .cable-hit",
		) as SVGPathElement;

		const stroke = () =>
			(hit
				.closest("[data-connection-key]")!
				.querySelector(".cable-accent")!.getAttribute("d") as string)
				.match(/-?\d+(\.\d+)?/g)!
				.map(Number);

		const centreIn = () => {
			const svg = win.document.getElementById("connections")!.getBoundingClientRect();
			const [x1, y1, x2, y2] = stroke();
			return [
				svg.left + (x1 + x2) / 2,
				svg.top + (y1 + y2) / 2,
			] as [number, number];
		};

		const patch = win.document.getElementById("patch") as HTMLElement;
		const [midX, midY] = centreIn();

		patch.scrollTop += midY - win.innerHeight / 2;
		patch.scrollLeft += midX - win.innerWidth / 2;

		return cy.wait(100).then(() => {
			const svg = win.document.getElementById("connections")!.getBoundingClientRect();
			const box = hit.getBoundingClientRect();
			const [x1, y1, x2, y2] = stroke();
			const cable = hit.closest("[data-connection-key]") as HTMLElement;

			const point = Array.from({ length: 40 }, (_, i) => (i + 1) / 41)
				.map((t) => [
					Math.round(svg.left + x1 + (x2 - x1) * t),
					Math.round(svg.top + y1 + (y2 - y1) * t),
				])
				.filter(
					([x, y]) =>
						x > 0 && y > 0 && cable.contains(win.document.elementFromPoint(x, y)),
				);

			expect(point, "an exposed point on the cable stroke").to.not.be.empty;

			cy.wrap(hit).click(point[0][0] - box.left, point[0][1] - box.top, {
				...options,
				force: true,
			});
		});
	});

const oscillatorOutput = () =>
	cy
		.get('.connector[aria-roledescription="output connector"]')
		.then(($c) => {
			const extra = $c.toArray().filter((el) => el.id !== "0_1_0");
			expect(extra.length, "oscillator output").to.be.greaterThan(0);
			return `#${extra[0].id}`;
		});

const connect = () =>
	oscillatorOutput().then((out) => {
		cy.get(out).click();
		cy.get(SPEAKER).click();
		return cy.get(out);
	});

const centre = (sel: string) =>
	cy.window().then((win) => {
		const escaped = "#" + win.CSS.escape(sel.slice(1));
		const box = win.document.querySelector(escaped)!.getBoundingClientRect();
		return {
			x: box.left + box.width / 2,
			y: box.top + box.height / 2,
		};
	});

const firePointer = (
	win: Window & typeof globalThis,
	target: EventTarget,
	type: string,
	x: number,
	y: number,
) => {
	target.dispatchEvent(
		new win.PointerEvent(type, {
			pointerType: "mouse",
			button: 0,
			clientX: x,
			clientY: y,
			bubbles: true,
		}),
	);
};

const waitScrollStable = (deadline: number): Cypress.Chainable<void> =>
	cy.window().then((win) => {
		const p = win.document.getElementById("patch")!;
		const key = `${p.scrollTop}:${p.scrollLeft}`;
		const prev = (win as any).__prevScrollKey;
		(win as any).__prevScrollKey = key;
		if (prev === key || Date.now() > deadline) return;
		cy.wait(150);
		return waitScrollStable(deadline);
	});

const fitModulesInView = (): Cypress.Chainable<any> =>
	waitScrollStable(Date.now() + 4000).then(() =>
		cy.get("#patch").then(($patch) => {
			const patch = $patch[0] as HTMLElement;
			const mods = Array.from(
				patch.querySelectorAll<HTMLElement>("#module-canvas > div"),
			);
			if (!mods.length) return;
			let minX = Infinity,
				minY = Infinity,
				maxX = -Infinity,
				maxY = -Infinity;
			for (const m of mods) {
				const r = m.getBoundingClientRect();
				minX = Math.min(minX, r.left + patch.scrollLeft);
				minY = Math.min(minY, r.top + patch.scrollTop);
				maxX = Math.max(maxX, r.right + patch.scrollLeft);
				maxY = Math.max(maxY, r.bottom + patch.scrollTop);
			}
			patch.scrollTo(
				(minX + maxX) / 2 - patch.clientWidth / 2,
				(minY + maxY) / 2 - patch.clientHeight / 2,
			);
		}),
	);

const dragFromTo = (
	from: string,
	to: { x: number; y: number },
	toSel?: string,
) =>
	centre(from).then((a) => {
		cy.window().then((win) => {
			(win as any).__prevScrollKey = null;
			firePointer(
				win,
				win.document.querySelector("#" + win.CSS.escape(from.slice(1)))!,
				"pointerdown",
				a.x,
				a.y,
			);
		});
		const target = toSel
			? waitScrollStable(Date.now() + 3000).then(() => centre(toSel))
			: cy.wrap(to);
		return target.then((b) => {
			cy.window().then((win) => {
				const body = win.document.body;
				firePointer(win, body, "pointermove", (a.x + b.x) / 2, (a.y + b.y) / 2);
				firePointer(win, body, "pointermove", b.x, b.y);
				firePointer(win, body, "pointerup", b.x, b.y);
			});
		});
	});

context("patch: cables", () => {
	beforeEach(() => {
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);
	});

	it("draws a cable element per connection", () => {
		cable().should("have.length", 0);

		connect().then((out) => {
			cable().should("have.length", 1);
			cable().should("have.attr", "data-output-key", out[0].id);
			cable().should("have.attr", "data-input-key", "0_0_0");
			cable().should("have.attr", "aria-label");
		});
	});

	it("auto-selects a cable when it is created", () => {
		connect().then(() => {
			cable().should("have.attr", "aria-pressed", "true");
		});
	});

	it("shift-click selects a cable instead of undoing its own focus", () => {
		connect().then(() => {
			cy.get("body").type("{esc}");
			cable().should("have.attr", "aria-pressed", "false");

			cy.get("body").type("{shift}", { release: false });
			clickCable({ shiftKey: true });
			cy.get("body").type("{shift}");

			cable().should("have.attr", "aria-pressed", "true");
		});
	});

	it("activates a connector that already has a cable plugged in", () => {
		connect().then(() => {
			cy.get("body").type("{esc}");

			cable().should("have.attr", "aria-pressed", "false");

			cy.get(SPEAKER).click();

			cy.get(SPEAKER).should("have.class", "active");
			cable().should("have.attr", "aria-pressed", "false");
		});
	});

	it("is reachable by keyboard", () => {
		connect().then(() => {
			cable().should("have.attr", "role", "button");
			cable().should("have.attr", "tabindex", "0");
			cable().focus().should("have.focus");
		});
	});

	it("selects a cable by focusing it, no key needed", () => {
		connect().then(() => {
			cable().should("have.attr", "aria-pressed", "true");

			cy.get("body").type("{esc}");

			cable().should("have.attr", "aria-pressed", "false");

			cable().focus();

			cable().should("have.attr", "aria-pressed", "true");
		});
	});

	it("returns focus to the output connector when its cable is deleted", () => {
		connect().then((out) => {
			cable().focus();

			cy.get("body").type("{backspace}");

			cable().should("have.length", 0);
			cy.focused().should("have.id", out[0].id);
		});
	});

	it("returns focus to the canvas when escape clears selection", () => {
		connect().then(() => {
			cable().focus();

			cy.get("body").type("{esc}");

			cy.focused().should("have.id", "module-canvas");
		});
	});

	it("toggles selection with shift-click", () => {
		connect().then(() => {
			cable().should("have.attr", "aria-pressed", "true");

			cy.get("body").type("{shift}", { release: false });
			clickCable({ shiftKey: true });
			cy.get("body").type("{shift}");

			cable().should("have.attr", "aria-pressed", "false");
		});
	});

	it("marks the far end of a cable attached to the active connector", () => {
		connect().then((out) => {
			cy.get("body").type("{esc}");

			cy.wrap(out).click();

			cy.get(SPEAKER).should("have.class", "connected");
		});
	});

	it("skips a cable whose connector button is gone instead of crashing", () => {
		connect().then(() => {
			cable().should("have.length", 1);

			cable()
				.first()
				.then(($el) => {
					const inputKey = $el.attr("data-input-key") as string;

					cy.window().then((win) => {
						win.document.getElementById(inputKey)!.remove();

						cy.get("body").type("{esc}");

						cy.get("#patch").should("exist");
						cy.get("#connections").should("exist");
						cy.get("#save-to-cloud").should("exist");
						cy.get("#0").should("exist");
						cable().should("have.length", 0);
					});
				});
		});
	});

	it("does not offer to add a module when a cable is clicked", () => {
		connect().then(() => {
			cy.get("#add-module").should("not.exist");

			clickCable();

			cy.get("#add-module").should("not.exist");
			cable().should("have.attr", "aria-pressed", "true");
		});
	});

	it("ships a hover affordance for cables", () => {
		connect().then(() => {
			cy.get("#connections [data-connection-key] .cable-accent").should(
				"have.css",
				"stroke-width",
				"3px",
			);

			cy.document().then((doc) => {
				const rules = Array.from(doc.styleSheets)
					.flatMap((sheet) => Array.from(sheet.cssRules))
					.map((rule) => rule.cssText)
					.join("\n");

				expect(rules, ":hover accent").to.contain(".cable:hover .cable-accent");
				expect(rules, ":hover halo").to.contain(".cable:hover .cable-halo");
			});
		});
	});

	it("never shrinks the hit stroke for hover or focus feedback", () => {
		connect().then(() => {
			cy.get("#connections [data-connection-key] .cable-hit").should(
				"have.css",
				"stroke-width",
				"18px",
			);
			cy.get("#connections [data-connection-key] .cable-halo").should(
				"have.css",
				"stroke-width",
				"14px",
			);

			cy.document().then((doc) => {
				const rules = Array.from(doc.styleSheets)
					.flatMap((sheet) => Array.from(sheet.cssRules))
					.map((rule) => (rule as CSSStyleRule).selectorText ?? "")
					.filter(Boolean);

				const touchingHit = rules.filter((sel) => /\.cable:(hover|focus-visible|selected) \.cable-hit/.test(sel));

				expect(touchingHit, "no state rule may restyle the hit stroke").to.be.empty;
				expect(rules, "hover feedback lives on the halo").to.include(".cable:hover .cable-halo");
				expect(rules, "focus feedback lives on the halo").to.include(
					".cable:focus-visible .cable-halo",
				);
			});
		});
	});

	it("anchors the cable layer inside the scrolled content", () => {
		cy.get("#world > #connections").should("exist");

		cy.get("#connections").should(($el) => {
			expect(getComputedStyle($el[0]).position, "layer sits in the scroll world").to.eq(
				"absolute",
			);
		});
	});

	it("scrolls with the canvas instead of tracking the viewport", () => {
		connect().then(() => {
			cy.get("#connections [data-connection-key] .cable-hit").then((hit) => {
				cy.get("#patch").then(($p0) => {
					// the world floor is finite (growth is wheel-driven), so park
					// the scroll where the full 200px step fits instead of
					// clamping at maxScroll; baseline measured after the park
					const el = $p0[0] as HTMLElement;
					el.scrollTop = 100;
					const before = cablePath(hit);
					const topBefore = hit[0].getBoundingClientRect().top;
					el.scrollTop += 200;

					cy.get("#connections [data-connection-key] .cable-hit").should(
						($el) => {
							expect(cablePath($el), "endpoints stay in world space").to.eq(
								before,
							);

							const topAfter =
								($el[0] as HTMLElement).getBoundingClientRect().top;
							expect(topAfter, "cable scrolls with content").to.be.closeTo(
								topBefore - 200,
								1,
							);
						},
					);
				});
			});
		});
	});

	it("keeps a selected module above the cable layer", () => {
		connect();

		cy.get("#0 h2").click();
		cy.get("#0").should("have.class", "selected");

		cy.get("#0").then(($module) => {
			cy.get("#connections").then(($layer) => {
				const moduleZ = parseFloat(getComputedStyle($module[0]).zIndex);
				const layerZ = parseFloat(getComputedStyle($layer[0]).zIndex);

				expect(moduleZ, "selected module must stay above #connections").to.be.greaterThan(layerZ);
			});
		});
	});

	it("selects exactly one cable when the keyboard moves focus between cables", () => {
		fitModulesInView();
		cy.get("#patch").click(40, 240);
		cy.get("#add-module").select("DELAY");
		cy.get("#module-canvas > div").should("have.length", 3);
		fitModulesInView();

		cy.get('.connector[aria-roledescription="output connector"]').then(($outputs) => {
			cy.get(`#${$outputs[0].id}`).click({ force: true });
			cy.get('.connector[aria-roledescription="input connector"]').eq(0).click({ force: true });

			cy.get(`#${$outputs[1].id}`).click({ force: true });
			cy.get('.connector[aria-roledescription="input connector"]').eq(1).click({ force: true });

			cable().should("have.length", 2);

			cable().eq(0).focus();
			cy.focused().should("have.attr", "data-connection-key");
			cy.get("[data-connection-key][data-selected=true]").should("have.length", 1);

			cable().eq(1).focus();
			cy.focused().should("have.attr", "data-connection-key");
			cy.get("[data-connection-key][data-selected=true]").should("have.length", 1);

			cy.get("body").type("{shift}", { release: false });

			cable().eq(0).focus();

			cy.focused().should("have.attr", "data-connection-key");

			cy.get("[data-connection-key][data-selected=true]").should("have.length", 1);

			cy.get("body").type("{shift}");
		});
	});

	it("connects by dragging from an output connector to an input connector", () => {
		cable().should("have.length", 0);
		fitModulesInView();

		oscillatorOutput().then((out) => {
			cy.get(out)
				.closest("#module-canvas > div")
				.then(($m) => {
					const before = $m[0].getAttribute("style");
					centre(out).then((a) => {
						centre(SPEAKER).then((b) => {
							dragFromTo(out, b, SPEAKER);
							cable().should("have.length", 1);
							cy.get(out)
								.closest("#module-canvas > div")
								.should(($m2) => {
									expect($m2[0].getAttribute("style")).to.equal(before);
								});
						});
					});
				});
		});
	});

	it("dragging a connector onto nothing leaves no cable and no active connector", () => {
		cable().should("have.length", 0);

		oscillatorOutput().then((out) => {
			centre(out).then((a) => {
				cy.get(out).trigger("pointerdown", {
					button: 0,
					clientX: a.x,
					clientY: a.y,
					bubbles: true,
				});
				cy.get("body").trigger("pointermove", {
					clientX: a.x + 40,
					clientY: a.y + 40,
					bubbles: true,
				});
				cy.get("body").trigger("pointerup", {
					clientX: a.x + 40,
					clientY: a.y + 40,
					bubbles: true,
				});
				cable().should("have.length", 0);
				cy.get(out).should("not.have.class", "active");
			});
		});
	});

});

context("patch: pending cable vs scroll", () => {
	beforeEach(() => {
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);
	});

	it("the rubber band tracks the pointer through a scroll", () => {
		cy.get('.connector[aria-roledescription="output connector"]')
			.first()
			.then(($out) => {
				const box = $out[0].getBoundingClientRect();
				const ax = box.left + box.width / 2;
				const ay = box.top + box.height / 2;

				cy.window().then((win) => {
					const body = win.document.body;
					firePointer(win, $out[0], "pointerdown", ax, ay);
					firePointer(win, body, "pointermove", ax + 40, ay + 40);
					firePointer(win, body, "pointermove", ax + 80, ay + 80);
				});

				cy.get("[data-rubber-band]").should("exist");
				cy.get("[data-rubber-band]").then(($band) => {
					const d0 = $band.attr("d")!;

					cy.window().then((win) => {
					const p = win.document.getElementById("patch")!;
					const sl0 = p.scrollLeft;
					const st0 = p.scrollTop;

					p.dispatchEvent(
						new win.WheelEvent("wheel", {
							deltaX: 150,
							deltaY: 300,
							bubbles: true,
							cancelable: true,
						}),
					);

					waitScrollStable(Date.now() + 3000).then(() => {
						const sl1 = p.scrollLeft;
						const st1 = p.scrollTop;
						expect(sl1, "the scroll actually moved").to.not.eq(sl0);

						cy.get("[data-rubber-band]").then(($band2) => {
							const parse = (d: string): number[] =>
								d
									.replace(/^M /, "")
									.split(" L ")
									.flatMap((v) => v.split(" ").map(Number));
							const a = parse(d0);
							const b = parse($band2.attr("d")!);
							expect(b[0] - a[0], "free end x follows scrollLeft").to.be.closeTo(
								sl1 - sl0,
								2,
							);
							expect(b[1] - a[1], "free end y follows scrollTop").to.be.closeTo(
								st1 - st0,
								2,
							);
							expect(b[2], "anchored end stays put").to.eq(a[2]);
							expect(b[3]).to.eq(a[3]);
						});
					});
					});
				});
			});
	});
});

export {};

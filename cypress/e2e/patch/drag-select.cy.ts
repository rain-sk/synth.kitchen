

const SPEAKER_INPUT = "#0_0_0";

const output = () =>
	cy.get('.connector[aria-roledescription="output connector"]').first();

const dragSelect = (from: [number, number], to: [number, number]) =>
	cy
		.get("#patch")
		.trigger("mousedown", from[0], from[1], { button: 0 })
		.trigger("mousemove", to[0], to[1], { button: 0 })
		.trigger("mouseup", to[0], to[1], { button: 0 });

context("patch: drag select survives missing DOM", () => {
	beforeEach(() => {
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);

		output().click();
		cy.get(SPEAKER_INPUT).click();
		cy.get("#connections [data-connection-key]").should("have.length", 1);
	});

	it("ignores a connection whose connector element is gone", () => {
		cy.get("#connections [data-connection-key]")
			.first()
			.then(($cable) => {
				const inputKey = $cable.attr("data-input-key") as string;

				cy.window().then((win) => {
					expect(
						win.document.getElementById(inputKey),
						"the connector is in the DOM before we take it away",
					).to.not.be.null;

					win.document.getElementById(inputKey)!.remove();

					dragSelect([40, 40], [700, 520]);

					cy.get("#patch").should("exist");
					cy.get(".crash").should("not.exist");
					cy.get(".module").should("have.length", 2);
					cy.get("#connections").should("exist");
				});
			});
	});

	it("ignores modules when the nav is not in the DOM", () => {
		cy.window().then((win) => {
			win.document.getElementsByTagName("nav")[0].remove();

			dragSelect([40, 40], [700, 520]);

			cy.get("#patch").should("exist");
			cy.get(".crash").should("not.exist");
		});
	});

});

context("patch: stationary click near an edge stays a click", () => {
	beforeEach(() => {
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);
	});

	it("does not arm the marquee or the edge scroll until the pointer moves", () => {
		cy.get("#patch").then(($patch) => {
			const el = $patch[0];
			const x = el.clientWidth - 15;
			const y = el.clientHeight / 2;
			const sl0 = el.scrollLeft;

			cy.get("#patch")
				.trigger("mousedown", x, y, { button: 0 })
				.then(() => {
					cy.wait(700);
					cy.get("#patch").should("not.have.class", "selection-drag");
					cy.get("#patch").then(($held) => {
						expect(
							$held[0].scrollLeft,
							"no edge scroll during a stationary hold",
						).to.eq(sl0);
					});
				})
				.trigger("mouseup", x, y, { button: 0 });

			cy.get("#add-module").should("exist");
		});
	});

	it("a marquee dragged away from the edge does not scroll", () => {
		cy.get("#patch").then(($patch) => {
			const el = $patch[0];
			const x = el.clientWidth - 15;
			const y = el.clientHeight / 2;
			const sl0 = el.scrollLeft;

			cy.get("#patch")
				.trigger("mousedown", x, y, { button: 0 })
				.trigger("mousemove", x - 40, y, { button: 0, force: true });
			cy.wait(150);
			cy.get("#patch").trigger("mousemove", x - 90, y, {
				button: 0,
				force: true,
			});
			cy.wait(150);
			cy.get("#patch").trigger("mousemove", x - 140, y, {
				button: 0,
				force: true,
			});
			cy.wait(400);
			cy.get("#patch").then(($held) => {
				expect(
					$held[0].scrollLeft,
					"dragging away from the edge never scrolls toward it",
				).to.eq(sl0);
			});
			cy.get("#patch").trigger("mouseup", x - 140, y, {
				button: 0,
				force: true,
			});
		});
	});

	it("reversing past the press point starts scrolling toward the edge", () => {
		cy.get("#patch").then(($patch) => {
			const el = $patch[0];
			const x = 15;
			const y = el.clientHeight / 2;
			el.scrollLeft = Math.min(
				3000,
				el.scrollWidth - el.clientWidth,
			);
			const sl0 = el.scrollLeft;

			cy.get("#patch")
				.trigger("mousedown", x, y, { button: 0 })
				.trigger("mousemove", x + 60, y, { button: 0, force: true });
			cy.wait(150);
			cy.get("#patch").then(($dragging) => {
				expect(
					$dragging[0].scrollLeft,
					"dragging away from the edge does not scroll",
				).to.eq(sl0);
			});
			cy.get("#patch").trigger("mousemove", x + 20, y, {
				button: 0,
				force: true,
			});
			cy.wait(150);
			cy.get("#patch").trigger("mousemove", x - 30, y, {
				button: 0,
				force: true,
			});
			cy.wait(400);
			cy.get("#patch").then(($scrolling) => {
				const sl1 = $scrolling[0].scrollLeft;
				expect(sl1, "reversing past the press scrolls toward the edge").to.be.lessThan(
					sl0 - 10,
				);
				expect(
					$scrolling[0].classList.contains("selection-drag"),
					"the marquee stays active while scrolling",
				).to.be.true;
			});
			cy.get("#patch").trigger("mouseup", x - 30, y, {
				button: 0,
				force: true,
			});
			cy.wait(300);
			cy.get("#patch").then(($a) => {
				const before = $a[0].scrollLeft;
				cy.wait(300);
				cy.get("#patch").then(($b) => {
					expect(
						$b[0].scrollLeft,
						"mouse-up stops the scroll",
					).to.eq(before);
				});
			});
		});
	});

	it("a marquee dragged toward the edge grows the world", () => {
		cy.get("#patch").then(($patch) => {
			const el = $patch[0];
			const y = 450;
			el.scrollLeft = 40;
			const world = el.querySelector("#world") as HTMLElement;
			const ml0 = parseFloat(world.style.marginLeft) || 0;

			cy.get("#patch")
				.trigger("mousedown", 85, y, { button: 0 })
				.trigger("mousemove", 80, y, { button: 0, force: true });
			cy.window().then((win) => {
				const p = win.document.getElementById("patch")!;
				let n = 0;
				const iv = win.setInterval(() => {
					n += 1;
					p.dispatchEvent(
						new win.MouseEvent("mousemove", {
							clientX: Math.max(2, 80 - n * 4),
							clientY: y,
							button: 0,
							bubbles: true,
						}),
					);
					if (n >= 45) win.clearInterval(iv);
				}, 40);
			});
			cy.wait(1800);
			cy.get("#patch").then(($el2) => {
				const w = $el2[0].querySelector("#world") as HTMLElement;
				const ml1 = parseFloat(w.style.marginLeft) || 0;
				expect(
					ml1,
					"the world grew while the marquee was dragged toward the edge",
				).to.be.greaterThan(ml0);
				cy.get("#patch").trigger("mouseup", 5, y, {
					button: 0,
					force: true,
				});
			});
		});
	});
});

export {};

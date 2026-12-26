const SPEAKER_INPUT = "#0_0_0";
const OSC = "#module-canvas > div:not(#0)";

const output = () =>
	cy.get('.connector[aria-roledescription="output connector"]').first();

const positionOf = (selector: string) =>
	cy
		.get(selector)
		.should(($el) => {
			expect($el[0].style.left, "position painted").to.not.equal("");
		})
		.then(($el) => {
			const el = $el[0] as HTMLElement;
			return [parseFloat(el.style.left), parseFloat(el.style.top)];
		});

const radius = (selector: string) =>
	positionOf(selector).then((p) => Math.hypot(p[0], p[1]));

const renderOrder = () =>
	cy
		.get("#module-canvas > div")
		.then((divs) => Array.from(divs, (div) => div.id));

context("module reordering", () => {
	beforeEach(() => {
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);

		output().click();
		cy.get(SPEAKER_INPUT).click();
		cy.get("#connections [data-connection-key]").should("have.length", 1);
	});

	it("keeps components mounted as render order changes", () => {
		radius("#0").then((speakerRadius) => {
			radius(OSC).then((oscRadius) => {
				expect(
					speakerRadius,
					"the output module starts further from the origin",
				).to.be.greaterThan(oscRadius);
			});
		});

		let oscElement: HTMLElement;
		let oscText: string;
		cy.get(OSC).then(($el) => {
			oscElement = $el[0];
			oscText = $el.text();
		});

		const settle = (): Cypress.Chainable<void> =>
			cy.window().then((win) => {
				const p = win.document.getElementById("patch")!;
				const key = `${p.scrollTop}:${p.scrollLeft}`;
				const prev = (win as any).__reorderPrevScroll;
				(win as any).__reorderPrevScroll = key;
				if (prev === key) return;
				cy.wait(150);
				return settle();
			});
		settle();

		positionOf(OSC).then((start) => {
			const away = start[0] < 0 ? "{leftarrow}" : "{rightarrow}";
			const expected = start[0] < 0 ? -900 : 900;
			return cy
				.get(OSC)
				.click(20, 8)
				.should("have.class", "selected")
				.type(away.repeat(60))
				.then(() => positionOf(OSC))
				.then((end) => {
					expect(
						end[0] - start[0],
						`arrow steps moved the oscillator away from the origin (dx=${end[0] - start[0]}, dy=${end[1] - start[1]})`,
					).to.be.closeTo(expected, 15);
					return renderOrder();
				})
				.then(($order) => {
					expect($order[0], "output moves ahead in the sort").to.equal("0");
					expect($order[1], "oscillator reorders behind").to.equal(
						oscElement.id,
					);
					return cy.get(OSC);
				})
				.then(($el) => {
					expect(
						$el[0],
						"reordering must not remount the oscillator",
					).to.equal(oscElement);
					expect($el.text(), "internal text survives reorder").to.equal(
						oscText,
					);
					return cy
						.get("#connections [data-connection-key]")
						.should("have.length", 1);
				});
		});
	});
});

export {};

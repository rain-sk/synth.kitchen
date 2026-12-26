const EMAIL = "e2e-escape-scroll@synth.kitchen";
const PASSWORD = "***";
const SEEDED_SLUG = "agile-able-attitude-c090f09e";

const modules = () => cy.get("#module-canvas > div");

const growWorldAndPark = () => {
	cy.get("#patch").scrollTo("bottom");
	cy.get("#patch").should(($el) => {
		const el = $el[0];
		expect(el.scrollHeight, "world grew — canvas is scrollable").to.be.greaterThan(
			el.clientHeight + 50,
		);
	});
	cy.get("#patch").scrollTo(0, 200);
	cy.get("#patch").then(($el) => {
		expect($el[0].scrollTop, "parked at a known offset").to.be.greaterThan(0);
	});
};

const readScrollTop = () =>
	cy.get("#patch").then(($el) => {
		cy.wait(400);
		return cy.get("#patch").then(($el2) => $el2[0].scrollTop);
	});

describe("patch: programmatic focus never scrolls the canvas", () => {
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

	it("Escape with a connector focused keeps the viewport put", () => {
		growWorldAndPark();

		// baseline AFTER the click: the runner's actionability scroll moves the
		// viewport to the connector (world offset keeps content out of the parked
		// view) — the contract is that nothing moves after THAT point.
		cy.get("button.connector").first().click();
		cy.focused().should("have.class", "connector");

		let before: number;
		readScrollTop().then((v) => {
			before = v;
		});

		cy.get("body").type("{esc}");

		cy.get("#patch").then(($el) => {
			expect($el[0].scrollTop, "viewport did not jump").to.equal(before);
		});
		cy.focused().should("have.attr", "id", "module-canvas");
	});

	it("deleting a focused cable moves focus without scrolling", () => {
		growWorldAndPark();
		cy.get("[data-connection-key]")
			.first()
			.then(($cable) => {
				$cable[0].focus();
				return $cable.attr("data-connection-key") as string;
			})
			.then((key) => {
				// baseline AFTER focus lands: the runner's scroll-into-view for the
				// focus is not the app's doing (world offset keeps content out of
				// the parked view) — the contract is no movement after THAT point.
				cy.focused().should("have.attr", "data-connection-key", key);
				let before: number;
				readScrollTop().then((v) => {
					before = v;
				});
				cy.get("body").type("{del}");
				cy.get(`[data-connection-key="${key}"]`).should("not.exist");
				cy.wait(400);
				cy.get("#patch").then(($el) => {
					expect($el[0].scrollTop, "viewport did not jump").to.equal(before);
				});
			});
	});
});
export {};

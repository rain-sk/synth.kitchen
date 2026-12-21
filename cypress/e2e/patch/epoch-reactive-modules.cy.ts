const draftKey = (id = "new") => `synth.kitchen:draft:${id}`;
const EMAIL = "e2e-epoch@synth.kitchen";
const SEEDED_SLUG = "agile-able-attitude-c090f09e";

const storage = () =>
	cy.getAllLocalStorage().then(
		(result) => result[Cypress.config("baseUrl") as string] ?? {},
	);

describe("patch: epoch-reactive modules", () => {
	beforeEach(() => {
		cy.clearAllLocalStorage();
		(cy as any).visitEditor("/patch/new?blank=1");
		cy.get("#module-canvas", { timeout: 20000 }).should("exist");
	});

	it("module components survive a load and a revert without crashing", () => {
		cy.get("#module-canvas > div").should("have.length", 1);
		cy.get("#module-canvas > div").each(($el) => {
			$el.attr("data-generation-tag", "survivor");
		});

		cy.get("#patch").click(140, 420);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);

		cy.get("#draft-reset").should("be.enabled");
		cy.get("#draft-reset").click();

		cy.get("#module-canvas > div", { timeout: 10000 }).should(
			"have.length",
			1,
		);

		cy.get(
			'#module-canvas > div[data-generation-tag="survivor"]',
			{ timeout: 10000 },
		).should("exist");
		cy.get("#crash-canvas").should("not.exist");
		cy.window().then((win) => {
			const crash = (win as any).__synthCrash;
			expect(crash, "no canvas crash across the epoch turns").to.not
				.exist;
		});

		storage().then((store) => {
			expect(store, "revert discarded the draft").to.not.have.key(
				draftKey(),
			);
		});
	});

	it("re-registered connectors resolve to the live graph after a revert", () => {
		cy.deleteUserByApi(EMAIL, "password123");
		cy.loginByApi(EMAIL, "password123");
		(cy as any).visitEditor(`/patch/${SEEDED_SLUG}`);
		cy.wait(600);
		cy.get("#module-canvas > div").should("have.length.gt", 1);

		cy.get("#module-canvas > div").its("length").then((count: number) => {
			cy.get("#patch").click(140, 420);
			cy.get("#add-module").select("OSCILLATOR");
			cy.get("#module-canvas > div").should("have.length", count + 1);

			cy.get("#draft-reset").should("be.enabled");
			cy.get("#draft-reset").click();

			cy.get("#module-canvas > div", { timeout: 10000 }).should(
				"have.length",
				count,
			);
			cy.wait(500);
			cy.window().then((win) => {
				expect(
					(win as any).__staleConnector,
					"no connector re-registered into a destroyed graph",
				).to.not.exist;
			});
		});
	});

	it("connectors stay live after an epoch turn", () => {
		cy.get("#patch").click(140, 420);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);

		cy.get("#0 .connector").should("exist");

		cy.get("#draft-reset").should("be.enabled");
		cy.get("#draft-reset").click();
		cy.get("#module-canvas > div", { timeout: 10000 }).should("have.length", 1);

		cy.get("#0 .connector").should("exist");
		cy.get("#0 .connector").first().click({ force: true });
		cy.get("#crash-canvas").should("not.exist");
		cy.window().then((win) => {
			expect(
				(win as any).__synthCrash,
				"no crash on connector click",
			).to.not.exist;
		});
	});
});
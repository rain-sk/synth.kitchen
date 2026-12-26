const draftKey = (id = "new") => `synth.kitchen:draft:${id}`;

const storage = () =>
	cy.getAllLocalStorage().then(
		(result) => result[Cypress.config("baseUrl") as string] ?? {},
	);

const speakerPosition = () =>
	cy
		.get("#0")
		.should(($el) => {
			expect($el[0].style.left, "position painted").to.not.equal("");
		})
		.then(($el) => {
			const el = $el[0] as HTMLElement;
			return [parseFloat(el.style.left), parseFloat(el.style.top)];
		});

describe("patch drafts: a fresh /patch/new", () => {
	beforeEach(() => {
		cy.clearAllLocalStorage();
		(cy as any).visitEditor("/patch/new");
		cy.get("#patch", { timeout: 20000 }).should("exist");
	});

	it("offers no revert until the output module has been moved", () => {
		cy.get("#draft-reset").should("be.disabled");

		cy.wait(1500);

		cy.get("#draft-reset").should("be.disabled");
		storage().then((store) =>
			expect(store[draftKey()], "an untouched new patch writes no draft").to.be
				.undefined,
		);

		cy.get("#0").focus().type("{rightarrow}");

		cy.get("#draft-reset", { timeout: 5000 }).should("be.enabled");
	});

	it("revert puts the output module back where it was", () => {
		speakerPosition().then((origin) => {
			cy.get("#0").focus().type("{rightarrow}{downarrow}");

			cy.get("#draft-reset", { timeout: 5000 }).should("be.enabled");

			speakerPosition().then((moved) => {
				expect(moved, "the keyboard moved the module").to.not.deep.equal(
					origin,
				);

				cy.get("#draft-reset").click();

				speakerPosition().then((restored) => {
					expect(
						restored,
						"revert restored the original position, not a recomputed one",
					).to.deep.equal(origin);
				});

				cy.get("#draft-reset", { timeout: 8000 }).should("be.disabled");
				storage().then((store) =>
					expect(store[draftKey()], "revert discarded the draft").to.be
						.undefined,
				);
			});
		});
	});

	it("reset keeps the viewport where the user left it", () => {
		let before: [number, number] = [0, 0];
		cy.get("#0").focus().type("{downarrow}{downarrow}");

		cy.get("#patch").then(($patch) => {
			const el = $patch[0];
			el.scrollLeft = 600;
			el.scrollTop = 400;
			before = [el.scrollLeft, el.scrollTop];
		});

		cy.get("#draft-reset").click();

		cy.get("#draft-reset", { timeout: 8000 }).should("be.disabled");
		cy.get("#patch").then(($patch) => {
			const el = $patch[0];
			expect(
				Math.abs(el.scrollLeft - before[0]),
				"horizontal view survives the reset",
			).to.be.lessThan(4);
			expect(
				Math.abs(el.scrollTop - before[1]),
				"vertical view survives the reset",
			).to.be.lessThan(4);
		});
	});

	it("revert restores every module to where it was, and keeps nothing added", () => {
		speakerPosition().then((origin) => {
			cy.get("#0").focus().type("{downarrow}{downarrow}");

			cy.get("#patch").click(140, 420);
			cy.get("#add-module").select("OSCILLATOR");
			cy.get("#module-canvas > div").should("have.length", 2);

			cy.get("#draft-reset").click();

			cy.get("#module-canvas > div").should("have.length", 1);
			speakerPosition().then((restored) => {
				expect(restored, "the output came back to its original spot").to.deep.equal(
					origin,
				);
			});
			cy.get("#draft-reset", { timeout: 8000 }).should("be.disabled");
		});
	});
});

export {};

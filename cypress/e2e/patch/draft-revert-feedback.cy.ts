const position = () =>
	cy
		.get("#0")
		.should(($el) => {
			expect($el[0].style.left, "module positioned").to.not.equal("");
		})
		.then(
			($el) =>
				[
					parseFloat($el[0].style.left),
					parseFloat($el[0].style.top),
				] as [number, number],
		);

describe("patch: draft revert feedback", () => {
	beforeEach(() => {
		cy.clearAllLocalStorage();
		cy.visitEditor("/patch/new?blank=1");
		cy.get("#0", { timeout: 15000 }).should("exist");
	});

	it("keeps the revert affordance until the patch is actually back", () => {
		let origin: [number, number];
		position().then((p) => {
			origin = p;
		});

		cy.get("#0").focus().type("{rightarrow}{downarrow}");
		cy.get("#draft-reset", { timeout: 8000 }).should("be.enabled");

		const ticks: { t: number; btn: boolean; pos: string }[] = [];
		let settleTime = -1;
		let t0 = 0;

		cy.get("#draft-reset").then(($btn) => {
			t0 = Date.now();
			cy.wrap($btn).click();
		});

		const poll = (n: number): Cypress.Chainable<void> => {
			if (settleTime >= 0 || n > 320) return cy.then(() => undefined);
			return cy
				.then(() => {
					const btn = document.querySelector("#draft-reset");
					const el = document.getElementById("0");
					const left = el?.style.left ?? "";
					const top = el?.style.top ?? "";
					const t = Date.now() - t0;
					ticks.push({
						t,
						btn: btn !== null,
						pos: left ? `${left},${top}` : "none",
					});
					if (el && left) {
						const [x, y] = [parseFloat(left), parseFloat(top)];
						const dx = Math.abs(x - origin[0]);
						const dy = Math.abs(y - origin[1]);
						if (dx < 0.5 && dy < 0.5) settleTime = t;
					}
					return new Promise<void>((resolve) =>
						setTimeout(resolve, 25),
					);
				})
				.then(() => poll(n + 1));
		};
		poll(0);

		cy.then(() => {
			const violations = ticks.filter((k) => !k.btn);
			const summary = `ticks=${ticks.length} settle=${settleTime}ms violations=${violations.length}${
				violations.length
					? ` first=+${violations[0].t}ms last=+${violations[
							violations.length - 1
						].t}ms window=${violations[violations.length - 1].t - violations[0].t}ms`
					: ""
			} origin=${JSON.stringify(origin)} settledPos=${
				ticks.length ? ticks[ticks.length - 1].pos : "n/a"
			}`;
			expect(
				settleTime,
				`revert must eventually apply — ${summary}`,
			).to.be.greaterThan(0);
			expect(violations, summary).to.have.length(0);
		});
	});
});
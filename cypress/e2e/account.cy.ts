const api = (path: string) => `${Cypress.expose("API_URL")}${path}`;

const EMAIL = "e2e-account@synth.kitchen";
const DELETE_EMAIL = "e2e-account-delete@synth.kitchen";
const SEEDED_SLUG = "agile-able-attitude-c090f09e";

describe("/account", () => {
	beforeEach(() => {
		cy.visit("/logout");
		cy.apiSignIn(EMAIL);
		cy.visit("/account");
	});

	after(() => {
		cy.deleteUserByApi(EMAIL);
		cy.deleteUserByApi(DELETE_EMAIL);
	});

	it("shows the signed-in identity", () => {
		cy.get("#account-email").should("have.text", EMAIL);
		cy.get("#account-status").should("have.text", "verified");
	});

	it("shows an inviting empty state for a new account", () => {
		cy.get("#account-patch-count").should("not.exist");
		cy.contains("no patches yet").should("exist");
		cy.contains("new patch").should("have.attr", "href", "/patch/new");
	});

	it("counts saved patches", () => {
		cy.request(api(`/patch?slug=${SEEDED_SLUG}`)).then((res) => {
			expect(res.body.patch.state, "seeded patch state").to.exist;
			return (cy as any).seedPatch(EMAIL, "password123", {
				state: res.body.patch.state,
			});
		});
		cy.visit("/account");
		cy.get("#account-patch-count").should("have.text", "1");
		cy.get(".account-tiles .k").should("have.text", "patch");
	});

	it("signs out from the account page", () => {
		cy.get("#account-signout").click();
		cy.url().should("include", "/login");
	});

	it("asks before deleting and backs out on cancel", () => {
		cy.get("#delete").click();
		cy.get("#confirm-delete").should("be.visible");
		cy.contains("delete your account?").should("exist");
		cy.contains("every patch you saved").should("exist");
		cy.get("#cancel-delete").click();
		cy.get("#delete").should("be.visible");
		cy.get("#confirm-delete").should("not.exist");
	});

	it("deletes the account after confirmation", () => {
		cy.visit("/logout");
		cy.apiSignIn(DELETE_EMAIL);
		cy.visit("/account");
		cy.get("#delete").click();
		cy.get("#confirm-delete").click();
		cy.url().should("include", "/login", {
			timeout: 10000,
		});
		cy.get("#account-email").should("not.exist");
	});
});
export {};

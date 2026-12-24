describe("nav profile menu", () => {
	it("signed-out nav keeps Sign in and About visible, no profile menu", () => {
		cy.visit("/");
		cy.get("#nav-login").should("be.visible");
		cy.contains("nav a", "About").should("be.visible");
		cy.get("#nav-profile").should("not.exist");
	});

	it("signed-in users get the profile menu; admins see the Admin item", () => {
		(cy as any).apiSignIn(`e2e-nav-${Date.now()}@synth.kitchen`);
		cy.visit("/");
		cy.get("#nav-profile").should("be.visible");
		cy.get(".nav-profile-menu").should("not.exist");

		cy.get("#nav-profile").click();
		cy.get("#nav-profile").should("have.attr", "aria-expanded", "true");
		cy.get(".nav-profile-menu").should("be.visible");
		cy.get("body > .nav-profile-menu").should("exist");
		cy.get(".nav-profile-menu").contains("Account").should("exist");
		cy.get(".nav-profile-menu").contains("Logout").should("exist");
		cy.get(".nav-profile-menu").contains("About").should("exist");
		cy.get(".nav-profile-menu").contains("Admin").should("not.exist");

		cy.get("body").click("bottomRight");
		cy.get(".nav-profile-menu").should("not.exist");

		cy.get("#nav-profile").click();
		cy.get("#nav-profile").type("{esc}");
		cy.get(".nav-profile-menu").should("not.exist");
		cy.focused().should("have.id", "nav-profile");
	});

	it("the Admin item only appears for admin accounts", () => {
		(cy as any).apiSignIn(`skci-admin-${Number(Cypress.expose("shardIndex")) || 1}@synth.kitchen`);
		cy.visit("/");
		cy.get("#nav-profile").click();
		cy.get(".nav-profile-menu").contains("Admin").should("exist");
		cy.get(".nav-profile-menu").contains("Admin").click();
		cy.location("pathname").should("eq", "/admin");
		cy.get("table.admin-stats-table", { timeout: 20000 }).should("have.length", 2);
	});
});
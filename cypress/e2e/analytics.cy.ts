describe("analytics instrumentation (anonymous)", () => {
	const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
	const META_KEYS = ["page", "referrer", "device", "browser"];

	beforeEach(() => {
		cy.intercept("POST", "**/api/analytics/event").as("analytics");
	});

	it("emits session_start + page_view with a persisted v4 visitor id, contract-only meta, no patch content", () => {
		cy.visit("/");

		cy.wait("@analytics", { timeout: 15000 })
			.its("request.body")
			.then((first: { type: string; visitorId: string; meta: Record<string, string> }) => {
				expect(first.type).to.equal("session_start");
				expect(first.visitorId).to.match(V4);
				Object.keys(first.meta ?? {}).forEach((k) => expect(META_KEYS).to.include(k));
				expect(Object.keys(first)).to.not.include("userId");

				cy.wait("@analytics", { timeout: 15000 })
					.its("request.body")
					.then((second: { type: string; visitorId: string }) => {
						expect(second.type).to.equal("page_view");
						expect(second.visitorId).to.equal(first.visitorId);
						const raw = JSON.stringify([first, second]);
						expect(raw).to.not.match(/modules|connections|"state"/);
					});
			});

		cy.reload();
		cy.window().then((win) => {
			expect(win.localStorage.getItem("synth.kitchen:visitor")).to.match(V4);
		});
	});

	it("pings patch_view on a seeded patch load and gate_hit on the anonymous save gate", () => {
		const seen: string[] = [];
		cy.intercept("POST", "**/api/analytics/event", (req) => {
			const body = req.body as { type: string; patchId?: string };
			seen.push(body.type);
			if (body.type === "patch_view") {
				expect(body.patchId).to.match(V4);
			}
			req.continue();
		}).as("analytics");

		cy.visitEditor("/patch/agile-able-attitude-c090f09e");

		cy.get("#save-to-cloud", { timeout: 20000 }).click();

		cy.wrap(seen)
			.should("include", "patch_view")
			.and("include", "gate_hit");
	});

	it("carries the visitor id into verify-code and maps the account at signup", () => {
		cy.intercept("POST", "**/api/auth/verify-code").as("verify");

		cy.visit("/login");
		cy.wait("@analytics", { timeout: 15000 });
		cy.window().then((win) => {
			expect(win.localStorage.getItem("synth.kitchen:visitor")).to.match(V4);
		});

		cy.register(`e2e-analytics-${Date.now()}@synth.kitchen`);

		cy.wait("@verify", { timeout: 30000 })
			.its("request.body")
			.then((body: { visitorId?: string }) => {
				expect(body.visitorId).to.match(V4);
			});

		cy.location("pathname").should("not.eq", "/login");
	});
});
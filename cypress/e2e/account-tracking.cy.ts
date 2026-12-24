describe("account tracking opt-out", () => {
	const ADMIN_EMAIL = `skci-admin-${Number(Cypress.expose("shardIndex")) || 1}@synth.kitchen`;
	const EMAIL = `e2e-tracking-${Date.now()}@synth.kitchen`;
	const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
	let jwt = "";
	let adminJwt = "";

	before(() => {
		cy.loginByApi(ADMIN_EMAIL).then((t) => {
			adminJwt = t as string;
		});
		cy.loginByApi(EMAIL).then((t) => {
			jwt = t as string;
		});
	});

	const injectJwt = (win: Window) => {
		win.localStorage.setItem("jwt", JSON.stringify(jwt));
	};

	const timelineFor = (visitorId: string) =>
		cy.request({
			url: `/api/admin/stats/timeline?visitor=${visitorId}`,
			headers: { Authorization: `Bearer ${adminJwt}` },
		});

	it("rejects an anonymous PATCH with 401", () => {
		cy.request({
			method: "PATCH",
			url: "/api/auth/user",
			body: { analyticsOptOut: true },
			failOnStatusCode: false,
		})
			.its("status")
			.should("eq", 401);
	});

	it("opt-out stops events, purges linked rows, and re-opt-in restores them", () => {
		const visitorId = crypto.randomUUID();
		expect(visitorId).to.match(V4);

		cy.request({
			method: "POST",
			url: "/api/beat",
			headers: { Authorization: `Bearer ${jwt}` },
			body: { visitorId, type: "page_view", meta: { page: "/tracking-test" } },
		})
			.its("status")
			.should("eq", 204);

		timelineFor(visitorId).then((res) => {
			expect(res.status).to.eq(200);
			expect((res.body as { events: unknown[] }).events.length).to.be.at.least(1);
		});

		const patchHits: number[] = [];
		cy.intercept("PATCH", "**/api/auth/user", (req) => {
			req.continue((res) => {
				patchHits.push(res.statusCode);
			});
		});
		cy.visit("/account", { onBeforeLoad: injectJwt });
		cy.get("#tracking-toggle").should("not.be.checked");
		cy.window().then((win) => {
			const pre = win.localStorage.getItem("synth.kitchen:visitor");
			expect(pre, "visitor id minted before opt-out").to.match(V4);
			(win as any).__preVisitor = pre;
		});
		cy.get("#tracking-toggle").click();
		cy.wait(2000);
		cy.then(() => {
			expect(patchHits, "PATCH /auth/user fired with 200").to.deep.equal([200]);
		});

		cy.request({
			url: "/api/auth/user",
			headers: { Authorization: `Bearer ${jwt}` },
		}).then((res) => {
			expect(res.status).to.eq(200);
			expect((res.body as { user: { analyticsOptOut: boolean } }).user.analyticsOptOut).to.equal(
				true,
			);
		});

		cy.window().then((win) => {
			expect(win.localStorage.getItem("synth.kitchen:tracking-optout")).to.equal("true");
			const post = win.localStorage.getItem("synth.kitchen:visitor");
			expect(post, "identifier replaced with a fresh v4 uuid").to.match(V4);
			expect(post).to.not.equal((win as any).__preVisitor);
		});

		timelineFor(visitorId).then((res) => {
			expect((res.body as { events: unknown[] }).events).to.have.length(0);
		});

		cy.intercept("POST", "**/api/beat").as("beat");
		cy.visitEditor("/patch/new", { onBeforeLoad: injectJwt });
		cy.get("#save-to-cloud", { timeout: 20000 }).click();
		cy.get("@beat").should("not.exist");

		const patchHits2: number[] = [];
		cy.intercept("PATCH", "**/api/auth/user", (req) => {
			req.continue((res) => {
				patchHits2.push(res.statusCode);
			});
		});
		cy.visit("/account", { onBeforeLoad: injectJwt });
		cy.get("#tracking-toggle").should("be.checked");
		cy.get("#tracking-toggle").click();
		cy.wait(2000);
		cy.then(() => {
			expect(patchHits2, "re-opt-in PATCH fired with 200").to.deep.equal([200]);
		});

		cy.request({
			url: "/api/auth/user",
			headers: { Authorization: `Bearer ${jwt}` },
		}).then((res) => {
			expect((res.body as { user: { analyticsOptOut: boolean } }).user.analyticsOptOut).to.equal(
				false,
			);
		});

		cy.intercept("POST", "**/api/beat").as("beat2");
		cy.visitEditor("/patch/new", { onBeforeLoad: injectJwt });
		cy.wait("@beat2", { timeout: 15000 });
	});
});
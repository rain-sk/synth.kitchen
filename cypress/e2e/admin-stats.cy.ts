describe("admin stats dashboard", () => {
	const ADMIN_EMAIL = ["skci-admin", "synth.kitchen"].join("@");
	const PERIODS = ["24h", "7d", "30d"];

	const jwtOf = (win: Window): string =>
		JSON.parse(win.localStorage.getItem("jwt") as string) as string;

	const getStats = (token: string) =>
		cy.request({
			url: "/api/admin/stats",
			failOnStatusCode: false,
			headers: { Authorization: `Bearer ${token}` },
		});

	it("rejects anonymous (401) and non-admin (403) callers", () => {
		cy.request({ url: "/api/admin/stats", failOnStatusCode: false })
			.its("status")
			.should("eq", 401);

		cy.register(`e2e-nonadmin-${Date.now()}@synth.kitchen`);
		cy.window().then((win) => {
			getStats(jwtOf(win)).its("status").should("eq", 403);
		});
	});

	it("admin gets counts and rates per period for every metric row", () => {
		cy.register(ADMIN_EMAIL);
		cy.window().then((win) => {
			getStats(jwtOf(win)).then((res) => {
				expect(res.status).to.eq(200);
				const body = res.body as {
					rows: Array<{ key: string; counts: Record<string, number>; rates: Record<string, number | null> }>;
					totals: { users: number; patches: number; savedStates: number };
					hygiene: Record<string, number>;
				};
				const keys = body.rows.map((r) => r.key);
				expect(keys).to.include.members([
					"unique_visitors",
					"new_visitors",
					"reached_editor",
					"gate_hits",
					"registrations",
					"saves",
				]);
				body.rows.forEach((row) => {
					PERIODS.forEach((p) => {
						expect(row.counts[p], `${row.key} count for ${p}`).to.be.a("number");
						expect(row.rates[p], `${row.key} rate for ${p}`).to.satisfy(
							(v: unknown) => v === null || typeof v === "number"
						);
					});
				});
				const visitors = body.rows.find((r) => r.key === "unique_visitors");
				expect(visitors?.rates["30d"]).to.equal(null);
				expect(body.totals.users).to.be.at.least(1);
				expect(body.hygiene).to.have.keys("dormant30", "dormant60", "dormant90", "unverified", "deleted");
			});
		});
	});

	it("/auth/user exposes the admin flag", () => {
		cy.register(ADMIN_EMAIL);
		cy.window().then((win) => {
			cy.request({ url: "/api/auth/user", headers: { Authorization: `Bearer ${jwtOf(win) }` } })
				.its("body.user.admin")
				.should("eq", true);
		});
	});

	it("admin sees the grouped stats tables at /admin; non-admin is denied", () => {
		cy.register(ADMIN_EMAIL);
		cy.visit("/admin");
		cy.get("table.admin-stats-table", { timeout: 20000 }).should("have.length", 3);
		cy.get(".admin-group h2")
			.should("have.length", 3)
			.then(($h2s) => {
				const titles = Array.from($h2s).map((h) => h.textContent);
				expect(titles).to.deep.equal(["Audience", "Funnel & saves", "Growth"]);
			});
		cy.get("table.admin-stats-table tbody tr").should("have.length.at.least", 8);
		cy.get(".admin-group")
			.first()
			.find("tbody")
			.should("contain.text", "Unique visitors");
		cy.get(".admin-group")
			.last()
			.find("tbody")
			.should("contain.text", "New registrations");

		cy.register(`e2e-nonadmin-ui-${Date.now()}@synth.kitchen`);
		cy.visit("/admin");
		cy.location("pathname", { timeout: 10000 }).should("not.eq", "/admin");
		cy.get("table.admin-stats-table").should("not.exist");
	});
});
describe("admin stats dashboard", () => {
	const ADMIN_EMAIL = `skci-admin-${Number(Cypress.expose("shardIndex")) || 1}@synth.kitchen`;
	const PERIODS = ["24h", "7d", "30d"];
	let adminJwt = "";

	const jwtOf = (win: Window): string =>
		JSON.parse(win.localStorage.getItem("jwt") as string) as string;

	before(() => {
		cy.loginByApi(ADMIN_EMAIL).then((jwt) => {
			adminJwt = jwt;
		});
	});

	const restoreAdmin = () => {
		cy.visit("/");
		cy.window().then((win) => win.localStorage.setItem("jwt", JSON.stringify(adminJwt)));
	};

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
		cy.window().then(() => {
			getStats(adminJwt).then((res) => {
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
		cy.window().then(() => {
			cy.request({ url: "/api/auth/user", headers: { Authorization: `Bearer ${adminJwt}` } })
				.its("body.user.admin")
				.should("eq", true);
		});
	});

	it("series endpoint is gated and zero-filled per day", () => {
		cy.request({ url: "/api/admin/stats/series", failOnStatusCode: false })
			.its("status")
			.should("eq", 401);
		cy.window().then(() => {
			cy.request({
				url: "/api/admin/stats/series?days=7",
				headers: { Authorization: `Bearer ${adminJwt}` },
			}).then((res) => {
				expect(res.status).to.eq(200);
				const body = res.body as {
					days: number;
					series: Array<Record<string, unknown>>;
				};
				expect(body.days).to.eq(7);
				expect(body.series).to.have.length(7);
				body.series.forEach((p, i) => {
					expect(String(p.date)).to.match(/^\d{4}-\d{2}-\d{2}$/);
					["events", "visitors", "saves", "signups"].forEach((k) =>
						expect(p[k], `${k} on ${p.date}`).to.be.a("number")
					);
					if (i > 0) {
						expect(
							Date.parse(String(p.date)) - Date.parse(String(body.series[i - 1].date))
						).to.eq(86400000);
					}
				});
			});
		});
	});

	it("day filter switches overview to day-vs-prior-day windows", () => {
		const today = new Date().toISOString().slice(0, 10);
		cy.window().then(() => {
			cy.request({
				url: `/api/admin/stats?day=${today}`,
				headers: { Authorization: `Bearer ${adminJwt}` },
			}).then((res) => {
				expect(res.status).to.eq(200);
				const body = res.body as { periods: Array<{ key: string; label: string }> };
				expect(body.periods.map((p) => p.key)).to.deep.equal([today, "prev"]);
			});
		});
	});

	it("admin sees the sub-page layout: overview tables at /admin, funnel at /admin/funnel; non-admin is denied", () => {
		restoreAdmin();
		cy.visit("/admin");
		cy.get('[data-testid="admin-nav"] a', { timeout: 20000 }).should("have.length", 4);
		cy.get('[data-testid="admin-nav"] a.on').should("contain.text", "Overview");
		cy.get("table.admin-stats-table").should("have.length", 2);
		cy.get(".admin-group")
			.filter(":has(table)")
			.then(($groups) => {
				const titles = Array.from($groups).map((g) =>
					g.querySelector("h2")?.textContent
				);
				expect(titles).to.deep.equal(["Audience", "Growth"]);
			});
		cy.get(".admin-group")
			.filter(":has(table)")
			.first()
			.find("tbody")
			.should("contain.text", "Unique visitors");

		cy.visit("/admin/funnel");
		cy.get('[data-testid="admin-nav"] a.on').should("contain.text", "Funnel");
		cy.get('[data-testid="cohort-row"]', { timeout: 20000 }).should("have.length", 3);
		cy.get("table.admin-stats-table").should("have.length", 1);
		cy.get("table.admin-stats-table tbody").should("contain.text", "Reached editor");

		cy.visit("/admin/sources");
		cy.get('[data-testid="admin-sources"]', { timeout: 10000 }).should(
			"contain.text",
			"landing pages"
		);

		cy.register(`e2e-nonadmin-ui-${Date.now()}@synth.kitchen`);
		cy.visit("/admin");
		cy.location("pathname", { timeout: 10000 }).should("not.eq", "/admin");
		cy.get("table.admin-stats-table").should("not.exist");
	});

	it("cohorts endpoint is gated, stage-validated, and count rises with editor activity", () => {
		cy.request({ url: "/api/admin/stats/cohorts?stage=editor", failOnStatusCode: false })
			.its("status")
			.should("eq", 401);
		cy.window().then(() => {
			const token = adminJwt;
			cy.request({
				url: "/api/admin/stats/cohorts?stage=bogus",
				headers: { Authorization: `Bearer ${token}` },
				failOnStatusCode: false,
			}).its("status").should("eq", 400);
			cy.request({
				url: "/api/admin/stats/cohorts?stage=editor&window=30d",
				headers: { Authorization: `Bearer ${token}` },
			}).then((res) => {
				expect(res.status).to.eq(200);
				const body = res.body as {
					stage: string;
					cohorts: Array<Record<string, unknown>>;
				};
				expect(body.stage).to.eq("editor");
				body.cohorts.forEach((e) => {
					expect(String(e.visitorId)).to.be.a("string").and.not.be.empty;
					expect(e.events).to.be.a("number");
					expect(String(e.firstSeen)).to.match(/^\d{4}-/);
					expect(String(e.lastSeen)).to.match(/^\d{4}-/);
					["editor", "gate", "signup", "saved"].forEach((f) =>
						expect(e[f], `flag ${f}`).to.be.a("boolean")
					);
					expect(e.editor).to.equal(true);
				});
			});
			// Per-visitor liveness (Rain): global cohort totals rotate through a
			// LIMIT-50 last_seen window and are NOT monotonic, so pin the current
			// visitor's own amount — an anonymous editor visit must put events on
			// their cohort row with the editor flag set.
			const readVis = () =>
				cy.window().then(
					(w) =>
						w.localStorage.getItem("synth.kitchen:visitor") as string | null,
				);
			const entryFor = (vis: string) =>
				cy
					.request({
						url: "/api/admin/stats/cohorts?stage=editor&window=30d",
						headers: { Authorization: `Bearer ${token}` },
					})
					.then((r) => {
						const list = (
							r.body as { cohorts: Array<Record<string, unknown>> }
						).cohorts;
						// ?? null: a bare undefined would leave the previous
						// subject (the response body) in the chain
						return (list.find((e) => e.visitorId === vis) ??
							null) as { events: number; editor: boolean } | null;
					});

			cy.visit("/");
			cy.wait(800);
			readVis().then((vis0) => {
				// baseline only when the pre-visit state is knowable; otherwise the
				// increase is from absence (no editor-cohort row at all). Number()
				// coerces the SQL text count.
				const base = vis0 ? entryFor(vis0) : null;
				(base ? base : cy.then(() => null)).then((e0) => {
					const n0 = e0 ? Number(e0.events) : 0;
					// anonymous existing-patch load — the editor event fires on
					// patch_view; stats exclude admin-user events by design, so
					// drop the file's injected admin jwt for this visit
					cy.window().then((w2) => w2.localStorage.removeItem("jwt"));
					(cy as any).visitEditor("/patch/agile-able-attitude-c090f09e");
					cy.wait(1500);
					cy.visit("/");
					readVis().then((vis) => {
						expect(vis, "visitor id after editor visit").to.be.a(
							"string",
						).and.not.empty;
						const poll = (tries: number) => {
							entryFor(vis as string).then((e) => {
								if (e && e.editor === true && Number(e.events) > n0) {
									return;
								}
								if (tries <= 0) {
									throw new Error(
										`visitor cohort did not rise after an editor visit (entry=${JSON.stringify(e)} baseline=${n0})`,
									);
								}
								cy.wait(500).then(() => poll(tries - 1));
							});
						};
						poll(16);
					});
				});
			});
		});
	});

	it("crosstabs endpoint is gated and shape-stable", () => {
		cy.request({ url: "/api/admin/stats/crosstabs", failOnStatusCode: false })
			.its("status")
			.should("eq", 401);
		const landingVisitor = crypto.randomUUID();
		cy.request("POST", "/api/beat", {
			visitorId: landingVisitor,
			type: "page_view",
			meta: { page: "/landing-test" },
		})
			.its("status")
			.should("eq", 204);
		cy.request("POST", "/api/beat", {
			visitorId: landingVisitor,
			type: "editor_view",
		})
			.its("status")
			.should("eq", 204);
		cy.window().then(() => {
			const headers = { Authorization: `Bearer ${adminJwt}` };
			cy.request({
				url: "/api/admin/stats/crosstabs?window=30d",
				headers,
			}).then((res) => {
				expect(res.status).to.eq(200);
				const body = res.body as {
					referrer: Array<Record<string, unknown>>;
					device: Array<Record<string, unknown>>;
					hour: Array<{ hour: number; events: number; visitors: number }>;
					landing: Array<{
						page: string;
						visitors: number;
						editors: number;
						savers: number;
					}>;
				};
				expect(body.hour).to.have.length(24);
				body.hour.forEach((h, i) => expect(h.hour).to.eq(i));
				[...body.referrer, ...body.device].forEach((r) => {
					expect(String(r.key)).to.be.a("string").and.not.be.empty;
					expect(r.visitors).to.be.a("number");
					const rate = (r.saveRate ?? r.editorRate) as number | null;
					expect(
						rate === null || (typeof rate === "number" && rate >= 0 && rate <= 1)
					).to.equal(true);
				});
				const lt = body.landing.find((l) => l.page === "/landing-test");
				expect(lt, "seeded landing page present").to.exist;
				expect(lt!.visitors).to.be.at.least(1);
				expect(lt!.editors).to.be.at.least(1);
				body.landing.forEach((l) => {
					expect(l.editors).to.be.at.most(l.visitors);
					expect(l.savers).to.be.at.most(l.visitors);
				});
			});
		});
	});

	it("timeline endpoint validates input and returns ordered events", () => {
		cy.request({ url: "/api/admin/stats/timeline", failOnStatusCode: false })
			.its("status")
			.should("eq", 401);
		const visitorId = crypto.randomUUID();
		const patchId = crypto.randomUUID();
		cy.request("POST", "/api/beat", {
			visitorId,
			type: "page_view",
			meta: { page: "/timeline-a" },
		})
			.its("status")
			.should("eq", 204);
		cy.request("POST", "/api/beat", {
			visitorId,
			type: "editor_view",
		})
			.its("status")
			.should("eq", 204);
		cy.request("POST", "/api/beat", {
			visitorId,
			type: "patch_save",
			patchId,
		})
			.its("status")
			.should("eq", 204);
		cy.window().then(() => {
			const headers = { Authorization: `Bearer ${adminJwt}` };
			cy.request({
				url: "/api/admin/stats/timeline",
				failOnStatusCode: false,
				headers,
			})
				.its("status")
				.should("eq", 400);
			cy.request({
				url: "/api/admin/stats/timeline?visitor=not-a-uuid",
				failOnStatusCode: false,
				headers,
			})
				.its("status")
				.should("eq", 400);
			cy.request({
				url: `/api/admin/stats/timeline?visitor=${visitorId}&patch=${patchId}`,
				failOnStatusCode: false,
				headers,
			})
				.its("status")
				.should("eq", 400);
			cy.request({
				url: `/api/admin/stats/timeline?visitor=${visitorId}`,
				headers,
			}).then((res) => {
					expect(res.status).to.eq(200);
					const evs = res.body.events as Array<{
						ts: string;
						type: string;
						patchId: string | null;
					}>;
					expect(evs).to.have.length(3);
					expect(evs.map((e) => e.type)).to.deep.equal([
						"page_view",
						"editor_view",
						"patch_save",
					]);
					expect(evs[2].patchId).to.eq(patchId);
					for (let i = 1; i < evs.length; i++) {
						expect(evs[i].ts >= evs[i - 1].ts).to.equal(true);
					}
				}
			);
			cy.request({
				url: `/api/admin/stats/timeline?patch=${patchId}`,
				headers,
			}).then((res) => {
					expect(res.status).to.eq(200);
					expect(res.body.events).to.have.length(1);
					expect(res.body.events[0].type).to.eq("patch_save");
				}
			);
		});
	});

	it("clicking a funnel row opens its cohort panel", () => {
		restoreAdmin();
		cy.visit("/admin/funnel");
		cy.get('[data-testid="cohort-row"]', { timeout: 20000 }).should("have.length", 3);
		cy.get('[data-testid="admin-cohort"]').should("not.exist");
		cy.get('[data-testid="cohort-row"]')
			.first()
			.click();
		cy.get('[data-testid="admin-cohort"]', { timeout: 10000 })
			.should("contain.text", "Cohort — Reached editor");
		cy.get("body").then(($body) => {
			const $btns = $body.find('[data-testid="cohort-timeline"]');
			if ($btns.length === 0) return;
			cy.wrap($btns[0]).click();
			cy.get('[data-testid="admin-timeline"]', { timeout: 10000 }).should("exist");
			cy.get('[data-testid="admin-timeline"] .admin-cohort-head button').click();
			cy.get('[data-testid="admin-timeline"]').should("not.exist");
		});
		cy.get('[data-testid="admin-cohort"] .admin-cohort-head button').click();
		cy.get('[data-testid="admin-cohort"]').should("not.exist");
	});

	it("drill state does not leak across sub-pages", () => {
		restoreAdmin();
		cy.visit("/admin/funnel");
		cy.get('[data-testid="cohort-row"]', { timeout: 20000 }).should(
			"have.length.at.least",
			1,
		);
		cy.get('[data-testid="cohort-row"]').first().click();
		cy.get("body").then(($body) => {
			const $btns = $body.find('[data-testid="cohort-timeline"]');
			if ($btns.length === 0) return;
			cy.wrap($btns[0]).click();
			cy.get('[data-testid="admin-timeline"]', { timeout: 10000 }).should("exist");
			cy.get('.admin-nav a[href="/admin/content"]').click();
			cy.get('[data-testid="admin-timeline"]').should("not.exist");
			cy.get('[data-testid="admin-cohort"]').should("not.exist");
		});
	});

	it("chart day selection filters the tables to that day vs prior", () => {
		restoreAdmin();
		cy.visit("/admin");
		cy.get("svg.admin-chart", { timeout: 20000 }).should("exist");
		cy.get('[data-testid="admin-day-chip"]').should("not.exist");
		cy.get("svg.admin-chart rect[style]").last().click({ force: true });
		cy.get('[data-testid="admin-day-chip"]').should("contain.text", "viewing");
		cy.get("table.admin-stats-table thead tr")
			.first()
			.find("th")
			.should("have.length", 3);
		cy.get('[data-testid="admin-day-chip"] button').click();
		cy.get('[data-testid="admin-day-chip"]').should("not.exist");
		cy.get("table.admin-stats-table thead tr")
			.first()
			.find("th")
			.should("have.length", 4);
	});
});
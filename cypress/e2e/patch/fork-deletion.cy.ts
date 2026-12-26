const EMAIL = "e2e-fork-deletion@synth.kitchen";
const PASSWORD = "password123";
const SEEDED_SLUG = "agile-able-attitude-c090f09e";

const api = (path: string) => `${Cypress.expose("API_URL")}${path}`;

describe("forked-from patch deletion", () => {
	before(() => {
		cy.deleteUserByApi(EMAIL, PASSWORD);
	});

	after(() => {
		cy.deleteUserByApi(EMAIL, PASSWORD);
	});

	it("deletes a patch other patches were forked from; the fork survives with lineage nulled", () => {
		(cy as any).loginByApi(EMAIL, PASSWORD).then((jwt: string) => {
			cy.request(api(`/patch?slug=${SEEDED_SLUG}`)).then((seed) => {
				expect(seed.status, "seeded patch readable").to.equal(200);

				(cy as any)
					.seedPatch(EMAIL, PASSWORD, { state: seed.body.patch.state })
					.then((original: any) => {
						const originalId = original.id;

						cy.request({
							method: "GET",
							url: api(`/patch/fork/${originalId}`),
							headers: { authorization: `Bearer ${jwt}` },
						}).then((fork) => {
							expect(fork.status, "fork created").to.equal(200);
							const forkId = fork.body.patch.id;

							cy.request({
								method: "DELETE",
								url: api(`/patch/${originalId}`),
								headers: { authorization: `Bearer ${jwt}` },
							})
								.its("status")
								.should("equal", 200);

							cy.request({
								method: "GET",
								url: api(`/patch/?id=${forkId}`),
							}).then((got) => {
								expect(got.status, "fork still readable").to.equal(
									200,
								);
								expect(
									got.body.patch.forkedFrom,
									"lineage nulled, not dangling",
								).to.satisfy((v: unknown) => v == null);
							});
						});
					});
			});
		});
	});
});
export {};

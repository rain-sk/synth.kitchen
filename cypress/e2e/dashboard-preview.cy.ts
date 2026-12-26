const EMAIL = "e2e-dashboard-preview@synth.kitchen";
const PASSWORD = "password123";

const oscillatorOutputState = (name: string) => ({
	version: "0.5.8",
	name,
	modules: {
		"11111111-1111-4111-8111-111111111111": {
			id: "11111111-1111-4111-8111-111111111111",
			type: "OSCILLATOR",
			state: {
				version: "0.5.12",
				transpose: 0,
				frequency: 220,
				detune: 0,
				level: 0.4,
				waveform: "sine",
			},
		},
		"22222222-2222-4222-8222-222222222222": {
			id: "22222222-2222-4222-8222-222222222222",
			type: "OUTPUT",
			state: { version: "0.5.0", gain: 0.4 },
		},
	},
	modulePositions: {
		"11111111-1111-4111-8111-111111111111": [0, 0],
		"22222222-2222-4222-8222-222222222222": [300, 0],
	},
	connections: {
		version: "0.5.7",
		state: {
			"11111111-1111-4111-8111-111111111111_1_0|22222222-2222-4222-8222-222222222222_0_0": [
				{
					moduleId: "11111111-1111-4111-8111-111111111111",
					channel: 0,
					type: 1,
				},
				{
					moduleId: "22222222-2222-4222-8222-222222222222",
					channel: 0,
					type: 0,
				},
			],
		},
	},
});

describe("dashboard patch preview", () => {
	let slugA: string;
	let slugB: string;
	let jwt = "";

	before(() => {
		(cy as any).loginByApi(EMAIL, PASSWORD).then((t: string) => {
			jwt = t;
			return (cy as any)
				.seedPatch(EMAIL, PASSWORD, {
					state: { state: oscillatorOutputState("preview-a") },
				}, jwt)
				.then((created: any) => {
					slugA = created.slug;
					return (cy as any).seedPatch(EMAIL, PASSWORD, {
						state: { state: oscillatorOutputState("preview-b") },
					}, jwt);
				})
				.then((created: any) => {
					slugB = created.slug;
				});
		});
	});

	after(() => {
		(cy as any).deleteUserByApi(EMAIL, PASSWORD);
	});

	const visit = () => {
		if (jwt) {
			return cy.visit("/dashboard", {
				onBeforeLoad: (win: Window) => win.localStorage.setItem("jwt", JSON.stringify(jwt)),
			});
		}
		return (cy as any).loginByApi(EMAIL, PASSWORD).then((t: string) => {
			jwt = t;
			cy.visit("/dashboard");
		});
	};

	it("gives every card a preview toggle that stays on the dashboard", () => {
		visit().then(() => {
			cy.get(`#preview-${slugA}`).should("exist").click();

			cy.location("pathname").should("equal", "/dashboard");
			cy.get(`#preview-${slugA}`)
				.should("have.attr", "aria-pressed", "true")
				.and("have.class", "is-playing");

			cy.window(
				{ timeout: 15000 },
			).should((win: Window & { __synthPreview?: { getRms(): number; getState(): string; getTime(): number; diag(): unknown } }) => {
				expect(win.__synthPreview, "preview signal exposed").to.exist;
				const p = win.__synthPreview!;
				expect(
					p.getRms(),
					`patch signal at output stage (state=${p.getState()} t=${p.getTime()} diag=${JSON.stringify(p.diag())})`,
				).to.be.greaterThan(0.005);
			});

			cy.get(`#preview-${slugA}`).click();
			cy.get(`#preview-${slugA}`).should("have.attr", "aria-pressed", "false");
			cy.window().should((win: Window & { __synthPreview?: unknown }) => {
				expect(win.__synthPreview, "preview stopped").to.not.exist;
			});
		});
	});

	it("plays one patch at a time", () => {
		visit().then(() => {
			cy.get(`#preview-${slugA}`).click();
			cy.get(`#preview-${slugA}`).should("have.attr", "aria-pressed", "true");

			cy.get(`#preview-${slugB}`).click();
			cy.get(`#preview-${slugB}`).should("have.attr", "aria-pressed", "true");
			cy.get(`#preview-${slugA}`).should("have.attr", "aria-pressed", "false");
			cy.window(
				{ timeout: 15000 },
			).should((win: Window & { __synthPreview?: { getRms(): number } }) => {
				expect(
					win.__synthPreview!.getRms(),
					"only the newly started patch sounds",
				).to.be.greaterThan(0.005);
			});

			cy.get(`#preview-${slugB}`).click();
			cy.get(`#preview-${slugB}`).should("have.attr", "aria-pressed", "false");
			cy.get(`#preview-${slugA}`).should("have.attr", "aria-pressed", "false");
		});
	});

	it("starts the editor after a preview has played", () => {
		(cy as any).loginByApi(EMAIL, PASSWORD).then(() =>
			cy.visit("/dashboard", {
				onBeforeLoad: (win: Window) => {
					cy.stub(win.navigator, "requestMIDIAccess").resolves({
						inputs: new Map(),
						outputs: new Map(),
						state: "connected",
						on: () => {},
						onstatechange: null,
					});
				},
			}),
		);

		cy.get(`#preview-${slugA}`).click();
		cy.get(`#preview-${slugA}`).should("have.attr", "aria-pressed", "true");

		cy.get('.nav-links a[href="/patch/random"]').click();
		cy.get("#start", { timeout: 15000 }).click();

		cy.get("#patch", { timeout: 15000 }).should("exist");
		cy.get("#init").should("not.exist");
	});

	it("does not navigate when previewing", () => {
		visit().then(() => {
			cy.get(`#preview-${slugA}`).click();
			cy.get(`#preview-${slugA}`).should("have.attr", "aria-pressed", "true");
			cy.url().should("not.match", /\/patch\//);
		});
	});
});
export {};

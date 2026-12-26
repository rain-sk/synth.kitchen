const EMAIL = "e2e-spacebar-playback@synth.kitchen";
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

type PreviewWindow = Window & {
	__synthPreview?: { getRms(): number; getState(): string };
};

describe("spacebar playback", () => {
	let slug: string;
	let jwt = "";

	before(() => {
		(cy as any).loginByApi(EMAIL, PASSWORD).then((t: string) => {
			jwt = t;
			return (cy as any)
				.seedPatch(
					EMAIL,
					PASSWORD,
					{ state: { state: oscillatorOutputState("spacebar") } },
					jwt,
				)
				.then((created: any) => {
					slug = created.slug;
				});
		});
	});

	after(() => {
		(cy as any).deleteUserByApi(EMAIL, PASSWORD);
	});

	it("dashboard spacebar pauses and replays the playing preview", () => {
		cy.visit("/dashboard", {
			onBeforeLoad: (win: Window) =>
				win.localStorage.setItem("jwt", JSON.stringify(jwt)),
		});

		cy.get(`#preview-${slug}`).should("exist").click();
		cy.get(`#preview-${slug}`).should("have.attr", "aria-pressed", "true");

		cy.get("body").type(" ");
		cy.get(`#preview-${slug}`).should("have.attr", "aria-pressed", "false");
		cy.window().should((win: PreviewWindow) => {
			expect(win.__synthPreview, "preview stopped").to.not.exist;
		});

		cy.get("body").type(" ");
		cy.get(`#preview-${slug}`).should("have.attr", "aria-pressed", "true");

		cy.get(`#preview-${slug}`).click();
		cy.get(`#preview-${slug}`).should("have.attr", "aria-pressed", "false");
	});

	it("dashboard spacebar does nothing with no preview history", () => {
		cy.visit("/dashboard", {
			onBeforeLoad: (win: Window) => {
				win.localStorage.setItem("jwt", JSON.stringify(jwt));
			},
		});
		cy.get("body").type(" ");
		cy.location("pathname").should("equal", "/dashboard");
		cy.get(`#preview-${slug}`).should("have.attr", "aria-pressed", "false");
	});

	it("editor spacebar pauses with the overlay and resumes from the armed button", () => {
		(cy as any).visitEditor(`/patch/${slug}`, {
			onBeforeLoad: (win: Window) =>
				win.localStorage.setItem("jwt", JSON.stringify(jwt)),
		});
		cy.get("#module-canvas")
			.children()
			.should("have.length.at.least", 1, { timeout: 15000 });

		cy.get("body").type(" ");
		cy.get("#paused-overlay").should("exist");
		cy.get("#paused-overlay").then(($overlay) => {
			cy.get("#paused-toggle").trigger("mouseout", {
				bubbles: true,
				relatedTarget: $overlay[0],
			});
		});
		cy.get("#paused-toggle")
			.should("have.attr", "aria-disabled", "true")
			.and("have.class", "paused-toggle");
		cy.get("#paused-toggle svg rect").should("exist", "pause glyph while disabled");

		cy.get("#paused-toggle").trigger("mouseover", { bubbles: true });
		cy.get("#paused-toggle")
			.should("have.attr", "aria-disabled", "false")
			.and("have.class", "is-armed");
		cy.get("#paused-toggle svg path").should("exist", "play glyph once armed");

		cy.get("#paused-toggle").click();
		cy.get("#paused-overlay").should("not.exist");
		cy.get("#module-canvas").children().should("have.length.at.least", 1);

		cy.get("body").type(" ");
		cy.get("#paused-overlay").should("exist");
		cy.get("#paused-toggle").trigger("mouseover", { bubbles: true }).click();
		cy.get("#paused-overlay").should("not.exist");
	});

	it("editor pauses when the tab is hidden and stays paused on return", () => {
		(cy as any).visitEditor(`/patch/${slug}`, {
			onBeforeLoad: (win: Window) =>
				win.localStorage.setItem("jwt", JSON.stringify(jwt)),
		});
		cy.get("#module-canvas")
			.children()
			.should("have.length.at.least", 1, { timeout: 15000 });

		cy.document().then((doc: Document) => {
			Object.defineProperty(doc, "visibilityState", {
				configurable: true,
				get: () => "hidden",
			});
			doc.dispatchEvent(new Event("visibilitychange"));
		});
		cy.get("#paused-overlay").should("exist", "hidden tab pauses the patch");

		cy.document().then((doc: Document) => {
			Object.defineProperty(doc, "visibilityState", {
				configurable: true,
				get: () => "visible",
			});
			doc.dispatchEvent(new Event("visibilitychange"));
		});
		cy.get("#paused-overlay").should(
			"exist",
			"returning to the tab does not auto-resume",
		);

		cy.get("#paused-toggle").trigger("mouseover", { bubbles: true }).click();
		cy.get("#paused-overlay").should("not.exist");
	});

	it("editor pauses on pagehide even while the document reports visible", () => {
		(cy as any).visitEditor(`/patch/${slug}`, {
			onBeforeLoad: (win: Window) =>
				win.localStorage.setItem("jwt", JSON.stringify(jwt)),
		});
		cy.get("#module-canvas")
			.children()
			.should("have.length.at.least", 1, { timeout: 15000 });

		cy.document().then((doc: Document) => {
			doc.dispatchEvent(new Event("pagehide"));
		});
		cy.get("#paused-overlay").should(
			"exist",
			"pagehide pauses without a visibility change (iOS app switch)",
		);
	});

	it("editor spacebar toggles playback while an input is focused", () => {
		(cy as any).visitEditor(`/patch/${slug}`, {
			onBeforeLoad: (win: Window) =>
				win.localStorage.setItem("jwt", JSON.stringify(jwt)),
		});
		cy.get("#module-canvas")
			.children()
			.should("have.length.at.least", 1, { timeout: 15000 });

		cy.get("#patch-name").focus();
		cy.get("body").type(" ");
		cy.get("#paused-overlay").should(
			"exist",
			"spacebar toggled playback while the input was focused",
		);
		cy.get("#paused-toggle").trigger("mouseover", { bubbles: true }).click();
		cy.get("#paused-overlay").should("not.exist");
	});

	it("editor pause freezes the recording clock and resumes it", () => {
		(cy as any).visitEditor(`/patch/${slug}`, {
			onBeforeLoad: (win: Window) =>
				win.localStorage.setItem("jwt", JSON.stringify(jwt)),
		});
		cy.get("#module-canvas")
			.children()
			.should("have.length.at.least", 1, { timeout: 15000 });

		cy.get("#record").click();
		cy.get("#record").should("contain", "stop (");

		cy.get("body").type(" ");
		cy.get("#paused-overlay").should("exist");

		cy.wait(700);
		cy.get("#record").invoke("text").then((frozen) => {
			cy.wait(2200);
			cy.get("#record")
				.invoke("text")
				.should("equal", frozen, "recording clock frozen while paused");

			cy.get("#paused-toggle").trigger("mouseover", { bubbles: true }).click();
			cy.get("#paused-overlay").should("not.exist");
			cy.wait(2200);
			cy.get("#record")
				.invoke("text")
				.should("not.equal", frozen, "recording clock resumes");

			cy.get("#record").click();
			cy.get("#record").should("contain", "record");
		});
	});
});
export {};

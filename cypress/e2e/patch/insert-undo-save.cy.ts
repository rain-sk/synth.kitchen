const SPEAKER = "#0_0_0";
const EMAIL = "e2e-insert-undo@synth.kitchen";
const PASSWORD = "***";

const modules = () => cy.get("#module-canvas > div");

const cable = () => cy.get("#connections [data-connection-key]");

const oscillatorOutput = () =>
	cy
		.get('.connector[aria-roledescription="output connector"]')
		.then(($c) => {
			const extra = $c.toArray().filter((el) => el.id !== "0_1_0");
			expect(extra.length, "oscillator output").to.be.greaterThan(0);
			return extra[0].id;
		});

const connectOscillatorToSpeaker = () =>
	oscillatorOutput().then((outId) => {
		cy.get(`#${outId}`).click();
		cy.get(SPEAKER).click();
		return cy.wrap(outId);
	});

const captureCanvas = () => {
	let moduleIds: string[] = [];
	let connectionKeys: string[] = [];

	modules().then(($els) => {
		moduleIds = $els.toArray().map((el) => el.id);
	});
	cable().then(($els) => {
		connectionKeys = $els.toArray().map(
			(el) => el.getAttribute("data-connection-key") as string,
		);
	});

	return cy.wrap(null).then(() => ({ moduleIds, connectionKeys }));
};

const assertSavedPatch = (
	body: any,
	canvas: { moduleIds: string[]; connectionKeys: string[] },
) => {
	const inner = body.state.state;
	const moduleIds = Object.keys(inner.modules);
	const connectionKeys = Object.keys(inner.connections.state);

	expect(moduleIds, "saved patch has modules").to.not.be.empty;
	expect(connectionKeys, "saved patch has connections").to.not.be.empty;

	const orphans: string[] = [];
	for (const key of connectionKeys) {
		const [output, input] = inner.connections.state[key] as [
			{ moduleId: string },
			{ moduleId: string },
		];
		if (!moduleIds.includes(output.moduleId)) {
			orphans.push(`${key}: output ${output.moduleId}`);
		}
		if (!moduleIds.includes(input.moduleId)) {
			orphans.push(`${key}: input ${input.moduleId}`);
		}
	}
	expect(
		orphans,
		"no saved connection may reference a module missing from the patch",
	).to.be.empty;

	expect(moduleIds, "saved modules match the canvas").to.have.members(
		canvas.moduleIds,
	);
	expect(connectionKeys, "saved connections match the canvas").to.have.members(
		canvas.connectionKeys,
	);
};

const saveAndAssert = (
	canvas: { moduleIds: string[]; connectionKeys: string[] },
) => {
	cy.intercept("POST", "**/api/patch/").as("save");
	cy.get("#save-to-cloud").click();
	cy.wait("@save", { timeout: 15000 }).then(({ request, response }) => {
		expect(response?.statusCode, "save accepted").to.eq(200);
		assertSavedPatch(request.body, canvas);
	});
};

describe("patch: insert / undo / save", () => {
	beforeEach(() => {
		cy.clearAllLocalStorage();
		(cy as any).loginByApi(EMAIL, PASSWORD);
		(cy as any).visitEditor("/patch/new");

		cy.get("#patch").click(140, 160);
		cy.get("#add-module", { timeout: 8000 }).select("OSCILLATOR");
		modules().should("have.length", 2);
	});

	after(() => {
		cy.deleteUserByApi(EMAIL, PASSWORD);
	});

	it("saves no orphaned connection after a quick-key insert is undone", () => {
		connectOscillatorToSpeaker().then((outId) => {
			cable().should("have.attr", "aria-pressed", "true");

			let beforeInsert: string[] = [];
			modules().then(($els) => {
				beforeInsert = $els.toArray().map((el) => el.id);
			});

			cy.get("body").type("f");

			modules().should("have.length", 3);
			cable().should("have.length", 2);

			let insertedId = "";
			modules().then(($els) => {
				const after = $els.toArray().map((el) => el.id);
				insertedId = after.find((id) => !beforeInsert.includes(id)) as string;
				expect(insertedId, "a module was inserted").to.be.a(
					"string",
				).and.not.empty;
			});

			cable().then(($els) => {
				const pairs = $els.toArray().map((el) =>
					`${el.getAttribute("data-output-key")}>${el.getAttribute("data-input-key")}`,
				);
				expect(
					pairs,
					"the insert rewired the cable through the new module",
				).to.have.members([
					`${outId}>${insertedId}_0_0`,
					`${insertedId}_1_0>0_0_0`,
				]);
			});

			cy.get("body").type("{ctrl}z");

			modules().should("have.length", 2);
			cable().should("have.length", 1);
			cable().then(($el) => {
				expect(
					`${$el[0].getAttribute("data-output-key")}>${$el[0].getAttribute("data-input-key")}`,
					"undo restored the original cable",
				).to.equal(`${outId}>0_0_0`);
			});

			captureCanvas().then(saveAndAssert);
		});
	});

	it("saves no orphaned connection when a quick-key insert is kept", () => {
		connectOscillatorToSpeaker().then(() => {
			cable().should("have.attr", "aria-pressed", "true");

			cy.get("body").type("f");

			modules().should("have.length", 3);
			cable().should("have.length", 2);

			captureCanvas().then(saveAndAssert);
		});
	});
});
export {};

context("patch: overview minimap", () => {
	beforeEach(() => {
		(cy as any).visitEditor("/patch/new");
	});

	it("frames the viewport with the viewport's own aspect ratio", () => {
		cy.viewport(1663, 392);

		cy.get("#patch .module").should("have.length.at.least", 1);

		cy.get("#overview").click();
		cy.get("#scrub-outline").should("be.visible");

		cy.window().then((win) => {
			const main = win.document.getElementById("patch") as HTMLElement;
			const scrub = win.document.getElementById("scrub-area") as HTMLElement;
			const outline = win.document.getElementById("scrub-outline") as HTMLElement;

			const box = outline.getBoundingClientRect();
			const wantRatio = main.clientWidth / main.clientHeight;
			const gotRatio = box.width / box.height;

			expect(
				Math.abs(gotRatio - wantRatio) / wantRatio,
				`outline ratio ${gotRatio.toFixed(3)} vs viewport ratio ${wantRatio.toFixed(3)}`,
			).to.be.lessThan(0.02);

			expect(box.width, "outline must not span the full scrub width").to.be.lessThan(
				scrub.clientWidth,
			);
			expect(box.height, "outline must not span the full scrub height").to.be.lessThan(
				scrub.clientHeight,
			);
			expect(box.width, "outline must be visible").to.be.greaterThan(0);
		});
	});

	it("frames every module that is visible in the viewport", () => {
		cy.viewport(1000, 580);

		cy.get("#patch").click(140, 160);
		cy.get("#add-module").select("OSCILLATOR");
		cy.get("#module-canvas > div").should("have.length", 2);
		(cy as any).waitSettled("#module-canvas .module");

		cy.get("#overview").click();
		cy.get("#scrub-outline").should("be.visible");

		const settle = () =>
			cy.window().then((win) => {
				const snap = () => {
					const outline = win.document.getElementById("scrub-outline");
					const scrub = win.document.getElementById("scrub-area");
					const o = outline.getBoundingClientRect();
					const s = scrub.getBoundingClientRect();
					return [
						o.x,
						o.y,
						o.width,
						o.height,
						s.width,
						s.height,
						win.getComputedStyle(scrub).backgroundImage,
					].join("|");
				};
				return new win.Promise((resolve) => {
					let last = "";
					let stable = 0;
					const deadline = Date.now() + 8000;
					const tick = () => {
						const now = snap();
						const imageReady = !now.endsWith("|none") && now.includes("data:");
						stable = imageReady && now === last ? stable + 1 : 0;
						last = now;
						if (stable >= 3 || Date.now() > deadline) {
							resolve(now);
							return;
						}
						win.requestAnimationFrame(tick);
					};
					tick();
				});
			});

		const readImage = () =>
			cy.window().then((win) => {
				const scrub = win.document.getElementById("scrub-area") as HTMLElement;
				const url = (win.getComputedStyle(scrub).backgroundImage || "")
					.replace(/^url\(["']?/, "")
					.replace(/["']?\)$/, "");

				return new win.Promise((resolve) => {
					const img = new win.Image();
					img.onload = () => resolve({ win, img });
					img.onerror = () => resolve({ win, img });
					img.src = url;
				});
			});

		const assertFraming = ({ win, img }: any) => {
			const main = win.document.getElementById("patch") as HTMLElement;
			const scrub = win.document.getElementById("scrub-area") as HTMLElement;
			const outline = win.document.getElementById(
				"scrub-outline",
			) as HTMLElement;
			const s = scrub.getBoundingClientRect();
			const o = outline.getBoundingClientRect();

			const worldW = img.naturalWidth;
			const worldH = img.naturalHeight;
			const scale = Math.min(scrub.clientWidth / worldW, scrub.clientHeight / worldH);
			const offsetX = (scrub.clientWidth - worldW * scale) / 2;
			const offsetY = (scrub.clientHeight - worldH * scale) / 2;

			const clamp0 = (v: number, m: number) => Math.max(0, Math.min(v, m));
			const viewLeft = clamp0(main.scrollLeft, worldW);
			const viewTop = clamp0(main.scrollTop, worldH);
			const viewRight = clamp0(main.scrollLeft + main.clientWidth, worldW);
			const viewBottom = clamp0(main.scrollTop + main.clientHeight, worldH);

			const wantLeft = clamp0(offsetX + viewLeft * scale, scrub.clientWidth);
			const wantTop = clamp0(offsetY + viewTop * scale, scrub.clientHeight);
			const wantRight = clamp0(offsetX + viewRight * scale, scrub.clientWidth);
			const wantBottom = clamp0(offsetY + viewBottom * scale, scrub.clientHeight);

			const modules = Array.from(
				win.document.querySelectorAll("#module-canvas .module"),
			) as HTMLElement[];

			const inWindow = modules.filter(
				(m) =>
					m.offsetLeft < viewRight &&
					m.offsetLeft + m.offsetWidth > viewLeft &&
					m.offsetTop < viewBottom &&
					m.offsetTop + m.offsetHeight > viewTop,
			);

			try {
				expect(inWindow.length, "at least one module in the framed window").to.be.greaterThan(0);
				expect(o.left - s.left, "outline left").to.be.closeTo(wantLeft, 3);
				expect(o.top - s.top, "outline top").to.be.closeTo(wantTop, 3);
				expect(o.right - s.left, "outline right").to.be.closeTo(wantRight, 3);
				expect(o.bottom - s.top, "outline bottom").to.be.closeTo(wantBottom, 3);
			} catch (e) {
				throw new Error(
					`${(e as Error).message} | state=${JSON.stringify({
						scroll: [main.scrollLeft, main.scrollTop],
						world: [main.scrollWidth, main.scrollHeight],
						viewport: [main.clientWidth, main.clientHeight],
						image: [worldW, worldH],
						scale,
						want: [wantLeft, wantTop, wantRight, wantBottom],
						got: [o.left - s.left, o.top - s.top, o.right - s.left, o.bottom - s.top],
						modules: modules.map((m) => [
							m.id,
							m.offsetLeft,
							m.offsetTop,
							m.offsetWidth,
							m.offsetHeight,
						]),
					})}`,
				);
			}
		};

		settle()
			.then(readImage)
			.then(assertFraming);
	});
});
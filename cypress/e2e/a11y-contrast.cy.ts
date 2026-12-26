Cypress.on("uncaught:exception", (err) => {
	if (
		/^Invalid(Access|State)Error/.test(err?.name ?? "") &&
		!err?.stack
	) {
		return false;
	}
});

type Rgb = [number, number, number, number];

const parseRgb = (value: string): Rgb => {
	const m = value.match(/rgba?\(([^)]+)\)/);
	if (!m) return [0, 0, 0, 1];
	const parts = m[1]
		.split(/[,/\s]+/)
		.filter(Boolean)
		.map(Number);
	return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
};

const luminance = ([r, g, b]: [number, number, number]) => {
	const f = (c: number) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

const contrast = (a: [number, number, number], b: [number, number, number]) => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
};

const effectiveBg = (el: Element, win: Window): [number, number, number] => {
	const layers: Rgb[] = [];
	let node: Element | null = el;
	while (node) {
		const bg = parseRgb(win.getComputedStyle(node).backgroundColor);
		if (bg[3] > 0) layers.push(bg);
		if (bg[3] === 1) break;
		node = node.parentElement;
	}
	let out: [number, number, number] = [255, 255, 255];
	for (let i = layers.length - 1; i >= 0; i--) {
		const [r, g, b, a] = layers[i];
		out = [r * a + out[0] * (1 - a), g * a + out[1] * (1 - a), b * a + out[2] * (1 - a)];
	}
	return out.map(Math.round) as [number, number, number];
};

const visible = (el: Element, win: Window) => {
	const cs = win.getComputedStyle(el);
	if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) === 0) return false;
	return el.getClientRects().length > 0;
};

const pathOf = (el: Element) => {
	const path: string[] = [];
	let node: Element | null = el;
	while (node && node.nodeName !== "BODY" && path.length < 4) {
		const tag = String(node.nodeName || node.tagName || "node").toLowerCase();
		const cls = typeof node.className === "string" && node.className ? "." + node.className.trim().split(/\s+/)[0] : "";
		path.unshift(tag + (node.id ? "#" + node.id : "") + cls);
		node = node.parentElement;
	}
	return path.join(" > ");
};

interface Violation {
	where: string;
	ratio: number;
	min: number;
	fg: string;
	bg: string;
}

const collect = (win: Window): Violation[] => {
	const out: Violation[] = [];
	const seen = new Set<string>();
	const push = (v: Violation) => {
		const key = `${v.where}|${v.fg}|${v.bg}|${v.ratio.toFixed(2)}`;
		if (!seen.has(key)) {
			seen.add(key);
			out.push(v);
		}
	};

	const walker = win.document.createTreeWalker(win.document.body, (win as any).NodeFilter.SHOW_TEXT);
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		const text = (n.textContent ?? "").trim();
		const el = n.parentElement;
		if (!text || !el) continue;
		if (el.closest("svg, canvas, [disabled], [aria-disabled='true'], .visually-hidden:not(:focus):not(:active)")) continue;
		if (!visible(el, win)) continue;
		const cs = win.getComputedStyle(el);
		const fg = parseRgb(cs.color).slice(0, 3) as [number, number, number];
		const bg = effectiveBg(el, win);
		const size = parseFloat(cs.fontSize);
		const bold = Number(cs.fontWeight) >= 700;
		const large = size >= 24 || (size >= 18.66 && bold);
		const min = large ? 4.5 : 7;
		const ratio = contrast(fg, bg);
		if (ratio < min)
			push({ where: pathOf(el), ratio: Math.round(ratio * 100) / 100, min, fg: cs.color, bg: `rgb(${bg.join(",")})` });
	}

	win.document.querySelectorAll("svg path, svg circle, svg rect, svg line, svg polyline").forEach((shape) => {
		const cs = win.getComputedStyle(shape);
		if (!visible(shape, win)) return;
		if (shape.closest("[disabled], [aria-disabled='true']")) return;
		for (const prop of ["fill", "stroke"] as const) {
			const val = cs[prop];
			if (!val || val === "none") continue;
			const parsed = parseRgb(val);
			if (parsed[3] === 0) continue;
			const fg = parsed.slice(0, 3) as [number, number, number];
			const bg = effectiveBg(shape, win);
			const ratio = contrast(fg, bg);
			if (ratio < 3)
				push({ where: `${pathOf(shape)} (${prop})`, ratio: Math.round(ratio * 100) / 100, min: 3, fg: val, bg: `rgb(${bg.join(",")})` });
		}
	});
	return out;
};

const setScheme = (scheme: string) =>
	cy.document().then((d) => d.documentElement.setAttribute("data-scheme", scheme));

const check = (label: string) =>
	cy
		.get("body")
		.should(($b) => expect($b.text().trim().length, `rendered before ${label}`).to.be.greaterThan(10))
		.then(() => cy.document())
		.then((d) => collect(d.defaultView as unknown as Window))
		.then((v) => expect(v, label).to.deep.equal([]));

const SCHEMES = ["light", "dark"] as const;
const ANON_ROUTES = ["/", "/login", "/privacy", "/datenschutz"];

describe("rendered contrast, anonymous routes", () => {
	for (const scheme of SCHEMES) {
		for (const route of ANON_ROUTES) {
			it(`${route} in ${scheme}`, () => {
				cy.visit(route);
				setScheme(scheme);
				cy.get("body").should("be.visible");
				check(`${route} ${scheme}`);
			});
		}
	}
});

describe("rendered contrast, login error state", () => {
	for (const scheme of SCHEMES) {
		it(`wrong code error in ${scheme}`, () => {
			cy.visit("/login");
			setScheme(scheme);
			cy.intercept("POST", "/api/auth/request-code").as("rc");
			cy.get("#email").focus().type(`contrast-error-${scheme}@synth.kitchen`);
			cy.get("#submit").click();
			cy.wait("@rc").its("response.body.code").then((code: string) => {
				const wrong = code === "000000" ? "000001" : "000000";
				cy.get("#code").focus().type(wrong);
				cy.get("#submit").click();
				cy.get("#form-errors").should("contain.text", "Something went wrong");
				check(`login error ${scheme}`);
			});
			cy.delete(`contrast-error-${scheme}@synth.kitchen`);
		});
	}
});

describe("rendered contrast, signed-in editor states", () => {
	for (const scheme of SCHEMES) {
		it(`editor default, focus sweep, disabled, toast and recording in ${scheme}`, () => {
			cy.apiSignIn(`contrast-editor-${scheme}@synth.kitchen`);
			cy.visit("/patch/contrast-gate");
			setScheme(scheme);
			cy.contains("button", "start").click();
			cy.get(".toolbar").should("exist");
			check(`editor default ${scheme}`);
			cy.get("#record").click();
			cy.get("#record").should("contain.text", "stop (");
			check(`editor recording ${scheme}`);
			cy.get("#record").click();
			cy.get("#record").should("contain.text", "record");
			cy.document().then((d) => {
				const els = [...d.querySelectorAll("button:not([disabled]), input, a[href], [tabindex]")].filter((el) => el.getClientRects().length > 0).slice(0, 10);
				els.forEach((el, i) => {
					(el as HTMLElement).focus();
					check(`editor focus step ${i} ${scheme}`);
				});
			});
			cy.get("#save-to-cloud").click();
			cy.get(".toast").first().should("exist");
			check(`editor toast ${scheme}`);
			cy.delete(`contrast-editor-${scheme}@synth.kitchen`);
		});
	}
});

describe("rendered contrast, signed-in account", () => {
	for (const scheme of SCHEMES) {
		it(`/account in ${scheme}`, () => {
			cy.apiSignIn(`contrast-account-${scheme}@synth.kitchen`);
			cy.visit("/account");
			setScheme(scheme);
			cy.get("body").should("be.visible");
			check(`account ${scheme}`);
			cy.delete(`contrast-account-${scheme}@synth.kitchen`);
		});
	}
});
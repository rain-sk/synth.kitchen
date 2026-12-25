import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(resolve(__dirname, '../src/styles.css'), 'utf8');

type RGB = [number, number, number, number];

const parseColor = (s: string): RGB => {
	const t = s.trim();
	if (t.startsWith('#')) {
		let h = t.slice(1);
		if (h.length === 3) h = h.split('').map((c) => c + c).join('');
		return [
			parseInt(h.slice(0, 2), 16),
			parseInt(h.slice(2, 4), 16),
			parseInt(h.slice(4, 6), 16),
			1,
		];
	}
	const m = t.match(/rgba?\(([^)]+)\)/);
	if (!m) throw new Error(`unparseable color: ${t}`);
	const p = m[1].split(',').map((x) => parseFloat(x));
	return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
};

const over = (fg: RGB, bg: RGB): RGB => [
	fg[0] * fg[3] + bg[0] * (1 - fg[3]),
	fg[1] * fg[3] + bg[1] * (1 - fg[3]),
	fg[2] * fg[3] + bg[2] * (1 - fg[3]),
	1,
];

const luminance = (c: RGB): number => {
	const ch = (v: number) => {
		const x = v / 255;
		return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * ch(c[0]) + 0.7152 * ch(c[1]) + 0.0722 * ch(c[2]);
};

const contrast = (fgStr: string, bgStr: string): number => {
	const bg = parseColor(bgStr);
	const fg = over(parseColor(fgStr), bg);
	let l1 = luminance(fg);
	let l2 = luminance(bg);
	if (l1 < l2) [l1, l2] = [l2, l1];
	return (l1 + 0.05) / (l2 + 0.05);
};

const ruleBlock = (marker: string): string => {
	const i = css.indexOf(marker);
	expect(i, `CSS block not found: ${marker}`).toBeGreaterThan(-1);
	const start = css.indexOf('{', i);
	let depth = 0;
	for (let j = start; j < css.length; j++) {
		if (css[j] === '{') depth++;
		else if (css[j] === '}') {
			depth--;
			if (depth === 0) return css.slice(start + 1, j);
		}
	}
	throw new Error('unbalanced CSS braces');
};

const tokens = (src: string): Record<string, string> => {
	const t: Record<string, string> = {};
	for (const m of src.matchAll(/(--[\w-]+):\s*([^;]+);/g)) t[m[1]] = m[2].trim();
	return t;
};

const dark = tokens(ruleBlock(':root'));
const light = tokens(ruleBlock('prefers-color-scheme: light'));

const TEXT_PAIRS: Array<[string, string, string]> = [
	['--ink', '--bg', 'body text on bg'],
	['--ink', '--panel', 'body text / logo on panel'],
	['--ink', '--card', 'body text on card'],
	['--ink', '--panel-nested', 'body text on nested panel'],
	['--label', '--panel', 'labels on panel'],
	['--label', '--bg', 'labels on bg'],
	['--muted', '--panel', 'muted on panel'],
	['--muted', '--bg', 'muted on bg'],
	['--muted', '--card', 'muted on card'],
	['--signal', '--bg', 'links on bg'],
	['--signal', '--panel', 'links on panel'],
	['--signal', '--card', 'links on card'],
	['--ink', '--btn-on-signal', 'button text on btn-on-signal'],
	['--cream', '--purple', 'button text on purple'],
	['--danger', '--bg', 'danger text on bg'],
	['--danger', '--panel', 'danger text on panel'],
	['--danger', '--card', 'danger text on card'],
	['--danger-ink', '--danger-soft', 'error toast text'],
	['--ink-on-light', '--cream', 'toast text on cream'],
	['--ink-on-light', '--mint', 'toast text on mint'],
	['--cream', '--ink-on-light', 'toast action text'],
	['--cream', '#135853', 'auth-close text'],
	['--cream', '#821d30', 'draft-reset text'],
];

const GRAPHIC_PAIRS: Array<[string, string]> = [
	['--gold', '--panel'],
];

const themes: Array<[string, Record<string, string>]> = [
	['dark', dark],
	['light', light],
];

describe.each(themes)('theme: %s', (_name, t) => {
	it('text pairs meet WCAG AAA (7:1)', () => {
		const bad: string[] = [];
		for (const [fg, bg, label] of TEXT_PAIRS) {
			const fgVal = fg.startsWith('#') ? fg : t[fg];
			const bgVal = bg.startsWith('#') ? bg : t[bg];
			expect(fgVal, `missing fg token ${fg}`).toBeDefined();
			expect(bgVal, `missing bg token ${bg}`).toBeDefined();
			const r = contrast(fgVal, bgVal);
			if (r < 7) bad.push(`${label}: ${r.toFixed(2)} (${fg} on ${bg})`);
		}
		expect(bad, bad.join('\n')).toEqual([]);
	});

	it('graphic pairs meet the 3:1 non-text floor', () => {
		const bad: string[] = [];
		for (const [fg, bg] of GRAPHIC_PAIRS) {
			const r = contrast(t[fg], t[bg]);
			if (r < 3) bad.push(`${fg} on ${bg}: ${r.toFixed(2)}`);
		}
		expect(bad, bad.join('\n')).toEqual([]);
	});
});
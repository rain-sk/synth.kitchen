const DEFAULT_FILL = '#14100d';
const DEFAULT_STROKE = '#3ce87e';
const HLINE_COLOR = '#bc85ff';

export function initCvs(ctx: CanvasRenderingContext2D, _: number, __: number) {
	ctx.fillStyle = DEFAULT_FILL;
	ctx.strokeStyle = DEFAULT_STROKE;
}

export function primer(
	ctx: CanvasRenderingContext2D,
	width: number,
	height: number,
) {
	ctx.fillRect(0, 0, width, height);
	ctx.strokeStyle = HLINE_COLOR;
	ctx.beginPath();
	ctx.moveTo(0, height / 2);
	ctx.lineTo(width, height / 2);
	ctx.stroke();
	ctx.strokeStyle = DEFAULT_STROKE;
}

export function drawRawOsc(
	ctx: CanvasRenderingContext2D,
	data: Uint8Array,
	width: number,
	height: number,
) {
	ctx.beginPath();

	const sliceWidth = width / data.length;
	let x = 0;
	for (let i = 0; i < data.length; i++) {
		const v = (256.0 - data[i]) / 128.0;
		const y = v * (height / 2);

		if (i === 0) {
			ctx.moveTo(x, y);
		} else {
			ctx.lineTo(x, y);
		}

		x += sliceWidth;
	}
	ctx.stroke();
}

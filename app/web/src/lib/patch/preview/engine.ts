import {
	IAudioContext,
	IAudioNode,
	IAudioParam,
} from 'standardized-audio-context';
import {
	IoType,
	ModuleType,
	PatchState,
	ioKey,
	paramKey,
} from 'synth.kitchen-shared';

import { connectorLayout } from './connector-layout';

type AudioModule = typeof import('../audio');
type GetModuleGraphBuilder =
	typeof import('../components/module/module-graph-builders').getModuleGraphBuilder;

let audioModule: AudioModule | undefined;

const FADE_SECONDS = 0.08;

type ConnectionsBag = { state?: Record<string, unknown[]> };

type SerializedConnection = [
	output: { moduleId: string; channel: number; type: IoType },
	input: {
		moduleId: string;
		channel?: number;
		type?: IoType;
		name?: string;
	},
];

const connectionsOf = (state: PatchState): SerializedConnection[] => {
	const bag = state.connections as unknown as ConnectionsBag;
	const raw: Record<string, unknown[]> =
		bag.state ?? (state.connections as unknown as Record<string, unknown[]>);
	return (Object.values(raw) as SerializedConnection[]) ?? [];
};

const buildPreview = (
	state: PatchState,
	audio: AudioModule,
	getBuilder: GetModuleGraphBuilder,
): (() => Promise<void>) => {
	const { audioContext } = audio;
	const nodes: Array<{ disconnect?: () => void }> = [];
	const byId = new Map<string, Object>();
	const outputGains: IAudioParam[] = [];
	const outputTaps: Array<() => IAudioNode<IAudioContext>> = [];

	for (const module of Object.values(state.modules)) {
		const builder = getBuilder(module.type);
		if (!builder) {
			continue;
		}
		const node = builder.build();
		builder.init(node, module.state);
		nodes.push(node);
		byId.set(module.id, node);
		if (module.type === ModuleType.OUTPUT) {
			const gain = (node as { gain?: IAudioParam }).gain;
			if (gain) {
				outputGains.push(gain);
			}
			const tap = (node as { speaker?: () => IAudioNode<IAudioContext> })
				.speaker;
			if (tap) {
				outputTaps.push(tap.bind(node));
			}
		}
	}

	const io = new Map<string, () => IAudioNode<IAudioContext>>();
	const params = new Map<string, () => IAudioParam>();

	for (const [moduleId, module] of Object.entries(state.modules)) {
		const node = byId.get(moduleId);
		if (!node) {
			continue;
		}
		const layout = connectorLayout(
			module.type,
			node as Parameters<typeof connectorLayout>[1],
		);
		Object.values(layout.inputs).forEach((accessor, channel) => {
			io.set(
				ioKey({ moduleId, channel, type: IoType.input }),
				accessor as () => IAudioNode<IAudioContext>,
			);
		});
		Object.values(layout.outputs).forEach((accessor, channel) => {
			io.set(
				ioKey({ moduleId, channel, type: IoType.output }),
				accessor as () => IAudioNode<IAudioContext>,
			);
		});
		Object.entries(layout.params).forEach(([name, param]) => {
			params.set(paramKey({ moduleId, name }), () => param);
		});
	}

	let wired = 0;
	for (const [output, input] of connectionsOf(state)) {
		if (!output?.moduleId || !input?.moduleId) {
			continue;
		}
		const outputAccessor = io.get(
			ioKey({
				moduleId: output.moduleId,
				channel: output.channel,
				type: IoType.output,
			}),
		);
		const inputAccessor =
			input.type === undefined
				? params.get(paramKey({ moduleId: input.moduleId, name: input.name ?? '' }))
				: io.get(
						ioKey({
							moduleId: input.moduleId,
							channel: input.channel ?? 0,
							type: input.type,
						}),
					);
		if (!outputAccessor || !inputAccessor) {
			continue;
		}
		try {
			outputAccessor().connect(inputAccessor() as never);
			wired++;
		} catch (e) {
			console.warn(e);
		}
	}

	const analyser = audioContext.current.createAnalyser();
	analyser.fftSize = 2048;
	for (const tap of outputTaps) {
		try {
			tap().connect(analyser);
		} catch (e) {
			console.warn(e);
		}
	}
	const samples = new Uint8Array(analyser.fftSize);
	const rmsOf = (
		an: { getByteTimeDomainData(buf: Uint8Array): void },
		buf: Uint8Array,
	) => {
		an.getByteTimeDomainData(buf);
		let sum = 0;
		for (let i = 0; i < buf.length; i++) {
			const v = (buf[i] - 128) / 128;
			sum += v * v;
		}
		return Math.sqrt(sum / buf.length);
	};
	const previewWindow = window as { __synthPreview?: unknown };
	previewWindow.__synthPreview = {
		getState: () => audioContext.current.state,
		getTime: () => audioContext.currentTime,
		diag: () => ({
			taps: outputTaps.length,
			wired,
			modules: byId.size,
			rms: rmsOf(analyser, samples),
		}),
		getRms: () => {
			analyser.getByteTimeDomainData(samples);
			let sum = 0;
			for (let i = 0; i < samples.length; i++) {
				const v = (samples[i] - 128) / 128;
				sum += v * v;
			}
			return Math.sqrt(sum / samples.length);
		},
	};

	let teardownDone: Promise<void> | undefined;
	const teardown = (): Promise<void> => {
		if (teardownDone) {
			return teardownDone;
		}
		previewWindow.__synthPreview = undefined;
		try {
			analyser.disconnect();
		} catch (e) {
			console.warn(e);
		}
		const now = audioContext.currentTime;
		for (const gain of outputGains) {
			try {
				gain.cancelScheduledValues(now);
				gain.setValueAtTime(gain.value, now);
				gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
			} catch (e) {
				console.warn(e);
			}
		}
		teardownDone = new Promise<void>((resolve) => {
			window.setTimeout(() => {
				for (const node of nodes) {
					try {
						node.disconnect?.();
					} catch (e) {
						console.warn(e);
					}
				}
				resolve();
			}, FADE_SECONDS * 1000 + 20);
		});
		return teardownDone;
	};
	return teardown;
};

let active: { patchId: string; stop: () => Promise<void> } | undefined;
let lastPlayed: {
	patchId: string;
	loadState: () => Promise<PatchState | undefined>;
} | undefined;
let requestToken = 0;
let teardown: Promise<void> | undefined;
const listeners = new Set<(patchId: string | undefined) => void>();

const notify = () => {
	const patchId = active?.patchId;
	for (const listener of listeners) {
		listener(patchId);
	}
};

export const patchPreview = {
	get activePatchId(): string | undefined {
		return active?.patchId;
	},

	get hasPreview(): boolean {
		return !!active || !!lastPlayed;
	},

	get isActive(): boolean {
		return !!active;
	},

	toggleActive(): Promise<void> {
		if (active) {
			return this.stop();
		}
		if (lastPlayed) {
			return this.toggle(lastPlayed.patchId, lastPlayed.loadState);
		}
		return Promise.resolve();
	},

	subscribe(listener: (patchId: string | undefined) => void): () => void {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	},

	stop(): Promise<void> {
		requestToken++;
		if (active) {
			const previous = active;
			active = undefined;
			teardown = previous.stop();
			notify();
		}
		return teardown ?? Promise.resolve();
	},

	async toggle(
		patchId: string,
		loadState: () => Promise<PatchState | undefined>,
	): Promise<void> {
		const togglingOff = active?.patchId === patchId;
		await this.stop();
		if (togglingOff) {
			return;
		}
		const token = requestToken;
		let state: PatchState | undefined;
		try {
			state = await loadState();
		} catch (e) {
			console.error(e);
		}
		if (!state || token !== requestToken) {
			return;
		}
		audioModule ??= await import('../audio');
		const audio = audioModule;
		const { getModuleGraphBuilder } = await import(
			'../components/module/module-graph-builders'
		);
		try {
			await audio.initAudio();
			await audio.audioContext.current.resume();
		} catch (e) {
			console.error(e);
			return;
		}
		if (token !== requestToken) {
			return;
		}
		try {
			active = {
				patchId,
				stop: buildPreview(state, audio, getModuleGraphBuilder),
			};
			lastPlayed = { patchId, loadState };
			notify();
		} catch (e) {
			console.error(e);
		}
	},
};
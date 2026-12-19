import { IAudioContext, IAudioNode, IAudioParam } from 'standardized-audio-context';
import { ModuleType } from 'synth.kitchen-shared';

import { ModuleGraphBuilders } from '../components/module/module-graph-builders';

export type ConnectorLayout = {
	inputs: Record<string, () => IAudioNode<IAudioContext>>;
	outputs: Record<string, () => IAudioNode<IAudioContext>>;
	params: Record<string, IAudioParam>;
};

type NodeOf<T extends ModuleType> = ReturnType<
	ModuleGraphBuilders[T]['build']
>;

const empty: ConnectorLayout = { inputs: {}, outputs: {}, params: {} };

export const connectorLayout = <T extends ModuleType>(
	type: T,
	node: NodeOf<T>,
): ConnectorLayout => {
	switch (type) {
		case ModuleType.CLOCK: {
			const clock = node as NodeOf<typeof ModuleType.CLOCK>;
			return {
				...empty,
				inputs: { sync: clock.node },
				outputs: { trigger: clock.node },
				params: { tempo: clock.tempo },
			};
		}
		case ModuleType.COMPRESSOR: {
			const comp = node as NodeOf<typeof ModuleType.COMPRESSOR>;
			return {
				...empty,
				inputs: { input: () => comp },
				outputs: { output: () => comp },
				params: {
					threshold: comp.threshold,
					knee: comp.knee,
					ratio: comp.ratio,
					attack: comp.attack,
					release: comp.release,
				},
			};
		}
		case ModuleType.DELAY: {
			const delay = node as NodeOf<typeof ModuleType.DELAY>;
			return {
				...empty,
				inputs: { input: () => delay },
				outputs: { output: () => delay },
				params: { time: delay.delayTime },
			};
		}
		case ModuleType.ENVELOPE: {
			const env = node as NodeOf<typeof ModuleType.ENVELOPE>;
			return {
				...empty,
				inputs: { trigger: env.sync },
				outputs: { control: env.gain },
				params: {
					hold: env.hold,
					attack: env.attack,
					decay: env.decay,
					sustain: env.sustain,
					release: env.release,
					peak: env.peak,
				},
			};
		}
		case ModuleType.FILTER: {
			const filter = node as NodeOf<typeof ModuleType.FILTER>;
			return {
				...empty,
				inputs: { input: filter.input },
				outputs: { output: filter.output },
				params: {
					frequency: filter.frequency,
					transpose: filter.transpose,
					detune: filter.detune,
					Q: filter.Q,
					gain: filter.gain,
				},
			};
		}
		case ModuleType.GAIN: {
			const gain = node as NodeOf<typeof ModuleType.GAIN>;
			return {
				...empty,
				inputs: { input: () => gain },
				outputs: { output: () => gain },
				params: { gain: gain.gain },
			};
		}
		case ModuleType.GATE: {
			const gate = node as NodeOf<typeof ModuleType.GATE>;
			return {
				...empty,
				inputs: { sync: gate.node },
				outputs: { output: gate.node },
				params: { gate: gate.gate },
			};
		}
		case ModuleType.LIMITER: {
			const limiter = node as NodeOf<typeof ModuleType.LIMITER>;
			return {
				...empty,
				inputs: { input: limiter.input },
				outputs: { output: limiter.output },
			};
		}
		case ModuleType.MIDI_CC: {
			const cc = node as NodeOf<typeof ModuleType.MIDI_CC>;
			return {
				...empty,
				outputs: { control: cc.output },
				params: { min: cc.min, max: cc.max },
			};
		}
		case ModuleType.MIDI_CLOCK: {
			const clock = node as NodeOf<typeof ModuleType.MIDI_CLOCK>;
			return { ...empty, outputs: { trigger: clock.node } };
		}
		case ModuleType.MIDI_TRIGGER: {
			const trigger = node as NodeOf<typeof ModuleType.MIDI_TRIGGER>;
			return { ...empty, outputs: { trigger: trigger.output } };
		}
		case ModuleType.NOISE: {
			const noise = node as NodeOf<typeof ModuleType.NOISE>;
			return {
				...empty,
				outputs: { output: noise.output },
				params: { level: noise.level },
			};
		}
		case ModuleType.OSCILLATOR: {
			const osc = node as NodeOf<typeof ModuleType.OSCILLATOR>;
			return {
				...empty,
				outputs: { output: osc.output },
				params: {
					frequency: osc.frequency,
					transpose: osc.transpose,
					detune: osc.detune,
					level: osc.level,
				},
			};
		}
		case ModuleType.OUTPUT: {
			const output = node as NodeOf<typeof ModuleType.OUTPUT>;
			return {
				...empty,
				inputs: { speaker: output.speaker },
				outputs: { resampling: output.resampling },
				params: { gain: output.gain },
			};
		}
		case ModuleType.PAN: {
			const pan = node as NodeOf<typeof ModuleType.PAN>;
			return {
				...empty,
				inputs: { input: () => pan },
				outputs: { output: () => pan },
				params: { pan: pan.pan },
			};
		}
		case ModuleType.SCOPE: {
			const scope = node as NodeOf<typeof ModuleType.SCOPE>;
			return {
				...empty,
				inputs: { input: scope.input },
				outputs: { output: scope.output },
			};
		}
		case ModuleType.SEQUENCER: {
			const seq = node as NodeOf<typeof ModuleType.SEQUENCER>;
			return {
				...empty,
				inputs: { trigger: seq.node },
				outputs: { control: seq.node },
				params: {
					steps: seq.steps,
					slide: seq.slide,
					step_1: seq.step0,
					step_2: seq.step1,
					step_3: seq.step2,
					step_4: seq.step3,
					step_5: seq.step4,
					step_6: seq.step5,
					step_7: seq.step6,
					step_8: seq.step7,
					step_9: seq.step8,
					step_10: seq.step9,
					step_11: seq.step10,
					step_12: seq.step11,
					step_13: seq.step12,
					step_14: seq.step13,
					step_15: seq.step14,
					step_16: seq.step15,
				},
			};
		}
		case ModuleType.SHIFT: {
			const shift = node as NodeOf<typeof ModuleType.SHIFT>;
			return {
				...empty,
				inputs: { input: shift.io },
				outputs: { output: shift.io },
				params: {
					'input-min': shift.inputMin,
					'input-max': shift.inputMax,
					'output-min': shift.outputMin,
					'output-max': shift.outputMax,
				},
			};
		}
		case ModuleType.VCA: {
			const vca = node as NodeOf<typeof ModuleType.VCA>;
			return {
				...empty,
				inputs: { input: vca.gain, trigger: vca.sync },
				outputs: { output: vca.gain },
				params: {
					hold: vca.hold,
					attack: vca.attack,
					decay: vca.decay,
					sustain: vca.sustain,
					release: vca.release,
					peak: vca.peak,
				},
			};
		}
	}
};
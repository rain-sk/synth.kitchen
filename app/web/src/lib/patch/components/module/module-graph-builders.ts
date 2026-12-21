import {
	IAudioContext,
	IDynamicsCompressorNode,
	IDelayNode,
	IGainNode,
	IStereoPannerNode,
} from 'standardized-audio-context';
import {
	COMPRESSOR_STATE_VERSIONS,
	CLOCK_STATE_VERSIONS,
	DELAY_STATE_VERSIONS,
	ENVELOPE_STATE_VERSIONS,
	FILTER_STATE_VERSIONS,
	GAIN_STATE_VERSIONS,
	GATE_STATE_VERSIONS,
	LIMITER_STATE_VERSIONS,
	MIDI_CC_STATE_VERSIONS,
	MIDI_CLOCK_STATE_VERSIONS,
	MIDI_TRIGGER_STATE_VERSIONS,
	ModuleState,
	ModuleType,
	NOISE_STATE_VERSIONS,
	OSCILLATOR_STATE_VERSIONS,
	OUTPUT_STATE_VERSIONS,
	PAN_STATE_VERSIONS,
	SCOPE_STATE_VERSIONS,
	SEQUENCER_STATE_VERSIONS,
	SHIFT_STATE_VERSIONS,
	VCA_STATE_VERSIONS,
} from 'synth.kitchen-shared';
import { WebMidi } from 'webmidi';

import { audioContext } from '../../audio';
import { ClockNode } from '../../audio/nodes/clock';
import { EnvelopeNode } from '../../audio/nodes/envelope';
import { FilterNode } from '../../audio/nodes/filter';
import { GateNode } from '../../audio/nodes/gate';
import { LimiterNode } from '../../audio/nodes/limiter';
import { MidiCcNode } from '../../audio/nodes/midi-cc';
import { MidiClockNode } from '../../audio/nodes/midi-clock';
import { MidiTriggerNode } from '../../audio/nodes/midi-trigger';
import { NoiseNode } from '../../audio/nodes/noise';
import { OscillatorNode } from '../../audio/nodes/oscillator';
import { OutputNode } from '../../audio/nodes/output';
import { ScopeNode } from '../../audio/nodes/scope';
import { SequencerNode } from '../../audio/nodes/sequencer';
import { ShiftNode } from '../../audio/nodes/shift';
import { VcaNode } from '../../audio/nodes/vca';

export interface ModuleGraphBuilder<G extends Object, S> {
	build: () => G;
	init: (graph: G, state?: S) => S;
}

const clockStateFromNode = (clock: ClockNode): ModuleState['CLOCK'] => ({
	version: CLOCK_STATE_VERSIONS[0],
	tempo: clock.tempo.value,
});

const initClock = (
	clock: ClockNode,
	state?: ModuleState['CLOCK'],
): ModuleState['CLOCK'] => {
	if (state) {
		clock.tempo.setValueAtTime(state.tempo, audioContext.currentTime);
		return state;
	} else {
		return clockStateFromNode(clock);
	}
};

const compressorStateFromNode = (
	node: IDynamicsCompressorNode<IAudioContext>,
): ModuleState['COMPRESSOR'] => ({
	version: COMPRESSOR_STATE_VERSIONS[0],
	attack: parseFloat(Number(node.attack.value).toPrecision(8)),
	knee: node.knee.value,
	ratio: node.ratio.value,
	release: node.release.value,
	threshold: node.threshold.value,
});

const initCompressor = (
	compressor: IDynamicsCompressorNode<IAudioContext>,
	state?: ModuleState['COMPRESSOR'],
) => {
	if (state) {
		compressor.attack.setValueAtTime(state.attack, audioContext.currentTime);
		compressor.knee.setValueAtTime(state.knee, audioContext.currentTime);
		compressor.ratio.setValueAtTime(state.ratio, audioContext.currentTime);
		compressor.release.setValueAtTime(state.release, audioContext.currentTime);
		compressor.threshold.setValueAtTime(
			state.threshold,
			audioContext.currentTime,
		);
		return state;
	} else {
		return compressorStateFromNode(compressor);
	}
};

const delayStateFromNode = (
	node: IDelayNode<IAudioContext>,
): ModuleState['DELAY'] => ({
	version: DELAY_STATE_VERSIONS[0],
	delayTime: node.delayTime.value,
});

const initDelay = (
	delay: IDelayNode<IAudioContext>,
	state?: ModuleState['DELAY'],
) => {
	if (state) {
		delay.delayTime.setValueAtTime(state.delayTime, audioContext.currentTime);
		return state;
	} else {
		return delayStateFromNode(delay);
	}
};

const envelopeStateFromNode = (
	node: EnvelopeNode,
): ModuleState['ENVELOPE'] => ({
	version: ENVELOPE_STATE_VERSIONS[0],
	hold: Math.round(node.hold.value * 10000) / 10000,
	attack: Math.round(node.attack.value * 100) / 100,
	decay: Math.round(node.decay.value * 100) / 100,
	sustain: Math.round(node.sustain.value * 100) / 100,
	release: Math.round(node.release.value * 100) / 100,
	peak: Math.round(node.peak.value * 100) / 100,
});

const initEnvelope = (
	envelope: EnvelopeNode,
	state?: ModuleState['ENVELOPE'],
) => {
	if (state) {
		envelope.hold.setValueAtTime(state.hold, audioContext.currentTime);
		envelope.attack.setValueAtTime(state.attack, audioContext.currentTime);
		envelope.decay.setValueAtTime(state.decay, audioContext.currentTime);
		envelope.sustain.setValueAtTime(state.sustain, audioContext.currentTime);
		envelope.release.setValueAtTime(state.release, audioContext.currentTime);
		envelope.peak.setValueAtTime(state.peak, audioContext.currentTime);
		return state;
	} else {
		return envelopeStateFromNode(envelope);
	}
};

const filterStateFromNode = (filter: FilterNode): ModuleState['FILTER'] => ({
	version: FILTER_STATE_VERSIONS[0],
	transpose: filter.transpose.value,
	frequency: filter.frequency.value,
	detune: filter.detune.value,
	Q: filter.Q.value,
	gain: filter.gain.value,
	type: filter.type,
});

const initFilter = (filter: FilterNode, state?: ModuleState['FILTER']) => {
	if (state) {
		filter.frequency.setValueAtTime(state.frequency, audioContext.currentTime);
		filter.detune.setValueAtTime(state.detune, audioContext.currentTime);
		filter.Q.setValueAtTime(state.Q, audioContext.currentTime);
		filter.gain.setValueAtTime(state.gain, audioContext.currentTime);
		filter.type = state.type;
		return state;
	} else {
		return filterStateFromNode(filter);
	}
};

const gainStateFromNode = (
	node: IGainNode<IAudioContext>,
): ModuleState['GAIN'] => ({
	version: GAIN_STATE_VERSIONS[0],
	gain: node.gain.value,
});

const initGain = (
	gain: IGainNode<IAudioContext>,
	state?: ModuleState['GAIN'],
) => {
	if (state) {
		gain.gain.setValueAtTime(state.gain, audioContext.currentTime);
		return state;
	} else {
		return gainStateFromNode(gain);
	}
};

const gateStateFromNode = (gate: GateNode): ModuleState['GATE'] => ({
	version: GATE_STATE_VERSIONS[0],
	gate: gate.gate.value,
});

const initGate = (gate: GateNode, state?: ModuleState['GATE']) => {
	if (state) {
		gate.gate.setValueAtTime(state.gate, audioContext.currentTime);
		return state;
	} else {
		return gateStateFromNode(gate);
	}
};

const initLimiter = (): ModuleState['LIMITER'] => ({
	version: LIMITER_STATE_VERSIONS[0],
});

const midiCcStateFromNode = (node: MidiCcNode): ModuleState['MIDI_CC'] => ({
	version: MIDI_CC_STATE_VERSIONS[0],
	input: node.inputName,
	cc: node.cc,
	channel: node.channel,
	max: node.max?.value ?? 1,
	min: node.min?.value ?? 0,
});

const initMidiCc = (cc: MidiCcNode, state?: ModuleState['MIDI_CC']) => {
	if (state) {
		try {
			cc.setConfig({
				cc: state.cc,
				channel: state.channel,
				inputName: state.input ? state.input : WebMidi.inputs[0].name,
			});
			cc.max?.setValueAtTime(state.max, audioContext.currentTime);
			cc.min?.setValueAtTime(state.min, audioContext.currentTime);
		} catch (e) {
			console.error(e);
		}
		return state;
	} else {
		return midiCcStateFromNode(cc);
	}
};

const midiClockStateFromNode = (
	clock: MidiClockNode,
): ModuleState['MIDI_CLOCK'] => ({
	version: MIDI_CLOCK_STATE_VERSIONS[0],
	input: clock.inputName,
});

const initMidiClock = (
	clock: MidiClockNode,
	state?: ModuleState['MIDI_CLOCK'],
) => {
	if (state) {
		try {
			clock.setInput(state.input ? state.input : WebMidi.inputs[0]?.name ?? '');
		} catch (e) {
			console.error(e);
		}
		return state;
	} else {
		return midiClockStateFromNode(clock);
	}
};

const midiTriggerStateFromNode = (
	clock: MidiTriggerNode,
): ModuleState['MIDI_TRIGGER'] => ({
	version: MIDI_TRIGGER_STATE_VERSIONS[0],
	input: clock.inputName,
	note: clock.note,
});

const initMidiTrigger = (
	trigger: MidiTriggerNode,
	state?: ModuleState['MIDI_TRIGGER'],
) => {
	if (state) {
		try {
			trigger.setInput(
				state.input ? state.input : WebMidi.inputs[0]?.name ?? '',
			);
			trigger.setNote(state.note);
		} catch (e) {
			console.error(e);
		}
		return state;
	} else {
		return midiTriggerStateFromNode(trigger);
	}
};

const noiseStateFromNode = (node: NoiseNode): ModuleState['NOISE'] => ({
	version: NOISE_STATE_VERSIONS[0],
	level: node.level.value,
});

const initNoise = (noise: NoiseNode, state?: ModuleState['NOISE']) => {
	if (!noise) {
		throw Error('uninitialized ref');
	}

	if (state) {
		noise.level.setValueAtTime(state.level, audioContext.currentTime);
	} else {
		state = noiseStateFromNode(noise);
	}

	return state;
};

export const nodeTranspose = (detune: number) => {
	const sign = detune > 0 ? 1 : -1;
	return sign * Math.floor(Math.abs(detune) / 100);
};

export const nodeDetune = (detune: number) => {
	const sign = detune > 0 ? 1 : -1;
	return sign * (Math.abs(detune) % 100);
};

export const effectiveDetune = (transpose: number, detune: number) =>
	transpose * 100 + detune;

const oscillatorStateFromNode = (
	node: OscillatorNode,
): ModuleState['OSCILLATOR'] => ({
	version: OSCILLATOR_STATE_VERSIONS[0],
	frequency: node.frequency.value,
	transpose: node.transpose.value,
	detune: node.detune.value,
	level: node.level.value,
	waveform: node.waveform,
});

const initOscillator = (
	oscillator: OscillatorNode,
	state?: ModuleState['OSCILLATOR'],
) => {
	if (!oscillator) {
		throw Error('uninitialized ref');
	}

	if (state) {
		const computedDetune = effectiveDetune(state.transpose, state.detune);
		const transpose = nodeTranspose(computedDetune);
		const detune = nodeDetune(computedDetune);
		oscillator.transpose.setValueAtTime(transpose, audioContext.currentTime);
		oscillator.detune.setValueAtTime(detune, audioContext.currentTime);
		oscillator.frequency.setValueAtTime(
			state.frequency,
			audioContext.currentTime,
		);
		oscillator.level.setValueAtTime(state.level, audioContext.currentTime);
		oscillator.waveform = state.waveform;
	} else {
		state = oscillatorStateFromNode(oscillator);
	}

	return state;
};

const outputStateFromNode = (node: OutputNode): ModuleState['OUTPUT'] => ({
	version: OUTPUT_STATE_VERSIONS[0],
	gain: node.gain.value,
});

const initOutput = (output: OutputNode, state?: ModuleState['OUTPUT']) => {
	if (state) {
		output.gain.setValueAtTime(state.gain, audioContext.currentTime);
		return state;
	} else {
		return outputStateFromNode(output);
	}
};

const panStateFromNode = (
	node: IStereoPannerNode<IAudioContext>,
): ModuleState['PAN'] => ({
	version: PAN_STATE_VERSIONS[0],
	pan: node.pan.value,
});

const initPan = (
	pan: IStereoPannerNode<IAudioContext>,
	state?: ModuleState['PAN'],
) => {
	if (state) {
		pan.pan.setValueAtTime(state.pan, audioContext.currentTime);
		return state;
	} else {
		return panStateFromNode(pan);
	}
};

const initScope = (): ModuleState['SCOPE'] => ({
	version: SCOPE_STATE_VERSIONS[0],
});

const sequencerStateFromNode = (
	sequencer: SequencerNode,
): ModuleState['SEQUENCER'] => ({
	version: SEQUENCER_STATE_VERSIONS[0],
	steps: sequencer.steps.value,
	slide: sequencer.slide.value,
	step0: sequencer.step0.value,
	step1: sequencer.step1.value,
	step2: sequencer.step2.value,
	step3: sequencer.step3.value,
	step4: sequencer.step4.value,
	step5: sequencer.step5.value,
	step6: sequencer.step6.value,
	step7: sequencer.step7.value,
	step8: sequencer.step8.value,
	step9: sequencer.step9.value,
	step10: sequencer.step10.value,
	step11: sequencer.step11.value,
	step12: sequencer.step12.value,
	step13: sequencer.step13.value,
	step14: sequencer.step14.value,
	step15: sequencer.step15.value,
});

const initSequencer = (
	sequencer: SequencerNode,
	state?: ModuleState['SEQUENCER'],
) => {
	if (state) {
		sequencer.steps.setValueAtTime(state.steps, audioContext.currentTime);
		sequencer.slide.setValueAtTime(state.slide ?? 0, audioContext.currentTime);
		sequencer.step0.setValueAtTime(state.step0, audioContext.currentTime);
		sequencer.step1.setValueAtTime(state.step1, audioContext.currentTime);
		sequencer.step2.setValueAtTime(state.step2, audioContext.currentTime);
		sequencer.step3.setValueAtTime(state.step3, audioContext.currentTime);
		sequencer.step4.setValueAtTime(state.step4, audioContext.currentTime);
		sequencer.step5.setValueAtTime(state.step5, audioContext.currentTime);
		sequencer.step6.setValueAtTime(state.step6, audioContext.currentTime);
		sequencer.step7.setValueAtTime(state.step7, audioContext.currentTime);
		sequencer.step8.setValueAtTime(state.step8, audioContext.currentTime);
		sequencer.step9.setValueAtTime(state.step9, audioContext.currentTime);
		sequencer.step10.setValueAtTime(state.step10, audioContext.currentTime);
		sequencer.step11.setValueAtTime(state.step11, audioContext.currentTime);
		sequencer.step12.setValueAtTime(state.step12, audioContext.currentTime);
		sequencer.step13.setValueAtTime(state.step13, audioContext.currentTime);
		sequencer.step14.setValueAtTime(state.step14, audioContext.currentTime);
		sequencer.step15.setValueAtTime(state.step15, audioContext.currentTime);
		return state;
	} else {
		return sequencerStateFromNode(sequencer);
	}
};

const shiftStateFromNode = (shift: ShiftNode): ModuleState['SHIFT'] => ({
	version: SHIFT_STATE_VERSIONS[0],
	inputMin: shift.inputMin.value,
	inputMax: shift.inputMax.value,
	outputMin: shift.outputMin.value,
	outputMax: shift.outputMax.value,
});

const initShift = (shift: ShiftNode, state?: ModuleState['SHIFT']) => {
	if (state) {
		shift.inputMin.setValueAtTime(state.inputMin, audioContext.currentTime);
		shift.inputMax.setValueAtTime(state.inputMax, audioContext.currentTime);
		shift.outputMin.setValueAtTime(state.outputMin, audioContext.currentTime);
		shift.outputMax.setValueAtTime(state.outputMax, audioContext.currentTime);
		return state;
	} else {
		return shiftStateFromNode(shift);
	}
};

const vcaStateFromNode = (node: VcaNode): ModuleState['VCA'] => ({
	version: VCA_STATE_VERSIONS[0],
	hold: Math.round(node.hold.value * 1000) / 1000,
	attack: Math.round(node.attack.value * 1000) / 1000,
	decay: Math.round(node.decay.value * 1000) / 1000,
	sustain: Math.round(node.sustain.value * 1000) / 1000,
	release: Math.round(node.release.value * 1000) / 1000,
	peak: Math.round(node.peak.value * 1000) / 1000,
});

const initVca = (vca: VcaNode, state?: ModuleState['VCA']) => {
	if (state) {
		vca.hold.setValueAtTime(state.hold, audioContext.currentTime);
		vca.attack.setValueAtTime(state.attack, audioContext.currentTime);
		vca.decay.setValueAtTime(state.decay, audioContext.currentTime);
		vca.sustain.setValueAtTime(state.sustain, audioContext.currentTime);
		vca.release.setValueAtTime(state.release, audioContext.currentTime);
		vca.peak.setValueAtTime(state.peak, audioContext.currentTime);
		return state;
	} else {
		return vcaStateFromNode(vca);
	}
};

export type ModuleGraphBuilders = {
	[ModuleType.CLOCK]: ModuleGraphBuilder<ClockNode, ModuleState['CLOCK']>;
	[ModuleType.COMPRESSOR]: ModuleGraphBuilder<
		IDynamicsCompressorNode<IAudioContext>,
		ModuleState['COMPRESSOR']
	>;
	[ModuleType.DELAY]: ModuleGraphBuilder<
		IDelayNode<IAudioContext>,
		ModuleState['DELAY']
	>;
	[ModuleType.ENVELOPE]: ModuleGraphBuilder<EnvelopeNode, ModuleState['ENVELOPE']>;
	[ModuleType.FILTER]: ModuleGraphBuilder<FilterNode, ModuleState['FILTER']>;
	[ModuleType.GAIN]: ModuleGraphBuilder<
		IGainNode<IAudioContext>,
		ModuleState['GAIN']
	>;
	[ModuleType.GATE]: ModuleGraphBuilder<GateNode, ModuleState['GATE']>;
	[ModuleType.LIMITER]: ModuleGraphBuilder<LimiterNode, ModuleState['LIMITER']>;
	[ModuleType.MIDI_CC]: ModuleGraphBuilder<MidiCcNode, ModuleState['MIDI_CC']>;
	[ModuleType.MIDI_CLOCK]: ModuleGraphBuilder<
		MidiClockNode,
		ModuleState['MIDI_CLOCK']
	>;
	[ModuleType.MIDI_TRIGGER]: ModuleGraphBuilder<
		MidiTriggerNode,
		ModuleState['MIDI_TRIGGER']
	>;
	[ModuleType.NOISE]: ModuleGraphBuilder<NoiseNode, ModuleState['NOISE']>;
	[ModuleType.OSCILLATOR]: ModuleGraphBuilder<
		OscillatorNode,
		ModuleState['OSCILLATOR']
	>;
	[ModuleType.OUTPUT]: ModuleGraphBuilder<OutputNode, ModuleState['OUTPUT']>;
	[ModuleType.PAN]: ModuleGraphBuilder<
		IStereoPannerNode<IAudioContext>,
		ModuleState['PAN']
	>;
	[ModuleType.SCOPE]: ModuleGraphBuilder<ScopeNode, ModuleState['SCOPE']>;
	[ModuleType.SEQUENCER]: ModuleGraphBuilder<
		SequencerNode,
		ModuleState['SEQUENCER']
	>;
	[ModuleType.SHIFT]: ModuleGraphBuilder<ShiftNode, ModuleState['SHIFT']>;
	[ModuleType.VCA]: ModuleGraphBuilder<VcaNode, ModuleState['VCA']>;
};

const builtInBuilders: ModuleGraphBuilders = {
	[ModuleType.CLOCK]: { build: () => new ClockNode(), init: initClock },
	[ModuleType.COMPRESSOR]: {
		build: () => audioContext.current.createDynamicsCompressor(),
		init: initCompressor,
	},
	[ModuleType.DELAY]: {
		build: () => audioContext.current.createDelay(179.99999999999),
		init: initDelay,
	},
	[ModuleType.ENVELOPE]: { build: () => new EnvelopeNode(), init: initEnvelope },
	[ModuleType.FILTER]: { build: () => new FilterNode(), init: initFilter },
	[ModuleType.GAIN]: {
		build: () => audioContext.current.createGain(),
		init: initGain,
	},
	[ModuleType.GATE]: { build: () => new GateNode(), init: initGate },
	[ModuleType.LIMITER]: { build: () => new LimiterNode(), init: initLimiter },
	[ModuleType.MIDI_CC]: { build: () => new MidiCcNode(), init: initMidiCc },
	[ModuleType.MIDI_CLOCK]: {
		build: () => new MidiClockNode(),
		init: initMidiClock,
	},
	[ModuleType.MIDI_TRIGGER]: {
		build: () => new MidiTriggerNode(),
		init: initMidiTrigger,
	},
	[ModuleType.NOISE]: { build: () => new NoiseNode(), init: initNoise },
	[ModuleType.OSCILLATOR]: {
		build: () => new OscillatorNode(),
		init: initOscillator,
	},
	[ModuleType.OUTPUT]: { build: () => new OutputNode(), init: initOutput },
	[ModuleType.PAN]: {
		build: () => audioContext.current.createStereoPanner(),
		init: initPan,
	},
	[ModuleType.SCOPE]: { build: () => new ScopeNode(), init: initScope },
	[ModuleType.SEQUENCER]: {
		build: () => new SequencerNode(),
		init: initSequencer,
	},
	[ModuleType.SHIFT]: { build: () => new ShiftNode(), init: initShift },
	[ModuleType.VCA]: { build: () => new VcaNode(), init: initVca },
};

const dynamicBuilders = new Map<string, ModuleGraphBuilder<Object, any>>();

export const registerModuleGraphBuilder = (
	type: string,
	builder: ModuleGraphBuilder<Object, any>,
) => {
	dynamicBuilders.set(type, builder);
};

export const getModuleGraphBuilder = (type: string) => {
	const builder =
		(
			builtInBuilders as unknown as Record<
				string,
				ModuleGraphBuilder<Object, any>
			>
		)[type] ?? dynamicBuilders.get(type);
	if (!builder) {
		throw Error(`no module builder for type ${type}`);
	}
	return builder;
};
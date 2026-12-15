import React, { useCallback, useEffect, useRef } from 'react';
import { Module, ModuleType } from 'synth.kitchen-shared';

import { audioContext } from '../../audio';

import { IoConnectors } from '../module-ui/io-connectors';
import { NumberParameter } from '../module-ui/number-parameter';
import { RadioParameter } from '../module-ui/radio-parameter';
import { useNode } from './use-node';
import {
	effectiveDetune,
	nodeDetune,
	nodeTranspose,
} from './module-graph-builders';

export const OscillatorModule: React.FC<{
	module: Module<ModuleType.OSCILLATOR>;
}> = ({ module }) => {
	const { node, state, setState } = useNode(module);

	const commitWaveformChange = useCallback(
		(waveform: any) => {
			if (node) {
				node.waveform = waveform;
				setState({
					...state,
					waveform,
				});
			}
		},
		[state],
	);

	const commitFrequencyChange = useCallback(
		(frequency: number) => {
			node.frequency.linearRampToValueAtTime(
				frequency,
				audioContext.currentTime,
			);
			setState({
				...state,
				frequency,
			});
		},
		[state],
	);

	const commitTransposeChange = useCallback(
		(transpose: number) => {
			node.transpose.linearRampToValueAtTime(
				transpose,
				audioContext.currentTime,
			);
			setState({
				...state,
				transpose,
			});
		},
		[state],
	);

	const commitDetuneChange = useCallback(
		(detune: number) => {
			let transpose = state.transpose;
			if (
				(detune > 0 !== transpose > 0 && detune !== 0 && transpose !== 0) ||
				Math.abs(detune) >= 100
			) {
				const computedDetune = effectiveDetune(state.transpose, detune);
				transpose = nodeTranspose(computedDetune);
				detune = nodeDetune(computedDetune);
				node.transpose.linearRampToValueAtTime(
					transpose,
					audioContext.currentTime,
				);
				node.detune.linearRampToValueAtTime(detune, audioContext.currentTime);
			} else {
				node.detune.linearRampToValueAtTime(detune, audioContext.currentTime);
			}

			setState({
				...state,
				transpose,
				detune,
			});
		},
		[state],
	);

	const commitLevelChange = useCallback(
		(level: number) => {
			node.level.linearRampToValueAtTime(level, audioContext.currentTime);
			setState({
				...state,
				level,
			});
		},
		[state],
	);

	const moduleStateRef = useRef(module.state);
	useEffect(() => {
		if (moduleStateRef.current === module.state) {
			return;
		}
		moduleStateRef.current = module.state;
		if (module.state.transpose !== node.transpose.value) {
			commitTransposeChange(module.state.transpose);
		}
		if (module.state.detune !== node.detune.value) {
			commitDetuneChange(module.state.detune);
		}
		if (module.state.frequency !== node.frequency.value) {
			commitFrequencyChange(module.state.frequency);
		}
		if (module.state.waveform !== node.waveform) {
			commitWaveformChange(module.state.waveform);
		}
		if (module.state.level !== node.level.value) {
			commitLevelChange(module.state.level);
		}
	}, [
		module.state,
		commitDetuneChange,
		commitFrequencyChange,
		commitWaveformChange,
	]);

	const enabled = state != undefined;

	const frequencyAccessor = useCallback(() => {
		return node.frequency;
	}, [enabled]);
	const transposeAccessor = useCallback(() => {
		return node.transpose;
	}, [enabled]);
	const detuneAccessor = useCallback(() => {
		return node.detune;
	}, [enabled]);
	const levelAccessor = useCallback(() => {
		return node.level;
	}, [enabled]);

	const output = useCallback(() => node.output(), [enabled]);

	return enabled ? (
		<>
			<IoConnectors
				moduleId={module.id}
				inputAccessors={{}}
				outputAccessors={{ output }}
			/>

			<section>
				<RadioParameter
					moduleId={module.id}
					name="waveform"
					value={state.waveform}
					options={['sine', 'triangle', 'square', 'sawtooth']}
					commitValueCallback={commitWaveformChange}
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={frequencyAccessor}
					name="frequency"
					value={state.frequency}
					commitValueCallback={commitFrequencyChange}
					unit="hz"
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={transposeAccessor}
					name="transpose"
					value={state.transpose}
					commitValueCallback={commitTransposeChange}
					unit="st"
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={detuneAccessor}
					name="detune"
					value={state.detune}
					commitValueCallback={commitDetuneChange}
					unit="ct"
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={levelAccessor}
					name="level"
					value={state.level}
					commitValueCallback={commitLevelChange}
				/>
			</section>
		</>
	) : null;
};

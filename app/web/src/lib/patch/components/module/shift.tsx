import React, { useCallback, useEffect, useRef } from 'react';
import { Module, ModuleType } from 'synth.kitchen-shared';

import { audioContext } from '../../audio';
import { IoConnectors } from '../module-ui/io-connectors';
import { NumberParameter } from '../module-ui/number-parameter';
import { useNode } from './use-node';

export const ShiftModule: React.FC<{ module: Module<ModuleType.SHIFT> }> = ({
	module,
}) => {
	const { node, state, setState } = useNode(module);

	const enabled = state !== undefined;

	const commitInputMinChange = useCallback(
		(inputMin: number) => {
			node.inputMin.linearRampToValueAtTime(inputMin, audioContext.currentTime);
			setState({
				...state,
				inputMin,
			});
		},
		[state],
	);
	const commitInputMaxChange = useCallback(
		(inputMax: number) => {
			node.inputMax.linearRampToValueAtTime(inputMax, audioContext.currentTime);
			setState({
				...state,
				inputMax,
			});
		},
		[state],
	);
	const commitOutputMinChange = useCallback(
		(outputMin: number) => {
			node.outputMin.linearRampToValueAtTime(
				outputMin,
				audioContext.currentTime,
			);
			setState({
				...state,
				outputMin,
			});
		},
		[state],
	);
	const commitOutputMaxChange = useCallback(
		(outputMax: number) => {
			node.outputMax.linearRampToValueAtTime(
				outputMax,
				audioContext.currentTime,
			);
			setState({
				...state,
				outputMax,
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
		if (module.state.inputMin !== node.inputMin.value) {
			commitInputMinChange(module.state.inputMin);
		}
		if (module.state.inputMax !== node.inputMax.value) {
			commitInputMaxChange(module.state.inputMax);
		}
		if (module.state.outputMin !== node.outputMin.value) {
			commitOutputMinChange(module.state.outputMin);
		}
		if (module.state.outputMax !== node.outputMax.value) {
			commitOutputMaxChange(module.state.outputMax);
		}
	}, [
		module.state,
		commitInputMinChange,
		commitInputMaxChange,
		commitOutputMinChange,
		commitOutputMaxChange,
	]);

	const inputMinAccessor = useCallback(() => node.inputMin, [enabled]);
	const inputMaxAccessor = useCallback(() => node.inputMax, [enabled]);
	const outputMinAccessor = useCallback(() => node.outputMin, [enabled]);
	const outputMaxAccessor = useCallback(() => node.outputMax, [enabled]);

	const io = useCallback(() => node.io(), [enabled]);

	return enabled ? (
		<>
			<IoConnectors
				moduleId={module.id}
				inputAccessors={{ input: io }}
				outputAccessors={{ output: io }}
			/>
			<section>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={inputMinAccessor}
					name="input-min"
					value={state.inputMin}
					commitValueCallback={commitInputMinChange}
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={inputMaxAccessor}
					name="input-max"
					value={state.inputMax}
					commitValueCallback={commitInputMaxChange}
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={outputMinAccessor}
					name="output-min"
					value={state.outputMin}
					commitValueCallback={commitOutputMinChange}
				/>
				<NumberParameter
					moduleId={module.id}
					paramAccessor={outputMaxAccessor}
					name="output-max"
					value={state.outputMax}
					commitValueCallback={commitOutputMaxChange}
				/>
			</section>
		</>
	) : (
		<p>loading...</p>
	);
};

import React, { useCallback, useEffect, useRef } from 'react';

import { audioContext } from '../../audio';

import { IoConnectors } from '../module-ui/io-connectors';
import { NumberParameter } from '../module-ui/number-parameter';
import { useNode } from './use-node';
import { Module, ModuleType } from 'synth.kitchen-shared';

export const PanModule: React.FC<{ module: Module<ModuleType.PAN> }> = ({
	module,
}) => {
	const { node, state, setState } = useNode(module);

	const enabled = state != undefined;

	const input = useCallback(() => node, [enabled]);

	const output = useCallback(() => node, [enabled]);

	const commitPanChange = useCallback(
		(pan: number) => {
			node.pan.linearRampToValueAtTime(pan, audioContext.currentTime);
			setState({
				...state,
				pan,
			});
		},
		[audioContext, state],
	);

	const moduleStateRef = useRef(module.state);
	useEffect(() => {
		if (moduleStateRef.current === module.state) {
			return;
		}
		moduleStateRef.current = module.state;
		if (module.state.pan !== node.pan.value) {
			commitPanChange(module.state.pan);
		}
	}, [module.state, commitPanChange]);

	const panAccessor = useCallback(() => node.pan, [enabled]);

	return enabled ? (
		<>
			<IoConnectors
				moduleId={module.id}
				inputAccessors={{ input }}
				outputAccessors={{ output }}
			/>

			<section>
				<NumberParameter
					// todo: add 'transpose'
					moduleId={module.id}
					paramAccessor={panAccessor}
					name="pan"
					value={state.pan}
					commitValueCallback={commitPanChange}
				/>
			</section>
		</>
	) : null;
};

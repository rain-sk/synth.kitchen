import React, { useCallback } from 'react';
import { Module, ModuleType } from 'synth.kitchen-shared';

import { IoConnectors } from '../module-ui/io-connectors';
import { NumberParameter } from '../module-ui/number-parameter';
import { useNode } from './use-node';
import { audioContext } from '../../audio';

export const NoiseModule: React.FC<{ module: Module<ModuleType.NOISE> }> = ({
	module,
}) => {
	const { node, state, setState } = useNode(module);

	const enabled = state != undefined;

	const output = useCallback(() => node.output(), [enabled]);
	const level = useCallback(() => node.level, [enabled]);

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

	return enabled ? (
		<>
			<IoConnectors
				moduleId={module.id}
				inputAccessors={{}}
				outputAccessors={{ output }}
			/>
			<NumberParameter
				moduleId={module.id}
				name="level"
				paramAccessor={level}
				value={state.level}
				commitValueCallback={commitLevelChange}
			/>
		</>
	) : (
		<p>loading...</p>
	);
};

import React, { useCallback } from 'react';
import { Module, ModuleType } from 'synth.kitchen-shared';

import { IoConnectors } from '../module-ui/io-connectors';
import { useNode } from './use-node';

export const LimiterModule: React.FC<{
	module: Module<ModuleType.LIMITER>;
}> = ({ module }) => {
	const { node, state } = useNode(module);

	const enabled = state != undefined;

	const input = useCallback(() => node.input(), [enabled]);

	const output = useCallback(() => node.output(), [enabled]);

	return enabled ? (
		<IoConnectors
			moduleId={module.id}
			inputAccessors={{ input }}
			outputAccessors={{ output }}
		/>
	) : (
		<p>loading...</p>
	);
};

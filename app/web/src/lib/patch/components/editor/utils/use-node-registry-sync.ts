import { useEffect } from 'react';

import { nodeRegistry } from '../../../audio/node-registry';
import { IPatchState } from '../../../state/types/patch';

export const useNodeRegistrySync = (state: IPatchState): void => {
	const { loadEpoch, modules } = state;

	useEffect(() => {
		nodeRegistry.sweep(
			(entry) => entry.epoch !== loadEpoch || !(entry.moduleId in modules),
		);
	}, [loadEpoch, modules]);

	useEffect(
		() => () => {
			nodeRegistry.sweepAll();
		},
		[],
	);
};
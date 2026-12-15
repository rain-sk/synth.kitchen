import isCallable from 'is-callable';
import { useContext, useEffect, useMemo, useRef } from 'react';
import { Module, ModuleState, ModuleType as Type } from 'synth.kitchen-shared';

import { nodeRegistry } from '../../audio/node-registry';
import { PatchContext } from '../../contexts/patch';
import { patchActions } from '../../state/actions';
import { useRefBackedState } from '../../../shared/utils';
import { useEffectOnce } from './use-effect-once';

export const useNode = <NodeType extends Object, ModuleType extends Type>(
	module: Module,
	moduleInit: (
		node: NodeType,
		state?: ModuleState[ModuleType],
	) => ModuleState[ModuleType],
	nodeFactory: () => NodeType,
) => {
	const { current: id } = useRef(module.id);
	const { loadEpoch } = useContext(PatchContext);
	const cacheKey = `${loadEpoch}:${id}`;
	const node = useMemo(
		() => nodeRegistry.getOrBuild(cacheKey, nodeFactory),
		[],
	);

	// React runs all effects twice on mount because of a "dummy cycle"
	// in dev mode, so use some special tricks to prevent actually
	// disconnecting the audio node during the dummy cycle.
	useEffectOnce(() => () => {
		if (node && 'disconnect' in node && isCallable(node.disconnect)) {
			try {
				nodeRegistry.destroy(cacheKey);
				node.disconnect();
			} catch (e) {
				console.warn(e);
			}
		}
	});

	const [_, state, setState] = useRefBackedState(() =>
		moduleInit(node as NodeType, module.state as ModuleState[ModuleType]),
	);

	const { dispatch } = useContext(PatchContext);

	useEffect(() => {
		if (state) {
			dispatch(patchActions.updateModuleStateAction(id, state));
		}
	}, [dispatch, module.id, state]);

	return {
		node,
		state,
		setState,
	};
};

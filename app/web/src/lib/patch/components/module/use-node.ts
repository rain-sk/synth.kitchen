import { useContext, useEffect, useMemo, useRef } from 'react';
import { Module, ModuleState, ModuleType as Type } from 'synth.kitchen-shared';

import { nodeRegistry } from '../../audio/node-registry';
import { PatchContext } from '../../contexts/patch';
import { patchActions } from '../../state/actions';
import { useRefBackedState } from '../../../shared/utils';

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
		() => nodeRegistry.getOrBuild(cacheKey, loadEpoch, id, nodeFactory),
		[],
	);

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

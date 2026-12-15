import { useContext, useEffect, useMemo, useRef } from 'react';
import { Module, ModuleState, ModuleType as Type } from 'synth.kitchen-shared';

import {
	getModuleGraphBuilder,
	ModuleGraphBuilders,
} from './module-graph-builders';
import { nodeRegistry } from '../../audio/node-registry';
import { PatchContext } from '../../contexts/patch';
import { patchActions } from '../../state/actions';
import { useRefBackedState } from '../../../shared/utils';

export const useNode = <K extends Type>(module: Module<K>) => {
	const { current: id } = useRef(module.id);
	const { loadEpoch } = useContext(PatchContext);
	const builder = getModuleGraphBuilder(module.type);
	const node = useMemo(
		() => nodeRegistry.getOrBuild(id, loadEpoch, builder.build),
		[],
	);

	const [_, state, setState] = useRefBackedState(() =>
		builder.init(node, module.state as ModuleState[K]),
	);

	const { dispatch } = useContext(PatchContext);

	useEffect(() => {
		if (state) {
			dispatch(patchActions.updateModuleStateAction(id, state));
		}
	}, [dispatch, module.id, state]);

	return {
		node: node as ReturnType<ModuleGraphBuilders[K]['build']>,
		state: state as ModuleState[K],
		setState: setState as (state: ModuleState[K]) => void,
	};
};
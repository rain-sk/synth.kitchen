import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Module, ModuleState, ModuleType as Type } from 'synth.kitchen-shared';

import {
	getModuleGraphBuilder,
	ModuleGraphBuilders,
} from './module-graph-builders';
import { nodeRegistry } from '../../audio/node-registry';
import { PatchContext } from '../../contexts/patch';
import { patchActions } from '../../state/actions';

export const useNode = <K extends Type>(module: Module<K>) => {
	const { current: id } = useRef(module.id);
	const { loadEpoch, dispatch } = useContext(PatchContext);
	const builder = getModuleGraphBuilder(module.type);
	const moduleStateRef = useRef(module.state);
	moduleStateRef.current = module.state;

	const generation = useMemo(() => {
		const node = nodeRegistry.getOrBuild(id, loadEpoch, builder.build);
		const state = builder.init(
			node,
			moduleStateRef.current as ModuleState[K],
		);
		return { epoch: loadEpoch, node, state };
	}, [id, loadEpoch]);

	const generationRef = useRef(generation);
	generationRef.current = generation;

	const [state, setState] = useState(generation.state);
	const [seededEpoch, setSeededEpoch] = useState(loadEpoch);
	if (seededEpoch !== loadEpoch) {
		setSeededEpoch(loadEpoch);
		setState(generation.state);
	}

	useEffect(() => {
		if (state && generationRef.current.epoch === loadEpoch) {
			dispatch(patchActions.updateModuleStateAction(id, state));
		}
	}, [dispatch, id, loadEpoch, state]);

	return {
		node: generation.node as ReturnType<ModuleGraphBuilders[K]['build']>,
		state: state as ModuleState[K],
		setState: setState as (state: ModuleState[K]) => void,
	};
};

import React, { useMemo } from 'react';
import { Module, ModulePosition } from 'synth.kitchen-shared';

import { ModuleWrapper } from '../module';
import { IPatchState } from '../../state/types/patch';
import { IPatchAction } from '../../state/actions';
import { ModuleCanvasBackdrop } from './module-canvas-backdrop';
import { KeyHandler } from './key-handler';
import { ConnectionsWrapper } from './connections';
import { useNodeRegistrySync } from './utils/use-node-registry-sync';
import { Toolbar } from '../toolbar';

export const ModuleCanvas: React.FC<{
	state: IPatchState;
	dispatch: React.Dispatch<IPatchAction>;
	minimal: boolean;
}> = ({ state, dispatch, minimal }) => {
	useNodeRegistrySync(state);
	const connectionsCount = Object.keys(state.connections.state).length;
	const modulesCount = Object.keys(state.modules).length;

	const sortedModules = useMemo(
		() =>
			Object.entries(state.modulePositions)
				.sort(
					([, [ax, ay]], [, [bx, by]]) =>
						Math.sqrt(Math.pow(ax, 2) + Math.pow(ay, 2)) -
						Math.sqrt(Math.pow(bx, 2) + Math.pow(by, 2)),
				)
				.map(([id, position]): [Module, ModulePosition] => [
					state.modules[id],
					position,
				]),
		[state, state.modulePositions, modulesCount],
	);

	return (
		<>
			<ModuleCanvasBackdrop state={state} dispatch={dispatch}>
				<KeyHandler />
				<section
					id="module-canvas"
					role="tree"
					aria-multiselectable
					tabIndex={-1}
				>
					{sortedModules.map(([module, position]) => (
						<ModuleWrapper
							key={`${state.loadEpoch}:${module.id}`}
							module={module}
							position={position}
							state={state}
							dispatch={dispatch}
						/>
					))}
				</section>
				<ConnectionsWrapper state={state} dispatch={dispatch} />
			</ModuleCanvasBackdrop>
			<Toolbar
				sortedModules={sortedModules}
				modulesCount={modulesCount}
				connectionsCount={connectionsCount}
				minimal={minimal}
			/>
		</>
	);
};

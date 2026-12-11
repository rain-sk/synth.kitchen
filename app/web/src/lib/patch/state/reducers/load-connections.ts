import {
	CONNECTIONS_STATE_VERSIONS,
	Input,
	Output,
} from 'synth.kitchen-shared';

import { ILoadConnections } from '../actions/load-connections';
import { connect, connectorInfo, connectorKey } from '../connection';
import {
	cloneAndApply,
	cloneAndApplyWithHistory,
	IPatchState,
} from '../types/patch';
import { unblockHistory } from './history';

export const loadConnections: React.Reducer<IPatchState, ILoadConnections> = (
	state,
) => {
	const connectionsToLoad = Object.entries(
		state.connectionsToLoad?.state ?? {},
	);

	const newState = {
		connections: state.connections,
		connectors: state.connectors,
	} as Pick<IPatchState, 'connectors'> &
		Pick<IPatchState, 'connections'> &
		Partial<IPatchState>;

	for (let [key, [output, input]] of connectionsToLoad) {
		const outputKey = connectorKey(output);
		const inputKey = connectorKey(input);

		const connectorsRegistered =
			outputKey in newState.connectors && inputKey in newState.connectors;

		if (connectorsRegistered) {
			output = connectorInfo(
				newState.connectors,
				connectorKey(output),
			)[0] as Output;
			input = connectorInfo(
				newState.connectors,
				connectorKey(input),
			)[0] as Input;

			try {
				const { connections, connectors } = connect(
					newState.connections,
					newState.connectors,
					output,
					input,
				);
				newState.connections = connections;
				newState.connectors = connectors;
			} catch (e) {
				console.warn(e);
			}
		} else if (
			!(output.moduleId in state.modules) ||
			!(input.moduleId in state.modules)
		) {
			console.warn(
				'loadConnections: dropping connection to unknown module',
				key,
			);
		} else if (!newState.connectionsToLoad) {
			newState.connectionsToLoad = {
				version: CONNECTIONS_STATE_VERSIONS[0],
				state: {
					[key]: [output, input],
				},
			};
		} else {
			newState.connectionsToLoad.state[key] = [output, input];
		}
	}

	const finishedLoadingConnections =
		state.connectionsToLoad && !newState.connectionsToLoad;

	if (finishedLoadingConnections) {
		return cloneAndApplyWithHistory(unblockHistory(state), {
			...newState,
			connectionsToLoad: undefined,
		});
	} else {
		return cloneAndApply(state, newState);
	}
};

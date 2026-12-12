import React from 'react';
import { cloneAndApplyWithHistory, IPatchState } from '../types/patch';
import { IConnect, IDisconnect } from '../actions/connection';
import {
	connect as connectConnection,
	connectionKey,
	disconnect as disconnectConnection,
	connectorKey,
} from '../connection';
import {
	CONNECTIONS_STATE_VERSIONS,
	ConnectionsState,
	Input,
	Output,
} from 'synth.kitchen-shared';

export const connect: React.Reducer<IPatchState, IConnect> = (
	state,
	action,
) => {
	const [payloadOutput, payloadInput] = action.payload;
	const key = connectionKey(payloadOutput, payloadInput);
	if (key in state.connections.state) {
		return state;
	}

	const outputKey = connectorKey(payloadOutput);
	const inputKey = connectorKey(payloadInput);
	const outputRegistered = outputKey in state.connectors;
	const inputRegistered = inputKey in state.connectors;

	if (
		outputRegistered &&
		inputRegistered &&
		payloadOutput.moduleId in state.modules &&
		payloadInput.moduleId in state.modules
	) {
		const output = state.connectors[outputKey][0] as Output;
		const input = state.connectors[inputKey][0] as Input;

		return cloneAndApplyWithHistory(
			state,
			connectConnection(state.connections, state.connectors, output, input),
		);
	}

	const connections: ConnectionsState = {
		version: CONNECTIONS_STATE_VERSIONS[0],
		state: {
			...state.connections.state,
			[key]: [
				outputRegistered
					? (state.connectors[outputKey][0] as Output)
					: payloadOutput,
				inputRegistered
					? (state.connectors[inputKey][0] as Input)
					: payloadInput,
			],
		},
	};

	let connectors = state.connectors;
	if (outputRegistered) {
		connectors = {
			...connectors,
			[outputKey]: [
				connectors[outputKey][0],
				[...connectors[outputKey][1], key],
			],
		};
	}
	if (inputRegistered) {
		connectors = {
			...connectors,
			[inputKey]: [connectors[inputKey][0], [...connectors[inputKey][1], key]],
		};
	}

	return cloneAndApplyWithHistory(state, { connections, connectors });
};

export const disconnect: React.Reducer<IPatchState, IDisconnect> = (
	state,
	action,
) => {
	if (!(action.payload.connectionKey in state.connections.state)) {
		return state;
	}
	const [output, input] = state.connections.state[action.payload.connectionKey];

	return cloneAndApplyWithHistory(
		state,
		disconnectConnection(state.connections, state.connectors, output, input),
	);
};

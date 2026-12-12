import isCallable from 'is-callable';
import { Input, Output } from 'synth.kitchen-shared';
import { IRegisterConnector } from '../actions/connector-registration';
import { connectorKey } from '../connection';
import { cloneAndApply, ConnectorInfo, IPatchState } from '../types/patch';
import { audioContext } from '../../audio';

export const registerConnector: React.Reducer<
	IPatchState,
	IRegisterConnector
> = (state, action) => {
	const accessorValue = isCallable(action.payload.accessor)
		? action.payload.accessor()
		: undefined;

	const accessorValueIsParam =
		accessorValue &&
		'value' in accessorValue &&
		typeof accessorValue.value === 'number' &&
		'setValueAtTime' in accessorValue &&
		typeof accessorValue.setValueAtTime === 'function';

	const accessorValueIsNode =
		accessorValue &&
		'context' in accessorValue &&
		accessorValue.context === audioContext.current;

	if (!accessorValueIsParam && !accessorValueIsNode) {
		throw Error('registering a connector without a valid accessor');
	}

	const key = connectorKey(action.payload);
	const connections = Object.keys(state.connections.state).filter((connKey) => {
		const [output, input] = state.connections.state[connKey];
		return connectorKey(output) === key || connectorKey(input) === key;
	});

	const connectors: Record<string, ConnectorInfo> = {
		...state.connectors,
		[key]: [action.payload, connections],
	};

	for (const [output, input] of Object.values(state.connections.state)) {
		const outputKey = connectorKey(output);
		const inputKey = connectorKey(input);
		if (outputKey !== key && inputKey !== key) {
			continue;
		}
		if (!(outputKey in connectors) || !(inputKey in connectors)) {
			continue;
		}

		const wiredOutput = connectors[outputKey][0] as Output;
		const wiredInput = connectors[inputKey][0] as Input;

		try {
			wiredOutput.accessor().connect(wiredInput.accessor() as any);
		} catch (e) {
			if (
				import.meta.env.DEV &&
				e &&
				typeof e === 'object' &&
				'name' in e &&
				e.name === 'InvalidAccessError'
			) {
				console.info('Suppressed expected InvalidAccessError');
			} else {
				console.error(e);
			}
		}
	}

	return cloneAndApply(state, { connectors });
};

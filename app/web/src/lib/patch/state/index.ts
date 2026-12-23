import {
	CONNECTIONS_STATE_VERSIONS,
	Module,
	ModulePosition,
	ModuleType,
	OUTPUT_STATE_VERSIONS,
	PATCH_STATE_VERSIONS,
} from 'synth.kitchen-shared';

import { IPatchState } from './types/patch';
import { Modifier } from '../constants/key';
import { ISerializedPatch } from './types/serialized-patch';
import { INVALID_POSITION } from './constants/positions';
import { convertRemToPixels } from '../../shared/utils';
import { History } from './types/history';

export const blankPatchToClearCanvas = (): ISerializedPatch => ({
	id: '',
	name: '',
	slug: '',
	state: {
		version: PATCH_STATE_VERSIONS[0],
		name: '',
		modules: {},
		modulePositions: {},
		connections: { version: CONNECTIONS_STATE_VERSIONS[0], state: {} },
	},
});

export const outputModule: () => Module = () => ({
	name: 'output',
	id: '0',
	type: ModuleType.OUTPUT,
	state: { version: OUTPUT_STATE_VERSIONS[0], gain: 0.45 },
});

const outputModulePosition = (): ModulePosition => {
	const main = document.getElementById('patch');
	if (!main) {
		return [400, 200];
	}

	const { width, height } = main.getBoundingClientRect();
	const rightOffset = convertRemToPixels(15);
	const bottomOffset = convertRemToPixels(23);

	return [
		main.scrollLeft + width - rightOffset,
		main.scrollTop + height - bottomOffset,
	];
};

export const blankPatchToLoad = (): ISerializedPatch => ({
	id: '', // no id
	name: '', // 'Untitled'
	slug: '', // no slug
	state: {
		version: PATCH_STATE_VERSIONS[0],
		name: '',
		modules: {
			['0']: outputModule(),
		},
		modulePositions: {
			['0']: outputModulePosition(),
		},
		connections: { version: CONNECTIONS_STATE_VERSIONS[0], state: {} },
	},
});

export const blankPatch = (): IPatchState => ({
	// patch info
	id: '', // no id
	name: '', // 'Untitled'
	slug: '', // no slug
	creator: { id: '' },

	loadEpoch: 0,
	viewEpoch: 0,

	// modules and parameters
	modules: {},
	modulePositions: {},
	selectedConnections: new Set(),
	selectedModules: new Set(),

	// i/o
	activeConnectorKey: undefined,
	connectors: {},
	connections: { version: CONNECTIONS_STATE_VERSIONS[0], state: {} },
	io: {},
	parameters: {},

	// mouse info
	mouseDragStartPosition: INVALID_POSITION,
	mouseDragPosition: INVALID_POSITION,
	pendingConnectionSelection: undefined,
	pendingModuleSelection: undefined,

	// keyboard info
	heldModifiers: Modifier.NONE,
	focusedInput: undefined,

	history: new History(),
	historyPointer: -1,
	blockHistory: true,
	asyncActionQueue: [],

	version: PATCH_STATE_VERSIONS[0],
});

export { patchReducer } from './reducers';

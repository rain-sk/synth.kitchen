import { IRestartPatch } from '../actions/restart-patch';
import { cloneAndApply, IPatchState } from '../types/patch';

export const restartPatch: React.Reducer<IPatchState, IRestartPatch> = (
	state,
) => cloneAndApply(state, { loadEpoch: state.loadEpoch + 1 });

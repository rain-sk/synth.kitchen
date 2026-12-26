import React, { useCallback, useEffect, useReducer } from 'react';
import { useTitle } from 'react-use';
import { useRoute } from 'wouter';

import { blankPatch } from '../../state';
import { patchReducer } from '../../state/reducers';
import { DerivedConnectionStateContextProvider } from '../../contexts/derived-connection-state';
import { MidiContextProvider } from '../../contexts/midi';
import { PausedContextProvider } from '../../contexts/paused';
import { ModuleCanvas } from './module-canvas';
import { PatchContextProvider } from '../../contexts/patch';
import { crashHooksEnabled, crashKind } from '../../../../crash-hooks';
import { Init } from './init';
import { AsyncQueueDispatcher } from './async-queue-dispatcher';
import {
	ErrorBoundary,
	ThrowOnPurpose,
} from '../../../shared/components/error-boundary';
import { useAudioMidiInit } from './utils/use-audio-midi-init';
import { usePatchPause } from './utils/use-patch-pause';
import { PausedOverlay } from './paused-overlay';
import { Key } from '../../constants/key';
import { useLoadPatch } from './utils/use-load-patch';
import { useDraft } from './utils/use-draft';
import { DraftContextProvider } from '../../contexts/draft';
import { Preset } from '../../../learn';
import { IPatchState } from '../../state/types/patch';

const initialState = { ...blankPatch() };

export const PatchEditor: React.FC<{
	slug?: string;
	preset?: Preset;
	stateCallback?: (state: IPatchState) => void;
}> = ({ slug, preset, stateCallback }) => {
	const [randomPatch] = useRoute('/patch/random');
	const {
		initialized,
		status,
		askWithoutMidi,
		initAudioMidi,
		startWithoutMidi,
	} = useAudioMidiInit();
	const [state, dispatch] = useReducer(patchReducer, initialState);
	const { paused, pause, resume } = usePatchPause(dispatch);

	const { loading, patchInfo } = useLoadPatch(
		state,
		dispatch,
		initialized,
		slug,
		preset,
	);

	const draftValue = useDraft({
		state,
		dispatch,
		initialized,
		loading,
		preset,
		slug,
	});

	const init = useCallback(async () => {
		await initAudioMidi();
	}, []);

	useEffect(() => {
		if (stateCallback) {
			stateCallback(state);
		}
	}, [stateCallback, state]);

	const name = loading
		? '...'
		: state.name
			? state.name
			: randomPatch
				? 'random'
				: patchInfo && patchInfo.name
					? patchInfo.name
					: 'untitled';

	useTitle(`patch/${name}`);

	useEffect(() => {
		if (!initialized) {
			return;
		}
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key !== Key.SPACE) {
				return;
			}
			e.preventDefault();
			if (e.repeat) {
				return;
			}
			if (paused) {
				resume();
			} else {
				pause();
			}
		};
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [initialized, paused, pause, resume]);

	useEffect(() => {
		if (!initialized) {
			return;
		}
		const onHidden = () => {
			pause();
		};
		const onVisibility = () => {
			if (document.visibilityState === 'hidden') {
				pause();
			}
		};
		document.addEventListener('visibilitychange', onVisibility);
		document.addEventListener('pagehide', onHidden);
		document.addEventListener('freeze', onHidden);
		return () => {
			document.removeEventListener('visibilitychange', onVisibility);
			document.removeEventListener('pagehide', onHidden);
			document.removeEventListener('freeze', onHidden);
		};
	}, [initialized, pause]);

	const minimal = !!preset;

	return (
		<PausedContextProvider paused={paused}>
			<PatchContextProvider {...state} dispatch={dispatch}>
				<DraftContextProvider value={draftValue}>
					<AsyncQueueDispatcher
						asyncActionQueue={state.asyncActionQueue}
						dispatch={dispatch}
					/>
					<DerivedConnectionStateContextProvider {...state}>
						<MidiContextProvider>
							{!initialized ? (
								<Init
									loading={loading}
									name={name}
									status={status}
									init={init}
									askWithoutMidi={askWithoutMidi}
									startWithoutMidi={startWithoutMidi}
								/>
							) : (
								<ErrorBoundary region="canvas" getState={() => state}>
									{crashHooksEnabled && crashKind() === 'canvas' ? (
										<ThrowOnPurpose />
									) : (
										<ModuleCanvas
											state={state}
											dispatch={dispatch}
											minimal={minimal}
										/>
									)}
								</ErrorBoundary>
							)}
							{initialized && paused && <PausedOverlay onPlay={resume} />}
						</MidiContextProvider>
					</DerivedConnectionStateContextProvider>
				</DraftContextProvider>
			</PatchContextProvider>
		</PausedContextProvider>
	);
};

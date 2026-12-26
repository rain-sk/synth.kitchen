import { useCallback, useEffect, useRef, useState } from 'react';

import { audioContext } from '../../../audio';
import { nodeRegistry } from '../../../audio/node-registry';
import { IPatchAction, patchActions } from '../../../state/actions';

const FADE_SECONDS = 0.08;

type Rampable = {
	gain: {
		value: number;
		cancelScheduledValues(t: number): void;
		setValueAtTime(v: number, t: number): void;
		linearRampToValueAtTime(v: number, t: number): void;
	};
};

export const usePatchPause = (dispatch: React.Dispatch<IPatchAction>) => {
	const [paused, setPaused] = useState(false);
	const pausedRef = useRef(false);
	const fadeTimer = useRef<number>(undefined);

	useEffect(() => () => window.clearTimeout(fadeTimer.current), []);

	const pause = useCallback(() => {
		if (pausedRef.current) {
			return;
		}
		pausedRef.current = true;
		const now = audioContext.currentTime;
		nodeRegistry.sweep((entry) => {
			const gain = (entry.node as Partial<Rampable>).gain;
			if (gain) {
				try {
					gain.cancelScheduledValues(now);
					gain.setValueAtTime(gain.value, now);
					gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
				} catch (e) {
					console.warn(e);
				}
			}
			return false;
		});
		fadeTimer.current = window.setTimeout(() => {
			nodeRegistry.sweepAll();
		}, FADE_SECONDS * 1000 + 20);
		setPaused(true);
	}, []);

	const resume = useCallback(() => {
		if (!pausedRef.current) {
			return;
		}
		window.clearTimeout(fadeTimer.current);
		pausedRef.current = false;
		setPaused(false);
		audioContext.current.resume().catch(() => {});
		dispatch(patchActions.restartPatchAction());
	}, [dispatch]);

	return { paused, pause, resume };
};

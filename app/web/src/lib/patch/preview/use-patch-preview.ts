import { useCallback, useEffect, useRef, useState } from 'react';
import { PatchState } from 'synth.kitchen-shared';

import { patchPreview } from './engine';

export const usePatchPreview = (
	patchId: string,
	loadState: () => Promise<PatchState | undefined>,
) => {
	const [playing, setPlaying] = useState(
		() => patchPreview.activePatchId === patchId,
	);

	useEffect(
		() =>
			patchPreview.subscribe((activePatchId) =>
				setPlaying(activePatchId === patchId),
			),
		[patchId],
	);

	const loadRef = useRef(loadState);
	loadRef.current = loadState;

	const toggle = useCallback(() => {
		return patchPreview.toggle(patchId, () => loadRef.current());
	}, [patchId]);

	return { playing, toggle };
};
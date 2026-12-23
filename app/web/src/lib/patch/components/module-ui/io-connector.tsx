import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { IAudioContext, IAudioNode } from 'standardized-audio-context';
import { ioKey, IoType } from 'synth.kitchen-shared';

import { PatchContext } from '../../contexts/patch';
import { patchActions } from '../../state/actions';
import { DerivedConnectionStateContext } from '../../contexts/derived-connection-state';

export const IoConnector = <Type extends IoType>({
	name,
	moduleId,
	type,
	channel,
	accessor,
}: {
	name: string;
	moduleId: string;
	channel: number;
	type: Type;
	accessor: () => IAudioNode<IAudioContext>;
}) => {
	const [connectorKey] = useState(() => ioKey({ moduleId, channel, type }));

	const { activeConnectorKey, dispatch, loadEpoch } = useContext(PatchContext);
	const {
		activeConnectorIsInput,
		activeConnectorIsOutput,
		connectedToActiveConnector,
		pluggedConnectorKeys,
	} = useContext(DerivedConnectionStateContext);
	const highlightOutputs = activeConnectorIsInput;
	const highlightInputs = activeConnectorIsOutput;
	const isConnectedToActiveConnector = useMemo(
		() => connectedToActiveConnector.has(connectorKey),
		[connectedToActiveConnector],
	);

	const accessorRef = useRef(accessor);
	accessorRef.current = accessor;

	useEffect(() => {
		dispatch(
			patchActions.registerConnectorAction({
				moduleId,
				channel,
				type,
				accessor: () => accessorRef.current(),
			}),
		);
	}, [dispatch, moduleId, channel, type, loadEpoch]);

	const onClick = () => {
		dispatch(
			patchActions.clickConnectorAction({
				moduleId,
				type,
				channel,
				accessor: () => accessorRef.current(),
			}),
		);
	};

	const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
		if (e.button !== 0) return;
		const source = e.currentTarget;
		const startX = e.clientX;
		const startY = e.clientY;
		let dragged = false;
		const onMove = (ev: PointerEvent) => {
			if (!dragged && Math.hypot(ev.clientX - startX, ev.clientY - startY) > 4) {
				dragged = true;
				dispatch(patchActions.setActiveConnectorKeyAction(connectorKey));
			}
		};
		const finish = (ev: PointerEvent | null) => {
			window.removeEventListener("pointermove", onMove);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("pointercancel", onCancel);
			if (!dragged) return;
			const el =
				ev && document.elementFromPoint(ev.clientX, ev.clientY);
			const target = el?.closest("button.connector") as
				| HTMLButtonElement
				| null;
			if (target && target !== source) {
				target.click();
			} else {
				dispatch(patchActions.clearActiveConnectorAction());
			}
		};
		const onUp = (ev: PointerEvent) => finish(ev);
		const onCancel = () => finish(null);
		window.addEventListener("pointermove", onMove);
		window.addEventListener("pointerup", onUp);
		window.addEventListener("pointercancel", onCancel);
	};

	const isInput = type === IoType.input;
	const isActive = activeConnectorKey === connectorKey;

	const highlight = !isActive && (isInput ? highlightInputs : highlightOutputs);

	const roleDescription = useMemo(
		() => `${isInput ? 'input' : 'output'} connector`,
		[isInput],
	);

	const isOutput = !isInput;
	const isPlugged = pluggedConnectorKeys.has(connectorKey);
	const quiet = isInput && !isPlugged;
	const live = isInput && activeConnectorIsOutput && isConnectedToActiveConnector;

	return (
		<span className="io" data-omit>
			{isOutput && <p>{name}</p>}
			<button
				aria-label={name}
				aria-roledescription={roleDescription}
				id={connectorKey}
				type="button"
				onClick={onClick}
				onPointerDown={onPointerDown}
				data-direction={isInput ? 'input' : 'output'}
				data-quiet={String(quiet)}
				data-live={String(live)}
				data-plugged={isPlugged ? 'true' : 'false'}
				className={`connector ${
					isActive
						? 'active'
						: isConnectedToActiveConnector
						? 'connected'
						: highlight
						? 'highlight'
						: ''
				}`}
			/>
			{isInput && <p>{name}</p>}
		</span>
	);
};

import React, {
	MouseEvent as ReactMouseEvent,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';

import { AddModule } from './add-module';
import { IPatchState } from '../../state/types/patch';
import { IPatchAction, patchActions } from '../../state/actions';
import { queueAnimation, useRefBackedState } from '../../../shared/utils';
import { UseScrollContext } from '../../contexts/use-scroll';
import { INVALID_POSITION } from '../../state/constants/positions';
import { clearActiveConnectorAction } from '../../state/actions/clear-active-connector';
import { worldOffset } from '../../state/constants/world';
import { createEdgeAutoScroll } from './utils/edge-autoscroll';

export type ModuleCanvasBackdropProps = {
	state: IPatchState;
	dispatch: React.Dispatch<IPatchAction>;
};

export const ModuleCanvasBackdrop: React.FC<
	React.PropsWithChildren<ModuleCanvasBackdropProps>
> = ({
	state: { blockHistory, modules, modulePositions, selectedModules, loadEpoch },
	dispatch,
	children,
}) => {
	const [containerRef, _, setContainer] = useRefBackedState<HTMLElement | null>(
		null,
	);
	const spacer = useRef<HTMLDivElement | undefined>(undefined);
	const world = useRef<HTMLDivElement | undefined>(undefined);
	const wasNear = useRef({ top: true, left: true });
	const centeredEpoch = useRef(-1);
	const selection = useRef({
		element: undefined as HTMLDivElement | undefined,
		start: INVALID_POSITION,
		end: INVALID_POSITION,
	});
	const isInitialized = () =>
		!!containerRef.current && !!spacer.current && !!selection.current.element;

	const [initialized, setInitialized] = useState(false);

	const [deviceButtonPosition, setDeviceButtonPosition] =
		useState(INVALID_POSITION);

	useEffect(() => {
		setDeviceButtonPosition(INVALID_POSITION);
	}, [modules, modulePositions]);

	useEffect(() => {
		if (selectedModules.size !== 0) {
			setDeviceButtonPosition(INVALID_POSITION);
		}
	}, [selectedModules.size]);

	const [draggingSelection, setDraggingSelection] = useState(false);

	const drawSelection = useCallback(() => {
		if (selection.current.element) {
			if (selection.current.start === INVALID_POSITION) {
				setDraggingSelection(false);
				selection.current.element.style.display = 'none';
			} else {
				setDraggingSelection(true);
				const xStart = selection.current.start[0];
				const xEnd = selection.current.end[0];
				const yStart = selection.current.start[1];
				const yEnd = selection.current.end[1];

				selection.current.element.style.display = 'block';
				selection.current.element.style.left = `${Math.min(xStart, xEnd)}px`;
				selection.current.element.style.top = `calc(${Math.min(
					yStart,
					yEnd,
				)}px - 2.5rem)`;
				selection.current.element.style.width = `${Math.abs(xEnd - xStart)}px`;
				selection.current.element.style.height = `${Math.abs(yEnd - yStart)}px`;
			}
		}
	}, [setDraggingSelection]);

	const clearSelection = useCallback(() => {
		selection.current.start = INVALID_POSITION;
		selection.current.end = INVALID_POSITION;

		drawSelection();
	}, []);

	const onResize = useCallback(() => {
		queueAnimation(() => {
			if (containerRef.current) {
				drawSelection();
			}
		});
	}, [queueAnimation, drawSelection]);

	const onScroll = useCallback(() => {
		queueAnimation(() => {
			if (containerRef.current && spacer.current) {
				const mainRect = containerRef.current.getBoundingClientRect();
				const spacerRect = spacer.current.getBoundingClientRect();

				const nearTop = spacerRect.top - mainRect.top < 300;
				const nearBottom = spacerRect.bottom - mainRect.bottom < 300;
				const nearLeft = spacerRect.left - mainRect.left < 300;
				const nearRight = spacerRect.right - mainRect.right < 300;

				const worldEl = world.current;
				if (worldEl) {
					// Top/left edges: scroll space cannot extend past the scroll
					// origin, so growth = widen #world's margin and compensate the
					// scroll in the same frame (content stays put). Rising-edge only:
					// compensation keeps the near-distance unchanged, so firing while
					// still near would re-fire on every compensation event.
					if (nearTop && !wasNear.current.top) {
						const step = window.innerHeight;
						const next = (parseFloat(worldEl.style.marginTop) || 0) + step;
						worldEl.style.marginTop = `${next}px`;
						worldOffset.y = next;
						containerRef.current.scrollTop += step;
					}
					if (nearLeft && !wasNear.current.left) {
						const step = window.innerWidth;
						const next = (parseFloat(worldEl.style.marginLeft) || 0) + step;
						worldEl.style.marginLeft = `${next}px`;
						worldOffset.x = next;
						containerRef.current.scrollLeft += step;
					}
					wasNear.current.top = nearTop;
					wasNear.current.left = nearLeft;
				}

				if (nearRight) {
					spacer.current.style.width = `calc(${spacerRect.width}px + 100vw)`;
				}
				if (nearBottom) {
					spacer.current.style.height = `calc(${spacerRect.height}px + 100vh)`;
				}
			}
		}, 'scroll');
	}, []);

	const { current: onMouseout } = useRef((/*e: MouseEvent*/) => {});

	useEffect(() => {
		if (containerRef.current) {
			onResize();

			window.addEventListener('resize', onResize, false);
			document.addEventListener('resize', onResize, false);
			window.addEventListener('mouseout', onMouseout, false);
			containerRef.current.addEventListener('scroll', onScroll, false);

			return () => {
				window.removeEventListener('resize', onResize, false);
				document.removeEventListener('resize', onResize, false);
				window.removeEventListener('mouseout', onMouseout, false);
				containerRef.current?.removeEventListener('scroll', onScroll, false);
			};
		}
	}, [initialized, onResize]);

	// World margin init: only on (re)initialization — growth mutates the
	// margin afterwards, so a position-driven re-run must NOT reset it.
	useEffect(() => {
		const worldEl = world.current;
		const container = containerRef.current;
		if (!initialized || !worldEl || !container) {
			return;
		}
		worldOffset.x = window.innerWidth;
		worldOffset.y = window.innerHeight;
		worldEl.style.marginTop = `${worldOffset.y}px`;
		worldEl.style.marginLeft = `${worldOffset.x}px`;
	}, [initialized, loadEpoch]);

	useEffect(() => {
		const container = containerRef.current;
		if (!initialized || !container) {
			return;
		}

		// Open centered on the patch's modules (Rain): a patch should greet you
		// looking at its content, not at the world origin. The initial load
		// does NOT bump loadEpoch, so positions arriving async must be able to
		// trigger this again; drags change positions, never the epoch, and the
		// guard makes each epoch center exactly once.
		const positions = Object.values(modulePositions);
		if (positions.length === 0) {
			container.scrollTo(worldOffset.x, worldOffset.y);
			return;
		}
		if (centeredEpoch.current === loadEpoch) {
			return;
		}
		let minX = Infinity;
		let minY = Infinity;
		let maxX = -Infinity;
		let maxY = -Infinity;
		for (const [x, y] of positions) {
			minX = Math.min(minX, x);
			minY = Math.min(minY, y);
			maxX = Math.max(maxX, x);
			maxY = Math.max(maxY, y);
		}
		const targetLeft =
			worldOffset.x + (minX + maxX) / 2 - container.clientWidth / 2;
		const targetTop =
			worldOffset.y + (minY + maxY) / 2 - container.clientHeight / 2;
		container.scrollTo(Math.max(0, targetLeft), Math.max(0, targetTop));
		centeredEpoch.current = loadEpoch;
	}, [initialized, loadEpoch, modulePositions]);

	const worldPositionFrom = (
		clientX: number,
		clientY: number,
	): [number, number] => {
		const container = containerRef.current as HTMLElement;
		return [
			clientX +
				container.scrollLeft -
				container.getBoundingClientRect().x -
				worldOffset.x,
			clientY + container.scrollTop - worldOffset.y,
		];
	};

	const worldPosition = (e: MouseEvent): [number, number] =>
		worldPositionFrom(e.clientX, e.clientY);

	const lastMouse = useRef<{ x: number; y: number } | null>(null);
	const marqueeStep = useRef<() => void>(() => {});
	const marqueeAutoScroll = useRef<ReturnType<
		typeof createEdgeAutoScroll
	> | null>(null);
	if (!marqueeAutoScroll.current) {
		// Marquee auto-scroll: while a selection drag is held, the mouse near a
		// viewport edge scrolls that way (both axes at once near a corner); the
		// marquee's far end tracks the mouse as the world slides. Shared mechanics
		// live in utils/edge-autoscroll (module drags use the same helper).
		marqueeAutoScroll.current = createEdgeAutoScroll({
			getContainer: () => containerRef.current,
			getMouse: () => lastMouse.current,
			onStep: () => marqueeStep.current(),
		});
	}
	marqueeStep.current = () => {
		const mouse = lastMouse.current;
		if (!mouse || selection.current.start === INVALID_POSITION) {
			return;
		}
		selection.current.end = worldPositionFrom(mouse.x, mouse.y);
		queueAnimation(drawSelection);
		dispatch(
			patchActions.selectionDragContinueAction(selection.current.end),
		);
	};

	const stopAutoScroll = useCallback(() => {
		marqueeAutoScroll.current?.stop();
	}, []);

	const startAutoScroll = useCallback(() => {
		marqueeAutoScroll.current?.start();
	}, []);

	const onDrag = useCallback(
		(e: MouseEvent) => {
			const container = containerRef.current;
			if (!container) {
				detachBodyHandlers();
				return;
			}
			lastMouse.current = { x: e.clientX, y: e.clientY };
			selection.current.end = worldPosition(e);

			queueAnimation(drawSelection);

			setDeviceButtonPosition(INVALID_POSITION);
			dispatch(patchActions.selectionDragContinueAction(selection.current.end));
		},
		[dispatch],
	);

	const onMouseUp = useCallback(
		(e: MouseEvent) => {
			const container = containerRef.current;
			if (!container) {
				detachBodyHandlers();
				return;
			}
			dispatch(
				patchActions.selectionDragEndAction(worldPosition(e)),
			);

			if (
				Math.abs(selection.current.start[0] - selection.current.end[0]) < 5 &&
				Math.abs(selection.current.start[1] - selection.current.end[1]) < 5 &&
				(e.target as HTMLElement).id !== 'overview'
			) {
				setDeviceButtonPosition(selection.current.start);
				dispatch(clearActiveConnectorAction());
			}

			queueAnimation(clearSelection);

			stopAutoScroll();

			document.body.removeEventListener('mouseup', onMouseUp);
			document.body.removeEventListener('mouseleave', onMouseUp);
			document.body.removeEventListener('mousemove', onDrag);
		},
		[dispatch, stopAutoScroll],
	);

	const onMouseDown = useCallback(
		(e: ReactMouseEvent<HTMLDivElement>) => {
			const container = containerRef.current;
			if (!container) {
				return;
			}
			const position = worldPosition(e.nativeEvent);

			selection.current.start = position;

			if ((e.target as HTMLElement).id !== 'overview') {
				dispatch(patchActions.selectionDragStartAction(position));

				document.body.addEventListener('mouseup', onMouseUp);
				document.body.addEventListener('mouseleave', onMouseUp);
				document.body.addEventListener('mousemove', onDrag);

				lastMouse.current = {
					x: e.nativeEvent.clientX,
					y: e.nativeEvent.clientY,
				};
				startAutoScroll();

				onDrag(e.nativeEvent);
			}
		},
		[dispatch, startAutoScroll],
	);

	const detachBodyHandlers = useCallback(() => {
		stopAutoScroll();
		document.body.removeEventListener('mouseup', onMouseUp);
		document.body.removeEventListener('mouseleave', onMouseUp);
		document.body.removeEventListener('mousemove', onDrag);
	}, [onMouseUp, onDrag, stopAutoScroll]);

	useEffect(() => detachBodyHandlers, [detachBodyHandlers]);

	const classNames = [];
	if (draggingSelection) {
		classNames.push('selection-drag');
	}
	if (blockHistory) {
		classNames.push('block');
	}

	return (
		<UseScrollContext.Provider
			value={containerRef as React.RefObject<HTMLElement>}
		>
			<main
				id="patch"
				className={classNames.join(' ')}
				ref={(main) => {
					if (main !== containerRef.current) {
						setContainer(main);
						setInitialized(isInitialized());
					}
				}}
				onMouseDown={initialized ? onMouseDown : () => {}}
				onScroll={initialized ? onResize : () => {}}
			>
			<div
				id="world"
				ref={(div) => {
					world.current = div ?? undefined;
				}}
			>
				<div
					id="selection"
					ref={(div) => {
						selection.current.element = div ?? undefined;
						setInitialized(isInitialized());
					}}
				/>
				<div
					id="spacer"
					ref={(div) => {
						spacer.current = div ?? undefined;
						setInitialized(isInitialized());
					}}
				/>
				{children}
				{deviceButtonPosition !== INVALID_POSITION &&
					selectedModules.size === 0 && (
						<AddModule
							position={deviceButtonPosition}
							dismiss={() => setDeviceButtonPosition(INVALID_POSITION)}
						/>
					)}
			</div>
		</main>
		</UseScrollContext.Provider>
	);
};

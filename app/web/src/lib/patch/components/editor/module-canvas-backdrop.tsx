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
import { installCanvasDebugLog, logCanvas } from './canvas-debug-log';

export type ModuleCanvasBackdropProps = {
	state: IPatchState;
	dispatch: React.Dispatch<IPatchAction>;
};

export const ModuleCanvasBackdrop: React.FC<
	React.PropsWithChildren<ModuleCanvasBackdropProps>
> = ({
	state: {
		blockHistory,
		id,
		modules,
		modulePositions,
		selectedModules,
		loadEpoch,
		viewEpoch,
	},
	dispatch,
	children,
}) => {
	const [containerRef, _, setContainer] = useRefBackedState<HTMLElement | null>(
		null,
	);
	const spacer = useRef<HTMLDivElement | undefined>(undefined);
	const world = useRef<HTMLDivElement | undefined>(undefined);
	const centeredEpoch = useRef(-1);
	const centeredPatchId = useRef<string | null>(null);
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

	// Scroll-driven growth is transient (Rain): wheeling toward an edge extends
	// the world while the user pans, then settles back to the position floor a
	// short timeout after the wheel stops. floorVal/spacerFloor hold the
	// permanent floors (positions + one viewport); scrollExtra is the transient
	// part on top.
	const userEngaged = useRef(false);
	const floorVal = useRef({ x: 0, y: 0 });
	const spacerFloor = useRef({ x: 0, y: 0 });
	const scrollExtra = useRef({ top: 0, bottom: 0, left: 0, right: 0 });
	const idleTimer = useRef(0);
	const scrollTarget = useRef<{ top: number; left: number } | null>(null);
	const scrollRaf = useRef(0);

	const applyWorld = useCallback(() => {
		const worldEl = world.current;
		const spacerEl = spacer.current;
		if (worldEl) {
			const top = floorVal.current.y + scrollExtra.current.top;
			const left = floorVal.current.x + scrollExtra.current.left;
			worldEl.style.marginTop = `${top}px`;
			worldEl.style.marginLeft = `${left}px`;
			worldOffset.y = top;
			worldOffset.x = left;
		}
		if (spacerEl) {
			spacerEl.style.height = `${
				spacerFloor.current.y + scrollExtra.current.bottom
			}px`;
			spacerEl.style.width = `${
				spacerFloor.current.x + scrollExtra.current.right
			}px`;
		}
	}, []);

	const kickScrollAnimation = useCallback(() => {
		if (scrollRaf.current) return;
		const step = () => {
			const container = containerRef.current;
			const target = scrollTarget.current;
			scrollRaf.current = 0;
			if (!container || !target) return;
			const dy = target.top - container.scrollTop;
			const dx = target.left - container.scrollLeft;
			if (Math.abs(dy) < 0.5 && Math.abs(dx) < 0.5) {
				container.scrollTop = target.top;
				container.scrollLeft = target.left;
				scrollTarget.current = null;
				return;
			}
			container.scrollTop += dy * 0.25;
			container.scrollLeft += dx * 0.25;
			scrollRaf.current = requestAnimationFrame(step);
		};
		scrollRaf.current = requestAnimationFrame(step);
	}, []);

	const edgeProximity = useCallback((container: HTMLElement) => {
		const vh = container.clientHeight;
		const vw = container.clientWidth;
		return {
			top: container.scrollTop < vh,
			bottom:
				container.scrollHeight - container.scrollTop - container.clientHeight <
				vh,
			left: container.scrollLeft < vw,
			right:
				container.scrollWidth - container.scrollLeft - container.clientWidth <
				vw,
		};
	}, []);

	const settle = useCallback(() => {
		if (draggingSelection) {
			idleTimer.current = window.setTimeout(settle, 250);
			return;
		}
		const container = containerRef.current;
		const spacerEl = spacer.current;
		if (!container || !spacerEl) return;
		const extra = scrollExtra.current;
		if (
			extra.top === 0 &&
			extra.bottom === 0 &&
			extra.left === 0 &&
			extra.right === 0
		) {
			return;
		}
		const worldEl = world.current;
		const ml = worldEl ? parseFloat(worldEl.style.marginLeft) || 0 : 0;
		const mt = worldEl ? parseFloat(worldEl.style.marginTop) || 0 : 0;
		const contentRight = container.scrollWidth - spacerEl.offsetWidth;
		const contentBottom = container.scrollHeight - spacerEl.offsetHeight;
		const dropped = {
			top: container.scrollTop > mt + container.clientHeight ? extra.top : 0,
			bottom:
				container.scrollTop + container.clientHeight < contentBottom - container.clientHeight
					? extra.bottom
					: 0,
			left: container.scrollLeft > ml + container.clientWidth ? extra.left : 0,
			right:
				container.scrollLeft + container.clientWidth < contentRight - container.clientWidth
					? extra.right
					: 0,
		};
		if (
			dropped.top === 0 &&
			dropped.bottom === 0 &&
			dropped.left === 0 &&
			dropped.right === 0
		) {
			return;
		}
		const base = scrollTarget.current ?? {
			top: container.scrollTop,
			left: container.scrollLeft,
		};
		const next = {
			top: Math.max(0, base.top - dropped.top),
			left: Math.max(0, base.left - dropped.left),
		};
		container.scrollTop = next.top;
		container.scrollLeft = next.left;
		scrollExtra.current = {
			top: extra.top - dropped.top,
			bottom: extra.bottom - dropped.bottom,
			left: extra.left - dropped.left,
			right: extra.right - dropped.right,
		};
		applyWorld();
		logCanvas('settle', {
			dropTop: dropped.top,
			dropBottom: dropped.bottom,
			dropLeft: dropped.left,
			dropRight: dropped.right,
			fromTop: Math.round(base.top),
			fromLeft: Math.round(base.left),
			toTop: Math.round(next.top),
			toLeft: Math.round(next.left),
			st: Math.round(container.scrollTop),
			sl: Math.round(container.scrollLeft),
		});
		scrollTarget.current = next;
		kickScrollAnimation();
	}, [applyWorld, kickScrollAnimation, draggingSelection]);

	const applyGrowth = useCallback(
		(container: HTMLElement, dx: number, dy: number) => {
			const near = edgeProximity(container);
			let grownTop = 0;
			let grownBottom = 0;
			let grownLeft = 0;
			let grownRight = 0;
			if (near.top && dy < 0) grownTop = window.innerHeight;
			if (near.bottom && dy > 0) grownBottom = window.innerHeight;
			if (near.left && dx < 0) grownLeft = window.innerWidth;
			if (near.right && dx > 0) grownRight = window.innerWidth;
			if (
				grownTop ||
				grownBottom ||
				grownLeft ||
				grownRight
			) {
				scrollExtra.current = {
					top: scrollExtra.current.top + grownTop,
					bottom: scrollExtra.current.bottom + grownBottom,
					left: scrollExtra.current.left + grownLeft,
					right: scrollExtra.current.right + grownRight,
				};
				applyWorld();
				logCanvas('growth', {
					grownTop,
					grownBottom,
					grownLeft,
					grownRight,
					extraTop: scrollExtra.current.top,
					extraBottom: scrollExtra.current.bottom,
					extraLeft: scrollExtra.current.left,
					extraRight: scrollExtra.current.right,
					st: Math.round(container.scrollTop),
					sl: Math.round(container.scrollLeft),
				});
			}
			return { grownTop, grownBottom, grownLeft, grownRight };
		},
		[applyWorld, edgeProximity],
	);

	const onWheel = useCallback(
		(e: WheelEvent) => {
			e.preventDefault();
			userEngaged.current = true;
			window.clearTimeout(idleTimer.current);
			idleTimer.current = window.setTimeout(settle, 500);
			const container = containerRef.current;
			const spacerEl = spacer.current;
			if (!container || !spacerEl) {
				return;
			}
			const unit =
				e.deltaMode === 1
					? 16
					: e.deltaMode === 2
						? window.innerHeight
						: 1;
			const dy = e.deltaY * unit;
			const dx = e.deltaX * unit;
			const base = scrollTarget.current ?? {
				top: container.scrollTop,
				left: container.scrollLeft,
			};
			const grown = applyGrowth(container, dx, dy);
			if (grown.grownTop) {
				container.scrollTop += grown.grownTop + dy;
			}
			if (grown.grownLeft) {
				container.scrollLeft += grown.grownLeft + dx;
			}
			scrollTarget.current = {
				top: base.top + grown.grownTop + dy,
				left: base.left + grown.grownLeft + dx,
			};
			kickScrollAnimation();
		},
		[applyWorld, settle, kickScrollAnimation, applyGrowth],
	);

	const { current: onMouseout } = useRef((/*e: MouseEvent*/) => {});

	const touchPrev = useRef<{ x: number; y: number } | null>(null);
	const touchGrowAt = useRef(0);

	const onTouchPointer = useCallback(
		(e: PointerEvent) => {
			if (e.pointerType === "mouse") {
				return;
			}
			if (e.type === "pointerup" || e.type === "pointercancel") {
				touchPrev.current = null;
				return;
			}
			const prev = touchPrev.current;
			touchPrev.current = { x: e.clientX, y: e.clientY };
			if (!prev) {
				return;
			}
			const container = containerRef.current;
			const spacerEl = spacer.current;
			if (!container || !spacerEl) {
				return;
			}
			const dy = prev.y - e.clientY;
			const dx = prev.x - e.clientX;
			if (Math.abs(dy) < 8 && Math.abs(dx) < 8) {
				return;
			}
			const now = performance.now();
			if (now - touchGrowAt.current < 120) {
				return;
			}
			const near = edgeProximity(container);
			let grownTop = 0;
			let grownBottom = 0;
			let grownLeft = 0;
			let grownRight = 0;
			if (near.top && dy < 0) grownTop = window.innerHeight;
			if (near.bottom && dy > 0) grownBottom = window.innerHeight;
			if (near.left && dx < 0) grownLeft = window.innerWidth;
			if (near.right && dx > 0) grownRight = window.innerWidth;
			if (!grownTop && !grownBottom && !grownLeft && !grownRight) {
				return;
			}
			touchGrowAt.current = now;
			userEngaged.current = true;
			window.clearTimeout(idleTimer.current);
			idleTimer.current = window.setTimeout(settle, 500);
			scrollExtra.current = {
				top: scrollExtra.current.top + grownTop,
				bottom: scrollExtra.current.bottom + grownBottom,
				left: scrollExtra.current.left + grownLeft,
				right: scrollExtra.current.right + grownRight,
			};
			applyWorld();
			if (grownTop) {
				container.scrollTop += grownTop + dy;
			}
			if (grownLeft) {
				container.scrollLeft += grownLeft + dx;
			}
		},
		[applyWorld, settle, edgeProximity],
	);

	useEffect(() => {
		if (containerRef.current) {
			onResize();

			window.addEventListener('resize', onResize, false);
			document.addEventListener('resize', onResize, false);
			window.addEventListener('mouseout', onMouseout, false);
			containerRef.current.addEventListener('wheel', onWheel, {
				passive: false,
			});
			containerRef.current.addEventListener('pointermove', onTouchPointer, {
				passive: true,
			});
			containerRef.current.addEventListener('pointerup', onTouchPointer, {
				passive: true,
			});
			containerRef.current.addEventListener('pointercancel', onTouchPointer, {
				passive: true,
			});

			return () => {
				window.removeEventListener('resize', onResize, false);
				document.removeEventListener('resize', onResize, false);
				window.removeEventListener('mouseout', onMouseout, false);
				containerRef.current?.removeEventListener('wheel', onWheel);
				containerRef.current?.removeEventListener(
					'pointermove',
					onTouchPointer,
				);
				containerRef.current?.removeEventListener(
					'pointerup',
					onTouchPointer,
				);
				containerRef.current?.removeEventListener(
					'pointercancel',
					onTouchPointer,
				);
			};
		}
	}, [initialized, onResize, onWheel, onTouchPointer]);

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
		// seed the floors so the position-floor effect does not read a stale zero
		// and compensate scroll on first mount
		floorVal.current = { x: worldOffset.x, y: worldOffset.y };
		spacerFloor.current = { x: 0, y: 0 };
		scrollExtra.current = { top: 0, bottom: 0, left: 0, right: 0 };
		scrollTarget.current = null;
	}, [initialized, loadEpoch]);

	// Position floor (Rain): the scrollable world always extends one viewport
	// beyond the modules' bbox on every side, so no module can end up outside
	// the scroll range — recomputed from positions on every change, so a fast
	// drag cannot outrun it. `fresh` (after load or pause-resume) drops transient
	// scroll growth and snaps to the exact floor. Margin growth here compensates
	// scroll in the same frame (content stays steady under the pointer while
	// dragging).
	const floorEpoch = useRef(-1);
	useEffect(() => {
		const worldEl = world.current;
		const container = containerRef.current;
		if (!initialized || !worldEl || !container) {
			return;
		}
		const positions = Object.values(modulePositions);
		const viewW = window.innerWidth;
		const viewH = window.innerHeight;
		let minTop = 0;
		let minLeft = 0;
		let maxBottom = 0;
		let maxRight = 0;
		for (const [x, y] of positions) {
			minTop = Math.min(minTop, y);
			minLeft = Math.min(minLeft, x);
			maxBottom = Math.max(maxBottom, y);
			maxRight = Math.max(maxRight, x);
		}
		const fresh = floorEpoch.current !== viewEpoch;
		floorEpoch.current = viewEpoch;
		if (fresh) {
			scrollExtra.current = { top: 0, bottom: 0, left: 0, right: 0 };
		}
		const prevFloorY = floorVal.current.y;
		const prevFloorX = floorVal.current.x;
		floorVal.current = {
			x: Math.max(viewW, -minLeft + viewW),
			y: Math.max(viewH, -minTop + viewH),
		};
		spacerFloor.current = {
			x: maxRight + viewW,
			y: maxBottom + viewH,
		};
		container.scrollTop += floorVal.current.y - prevFloorY;
		container.scrollLeft += floorVal.current.x - prevFloorX;
		applyWorld();
	}, [initialized, viewEpoch, modulePositions, applyWorld]);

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
		if (centeredEpoch.current === viewEpoch) {
			return;
		}
		if (centeredPatchId.current === id) {
			centeredEpoch.current = viewEpoch;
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
		centeredEpoch.current = viewEpoch;
		centeredPatchId.current = id;
	}, [initialized, viewEpoch, modulePositions, id]);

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
	const dragArmed = useRef(false);
	const downClient = useRef<[number, number] | null>(null);
	const marqueeStep = useRef<(dx: number, dy: number) => void>(() => {});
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
			onStep: (dx, dy) => marqueeStep.current(dx, dy),
		});
	}
	marqueeStep.current = (dx: number, dy: number) => {
		const mouse = lastMouse.current;
		if (!mouse || selection.current.start === INVALID_POSITION) {
			return;
		}
		const container = containerRef.current;
		if (container && (dx !== 0 || dy !== 0)) {
			const grown = applyGrowth(container, dx, dy);
			if (grown.grownLeft) container.scrollLeft += grown.grownLeft;
			if (grown.grownTop) container.scrollTop += grown.grownTop;
		}
		selection.current.end = worldPositionFrom(mouse.x, mouse.y);
		queueAnimation(drawSelection);
		dispatch(patchActions.selectionDragContinueAction(selection.current.end));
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

			if (!dragArmed.current) {
				const down = downClient.current;
				if (
					!down ||
					(Math.abs(e.clientX - down[0]) < 5 &&
						Math.abs(e.clientY - down[1]) < 5)
				) {
					return;
				}
				dragArmed.current = true;
				dispatch(patchActions.selectionDragStartAction(selection.current.start));
			}

			selection.current.end = worldPosition(e);

			queueAnimation(drawSelection);

			setDeviceButtonPosition(INVALID_POSITION);
			dispatch(patchActions.selectionDragContinueAction(selection.current.end));
		},
		[dispatch, startAutoScroll],
	);

	const onMouseUp = useCallback(
		(e: MouseEvent) => {
			const container = containerRef.current;
			if (!container) {
				detachBodyHandlers();
				return;
			}
			if (dragArmed.current) {
				dispatch(patchActions.selectionDragEndAction(worldPosition(e)));
			}

			if (
				Math.abs(selection.current.start[0] - selection.current.end[0]) < 5 &&
				Math.abs(selection.current.start[1] - selection.current.end[1]) < 5 &&
				(e.target as HTMLElement).id !== 'overview'
			) {
				setDeviceButtonPosition(selection.current.start);
				dispatch(clearActiveConnectorAction());
				dispatch(patchActions.deselectAllModulesAction());
			}

			queueAnimation(clearSelection);

			stopAutoScroll();
			dragArmed.current = false;
			downClient.current = null;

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
			selection.current.end = position;
			downClient.current = [e.nativeEvent.clientX, e.nativeEvent.clientY];
			dragArmed.current = false;

			if ((e.target as HTMLElement).id !== 'overview') {
				document.body.addEventListener('mouseup', onMouseUp);
				document.body.addEventListener('mouseleave', onMouseUp);
				document.body.addEventListener('mousemove', onDrag);

				lastMouse.current = {
					x: e.nativeEvent.clientX,
					y: e.nativeEvent.clientY,
				};
				startAutoScroll();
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

	useEffect(() => {
		installCanvasDebugLog();
	}, []);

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

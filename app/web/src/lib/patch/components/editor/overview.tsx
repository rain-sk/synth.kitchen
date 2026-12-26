import {
	RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from 'react';
import { useEffectOnce, useScroll } from 'react-use';
import { Module, ModulePosition } from 'synth.kitchen-shared';

import { recomputeOverview } from './utils/recompute-overview';
import { worldOffset } from '../../state/constants/world';
import { useRefBackedState } from '../../../shared/utils';

const main = () => document.getElementById('patch');
const computeVisibleBounds = (
	main: HTMLElement,
	scrubContainer: HTMLDivElement,
	snapshot?: { width: number; height: number },
) => {
	const { scrollTop, scrollLeft, clientHeight, clientWidth } = main;

	const scrubWidth = scrubContainer.clientWidth;
	const scrubHeight = scrubContainer.clientHeight;
	if (!scrubWidth || !scrubHeight) {
		return null;
	}

	const viewLeft = scrollLeft - worldOffset.x;
	const viewTop = scrollTop - worldOffset.y;
	const viewRight = viewLeft + clientWidth;
	const viewBottom = viewTop + clientHeight;

	// Fit-to-union minimap: the frame always shows BOTH the content snapshot and
// the viewport outline, so the scale is the union's, never clamped — the map
// zooms out as the world grows and the outline keeps the viewport's aspect.
// Content space = #patch scroll space minus the world offset.
const hasSnapshot = !!snapshot && snapshot.width > 1 && snapshot.height > 1;
	const contentWidth = hasSnapshot ? snapshot!.width : Math.max(viewRight, 1);
	const contentHeight = hasSnapshot ? snapshot!.height : Math.max(viewBottom, 1);

	const x0 = Math.min(0, viewLeft);
	const y0 = Math.min(0, viewTop);
	const unionWidth = Math.max(contentWidth, viewRight) - x0;
	const unionHeight = Math.max(contentHeight, viewBottom) - y0;

	const scale = Math.min(scrubWidth / unionWidth, scrubHeight / unionHeight);
	const offsetX = (scrubWidth - unionWidth * scale) / 2 - x0 * scale;
	const offsetY = (scrubHeight - unionHeight * scale) / 2 - y0 * scale;

	return {
		top: offsetY + viewTop * scale,
		left: offsetX + viewLeft * scale,
		width: clientWidth * scale,
		height: clientHeight * scale,
		scale,
		offsetX,
		offsetY,
		contentWidth,
		contentHeight,
	};
};

export const Overview: React.FC<{
	connectionsCount: number;
	modulesCount: number;
	sortedModules: [Module, ModulePosition][];
}> = ({ connectionsCount, modulesCount, sortedModules }) => {
	const [minimized, setMinimized] = useState(true);
	const containerRef = useRef<HTMLDivElement>(undefined);
	const scrubRef = useRef<HTMLDivElement>(undefined);
	const [mainRef, setMainRef] = useState<RefObject<HTMLElement | null>>({
		current: null,
	});
	const [overviewSize, setOverviewSize] = useState({ width: 1, height: 1 });
	const scroll = useScroll(mainRef as React.RefObject<HTMLElement>);

	const [visibleBounds, setVisibleBounds] = useState<
		NonNullable<ReturnType<typeof computeVisibleBounds>> | null
	>(null);

	useLayoutEffect(() => {
		const patch = mainRef.current;
		const scrub = scrubRef.current;

		if (!patch || !scrub) {
			return;
		}

		const bounds = computeVisibleBounds(patch, scrub, overviewSize);
		setVisibleBounds(bounds);
		if (bounds) {
			scrub.style.backgroundSize = `${bounds.contentWidth * bounds.scale}px ${bounds.contentHeight * bounds.scale}px`;
			scrub.style.backgroundPosition = `${bounds.offsetX}px ${bounds.offsetY}px`;
		}
	}, [
		connectionsCount,
		modulesCount,
		sortedModules,
		scroll,
		overviewSize,
		minimized,
	]);

	useEffectOnce(() => {
		const interval = setInterval(() => {
			const element = main();
			if (element) {
				clearInterval(interval);
				setMainRef({ current: element });
			}
		}, 16);
	});

	const delayedUpdateRef = useRef<any>(undefined);
	useEffect(() => {
		const node = main();
		if (node) {
			if (delayedUpdateRef.current) {
				clearTimeout(delayedUpdateRef.current);
			}
			const timeout = setTimeout(async () => {
				const { width, height, dataUrl } = await recomputeOverview(
					sortedModules,
				);
				setOverviewSize({ width, height });
				if (scrubRef.current) {
					scrubRef.current.style.backgroundImage = `url(${dataUrl})`;
				}
				clearTimeout(timeout);
				delayedUpdateRef.current = null;
			}, 500);
			delayedUpdateRef.current = timeout;
		}
	}, [connectionsCount, modulesCount, sortedModules, minimized]);

	const [draggingRef, dragging, setDragging] = useRefBackedState(false);
	const onMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
		if (draggingRef.current || !(e.buttons & 1)) {
			return;
		}
		setDragging(true);

		const onMouseMove = (e: MouseEvent) => {
			if (!(e.buttons & 1)) {
				setDragging(false);
				document.removeEventListener('mousemove', onMouseMove);
				return;
			}

		};
		document.addEventListener('mousemove', onMouseMove);
		document.addEventListener('mouseup', () => {
			setDragging(false);
			document.removeEventListener('mousemove', onMouseMove);
		});
	}, []);

	const handleClick = useCallback(() => {
		setMinimized(!minimized);
	}, [minimized]);

	const handleNavigate = useCallback(
		(e: React.MouseEvent<HTMLDivElement>) => {
			const patch = mainRef.current;
			const scrub = scrubRef.current;
			if (!patch || !scrub || !visibleBounds) {
				return;
			}
			const rect = scrub.getBoundingClientRect();
			const contentX =
				(e.clientX - rect.left - visibleBounds.offsetX) /
				visibleBounds.scale;
			const contentY =
				(e.clientY - rect.top - visibleBounds.offsetY) /
				visibleBounds.scale;
			patch.scrollLeft = Math.max(
				0,
				worldOffset.x + contentX - patch.clientWidth / 2,
			);
			patch.scrollTop = Math.max(
				0,
				worldOffset.y + contentY - patch.clientHeight / 2,
			);
		},
		[visibleBounds],
	);

	const handleMinimize = useCallback(
		(e: React.MouseEvent<HTMLButtonElement>) => {
			e.stopPropagation();
			setMinimized(true);
		},
		[],
	);

	const classNames = [];
	if (minimized) {
		classNames.push('minimized');
	}
	if (dragging) {
		classNames.push('dragging');
	}

	return (
		<div
			ref={(div) => {
				containerRef.current = div ?? undefined;
			}}
			id="overview"
			tabIndex={0}
			onMouseDown={onMouseDown}
			onClick={minimized ? handleClick : handleNavigate}
			className={classNames.join(' ')}
		>
			<span>
				{!minimized && (
					<button type="button" onClick={handleMinimize}>
						<span className="visually-hidden">minimize</span>
						<span role="presentation">-</span>
					</button>
				)}
				<div
					id="scrub-area"
					ref={(scrub) => {
						scrubRef.current = scrub ?? undefined;
					}}
				/>
				<div
					id="scrub-outline"
					style={
						visibleBounds
							? {
									top: `${visibleBounds.top}px`,
									left: `${visibleBounds.left}px`,
									width: `${visibleBounds.width}px`,
									height: `${visibleBounds.height}px`,
								}
							: { display: 'none' }
					}
				/>
			</span>
		</div>
	);
};

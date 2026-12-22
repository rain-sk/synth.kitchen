import React, { useState } from 'react';

import { t } from '../../../../lang';

const PauseGlyph = () => (
	<svg viewBox="0 0 24 24" width="72" height="72" aria-hidden="true">
		<rect x="5" y="4" width="5" height="16" rx="1" fill="currentColor" />
		<rect x="14" y="4" width="5" height="16" rx="1" fill="currentColor" />
	</svg>
);

const PlayGlyph = () => (
	<svg viewBox="0 0 24 24" width="72" height="72" aria-hidden="true">
		<path d="M7 4.5v15l13-7.5z" fill="currentColor" />
	</svg>
);

export const PausedOverlay: React.FC<{ onPlay: () => void }> = ({
	onPlay,
}) => {
	const [armed, setArmed] = useState(false);
	return (
		<div id="paused-overlay" className="paused-overlay">
			<button
				type="button"
				id="paused-toggle"
				className={`paused-toggle${armed ? ' is-armed' : ''}`}
				aria-disabled={!armed}
				aria-label={armed ? t('editor.play') : t('editor.paused')}
				onMouseEnter={() => setArmed(true)}
				onMouseLeave={() => setArmed(false)}
				onFocus={() => setArmed(true)}
				onBlur={() => setArmed(false)}
				onClick={() => {
					if (armed) {
						onPlay();
					}
				}}
			>
				{armed ? <PlayGlyph /> : <PauseGlyph />}
			</button>
		</div>
	);
};

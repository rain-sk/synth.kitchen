import React from 'react';
import { Record } from './record';
import { Undo } from './undo';
import { Redo } from './redo';
import { DraftStatus } from './draft-status';

export const Toolbar: React.FC<{
	minimal: boolean;
}> = ({ minimal }) => {
	return (
		<>
			<div className="toolbar">
				<section>
					<Undo />
					<Redo />
					<DraftStatus />
				</section>
				<section>{minimal || <Record />}</section>
			</div>
		</>
	);
};
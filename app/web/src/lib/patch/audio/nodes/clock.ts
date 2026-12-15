import {
	IAudioContext,
	IAudioParam,
	IAudioWorkletNode,
} from 'standardized-audio-context';

import { audioContext } from '..';
import { audioWorkletNodeFactory } from './audio-worklet-node-factory';

export class ClockNode {
	private _node = audioWorkletNodeFactory('clock');

	private _disposed = false;

	disconnect = () => {
		if (this._disposed) {
			return;
		}
		this._disposed = true;
		this._node.parameters
			.get('active')
			?.setValueAtTime(0, audioContext.currentTime);
		this._node.disconnect();
	};

	node = (): IAudioWorkletNode<IAudioContext> => this._node;

	get tempo(): IAudioParam {
		return this._node.parameters.get('tempo') as IAudioParam;
	}
}

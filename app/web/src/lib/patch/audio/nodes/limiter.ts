import { IAudioContext, IAudioWorkletNode } from 'standardized-audio-context';

import { audioWorkletNodeFactory } from './audio-worklet-node-factory';
import { audioContext } from '..';

export class LimiterNode {
	private _node = audioWorkletNodeFactory('limiter');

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

	input = (): IAudioWorkletNode<IAudioContext> => this._node;
	output = (): IAudioWorkletNode<IAudioContext> => this._node;
}

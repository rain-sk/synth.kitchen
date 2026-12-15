import {
	IAudioContext,
	IAudioNode,
	IAudioParam,
} from 'standardized-audio-context';

import { audioContext } from '..';
import { audioWorkletNodeFactory } from './audio-worklet-node-factory';

export class NoiseNode {
	private _node = audioWorkletNodeFactory('noise');
	private _gain = audioContext.current.createGain();

	constructor() {
		this._node.connect(this._gain);
	}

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
		this._gain.disconnect();
	};

	output = (): IAudioNode<IAudioContext> => this._gain;

	get level(): IAudioParam {
		return this._gain.gain;
	}
}

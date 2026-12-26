import { AudioContext } from 'standardized-audio-context';

import { initAudioProcessors } from './processors';

export const audioContext = {
	current: new AudioContext(),
	get currentTime() {
		return audioContext.current.currentTime;
	},
};

export const resampling = { current: audioContext.current.createDelay() };

export const resetAudioContext = async () => {
	const oldContext = audioContext.current;
	audioContext.current = new AudioContext();
	audioContext.current.resume().catch(() => {});
	resampling.current = audioContext.current.createDelay();
	resampling.current.delayTime.value = 256 / audioContext.current.sampleRate;
	await initAudioProcessors();
	oldContext.close().catch(() => {});
};

let encoderRegistration: Promise<void> | undefined;

export const ensureEncoderRegistered = (): Promise<void> => {
	if (!encoderRegistration) {
		encoderRegistration = (async () => {
			const [{ connect }, { register }] = await Promise.all([
				import('extendable-media-recorder-wav-encoder'),
				import('extendable-media-recorder'),
			]);
			await register(await connect());
		})().catch((e) => {
			encoderRegistration = undefined;
			throw e;
		});
	}
	return encoderRegistration;
};

export const initAudio = async () => {
	await resetAudioContext();
};
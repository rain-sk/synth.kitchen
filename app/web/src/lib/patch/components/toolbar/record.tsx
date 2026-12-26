import React, {
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from 'react';
import type { IMediaRecorder } from 'extendable-media-recorder';
import hhmmss from 'hhmmss';

import {
	audioContext,
	ensureEncoderRegistered,
	resampling,
} from '../../audio';
import { PatchContext } from '../../contexts/patch';
import { PausedContext } from '../../contexts/paused';
import { useRefBackedState } from '../../../shared/utils';

export const Record: React.FC = () => {
	const state = useContext(PatchContext);
	const paused = useContext(PausedContext);
	const mediaRecorder = useRef<IMediaRecorder>(undefined);
	const chunks = useRef<Blob[]>(undefined);
	const pausedAtRef = useRef(0);
	const pausedTotalRef = useRef(0);

	const elapsed = useCallback(
		() =>
			audioContext.currentTime -
			recordingStartTimeRef.current -
			pausedTotalRef.current -
			(pausedAtRef.current
				? audioContext.currentTime - pausedAtRef.current
				: 0),
		[],
	);

	const [recordingRef, recording, setRecording] = useRefBackedState(false);
	const pausedRef = useRef(paused);
	useEffect(() => {
		pausedRef.current = paused;
	}, [paused]);

	const recordingStartTimeRef = useRef(0);
	const [recordingTime, setRecordingTime] = useState(0);
	const streamDestinationRef =
		useRef<
			ReturnType<typeof audioContext.current.createMediaStreamDestination>
		>(undefined);
	const nameRef = useRef(state.name);

	useEffect(() => {
		nameRef.current = state.name;
	}, [state.name]);

	useEffect(() => {
		if (!recording) return;
		setRecordingTime(elapsed());
		const id = setInterval(() => {
			setRecordingTime(elapsed());
		}, 500);
		return () => clearInterval(id);
	}, [recording, elapsed]);

	useEffect(() => {
		const recorder = mediaRecorder.current;
		if (!recorder) return;
		try {
			if (paused && recorder.state === 'recording') {
				pausedAtRef.current = audioContext.currentTime;
				recorder.pause();
			} else if (!paused && recorder.state === 'paused') {
				if (pausedAtRef.current) {
					pausedTotalRef.current +=
						audioContext.currentTime - pausedAtRef.current;
					pausedAtRef.current = 0;
				}
				recorder.resume();
			}
		} catch {
			// recorder or context already torn down
		}
	}, [paused]);

	const handleUnload = useCallback((e: BeforeUnloadEvent) => {
		if (recordingRef.current) {
			const msg = 'You have an unsaved recording, do you really want to leave?';
			e.preventDefault();
			return msg;
		}
	}, []);

	const handleStop = useCallback(() => {
		recordingStartTimeRef.current = 0;
		pausedAtRef.current = 0;
		pausedTotalRef.current = 0;
		window.removeEventListener('beforeunload', handleUnload);
		setRecording(false);
		setRecordingTime(0);
		const recorder = mediaRecorder.current;
		if (recorder) {
			recorder.onstop = () => {
				const blob = new Blob(chunks.current, {
					type: 'audio/wav',
				});
				chunks.current = undefined;

				const tempAnchor = document.createElement('a');
				const url = URL.createObjectURL(blob);
				tempAnchor.setAttribute('href', url);
				tempAnchor.setAttribute('download', `${nameRef.current}.wav`);
				tempAnchor.click();
				setTimeout(() => URL.revokeObjectURL(url), 1000);

				mediaRecorder.current = undefined;
			};
			try {
				recorder.stop();
			} catch {
				// recorder may already be stopped
			}
	}
	if (
		resampling.current &&
		streamDestinationRef.current &&
		resampling.current.context === streamDestinationRef.current.context
	) {
		try {
			resampling.current.disconnect(streamDestinationRef.current);
		} catch {
			// context may already be closed at unmount
		}
		streamDestinationRef.current = undefined;
	}
}, []);

	const handleRecord = useCallback(async () => {
		setRecording(true);
		pausedAtRef.current = 0;
		pausedTotalRef.current = 0;
		window.addEventListener('beforeunload', handleUnload);
		try {
			const ctx = audioContext.current;
			recordingStartTimeRef.current = ctx.currentTime;
			const streamDestination =
				ctx.createMediaStreamDestination();
			streamDestinationRef.current = streamDestination;
			const [{ MediaRecorder }] = await Promise.all([
				import('extendable-media-recorder'),
				ensureEncoderRegistered(),
			]);
			if (!recordingRef.current) {
				return;
			}
			if (audioContext.current !== ctx) {
				window.removeEventListener('beforeunload', handleUnload);
				streamDestinationRef.current = undefined;
				setRecording(false);
				return;
			}
			mediaRecorder.current = new MediaRecorder(streamDestination.stream, {
				mimeType: 'audio/wav',
			});
			chunks.current = [];
			mediaRecorder.current.ondataavailable = (chunk: BlobEvent) => {
				chunks.current?.push(chunk.data);
				setRecordingTime(elapsed());
			};
			resampling.current.connect(streamDestination);
			mediaRecorder.current.start();
			if (pausedRef.current) {
				pausedAtRef.current = audioContext.currentTime;
				mediaRecorder.current.pause();
			}
		} catch (error) {
			console.error(error);
			if (resampling.current && streamDestinationRef.current) {
				resampling.current.disconnect(streamDestinationRef.current);
				streamDestinationRef.current = undefined;
			}
			window.removeEventListener('beforeunload', handleUnload);
			setRecording(false);
		}
	}, []);

	return (
		<button
			type="button"
			id="record"
			onClick={recording ? handleStop : handleRecord}
		>
			{recording ? `stop (${hhmmss(recordingTime)})` : 'record'}
		</button>
	);
};

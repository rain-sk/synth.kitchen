import React, {
	useCallback,
	useContext,
	useEffect,
	useRef,
	useState,
} from 'react';
import { IMediaRecorder, MediaRecorder } from 'extendable-media-recorder';
import hhmmss from 'hhmmss';

import { audioContext, resampling } from '../../audio';
import { PatchContext } from '../../contexts/patch';
import { useRefBackedState } from '../../../shared/utils';

export const Record: React.FC = () => {
	const state = useContext(PatchContext);
	const mediaRecorder = useRef<IMediaRecorder>(undefined);
	const chunks = useRef<Blob[]>(undefined);

	const [recordingRef, recording, setRecording] = useRefBackedState(false);

	const recordingStartTimeRef = useRef(0);
	const [recordingTime, setRecordingTime] = useState(0);
	const streamDestinationRef = useRef<
		ReturnType<typeof audioContext.current.createMediaStreamDestination>
	>(undefined);
	const nameRef = useRef(state.name);

	useEffect(() => {
		nameRef.current = state.name;
	}, [state.name]);

	useEffect(() => {
		if (!recording) return;
		setRecordingTime(audioContext.currentTime - recordingStartTimeRef.current);
		const id = setInterval(() => {
			setRecordingTime(audioContext.currentTime - recordingStartTimeRef.current);
		}, 500);
		return () => clearInterval(id);
	}, [recording]);

	const handleUnload = useCallback((e: BeforeUnloadEvent) => {
		if (recordingRef.current) {
			const msg = 'You have an unsaved recording, do you really want to leave?';
			e.preventDefault();
			return msg;
		}
	}, []);

	const handleStop = useCallback(() => {
		if (mediaRecorder.current) {
			recordingStartTimeRef.current = 0;
			window.removeEventListener('beforeunload', handleUnload);
			setRecording(false);
			setRecordingTime(0);
			const recorder = mediaRecorder.current;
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
			recorder.stop();
		}
		if (resampling.current && streamDestinationRef.current) {
			resampling.current.disconnect(streamDestinationRef.current);
			streamDestinationRef.current = undefined;
		}
	}, []);

	const handleRecord = useCallback(() => {
		setRecording(true);
		window.addEventListener('beforeunload', handleUnload);
		recordingStartTimeRef.current = audioContext.currentTime;
		const streamDestination =
			audioContext.current.createMediaStreamDestination();
		streamDestinationRef.current = streamDestination;
		mediaRecorder.current = new MediaRecorder(streamDestination.stream, {
			mimeType: 'audio/wav',
		});
		chunks.current = [];
		mediaRecorder.current.ondataavailable = (chunk: BlobEvent) => {
			chunks.current?.push(chunk.data);
			setRecordingTime(
				audioContext.currentTime - recordingStartTimeRef.current,
			);
		};
		resampling.current.connect(streamDestination);
		mediaRecorder.current.start();
	}, []);

	return (
		<button type="button" id="record" onClick={recording ? handleStop : handleRecord}>
			{recording ? `stop (${hhmmss(recordingTime)})` : 'record'}
		</button>
	);
};

export interface RecordingResult {
  patientAudio: Blob | null;
  doctorAudio: Blob | null;
  patientStartOffsetMs: number | null;
  doctorStartOffsetMs: number | null;
  patientError: string | null;
  doctorError: string | null;
}

interface ActiveRecording {
  recorder: MediaRecorder;
  stopped: Promise<Blob | null>;
  startedAt: number;
}

function beginRecording(stream: MediaStream): ActiveRecording {
  const audioStream = new MediaStream(stream.getAudioTracks());
  if (!audioStream.getAudioTracks().length) {
    throw new Error('Audio stream is not available.');
  }
  const recorder = new MediaRecorder(audioStream);
  const chunks: BlobPart[] = [];
  let resolveStopped: (audio: Blob | null) => void = () => undefined;
  const stopped = new Promise<Blob | null>((resolve) => {
    resolveStopped = resolve;
  });
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size) chunks.push(event.data);
  });
  recorder.addEventListener('stop', () => {
    const audio = new Blob(chunks, {
      type: recorder.mimeType || 'audio/webm',
    });
    resolveStopped(audio.size ? audio : null);
  }, { once: true });
  recorder.addEventListener('error', () => resolveStopped(null), { once: true });
  recorder.start(1000);
  return { recorder, stopped, startedAt: performance.now() };
}

export function startCallRecordings(
  patientStream: MediaStream,
  doctorStream: MediaStream,
) {
  const startedAt = performance.now();
  let patient: ActiveRecording | null = null;
  let doctor: ActiveRecording | null = null;
  let patientError: string | null = null;
  let doctorError: string | null = null;
  try {
    patient = beginRecording(patientStream);
  } catch (error) {
    patientError = error instanceof Error ? error.message : 'Patient recording failed.';
  }
  try {
    doctor = beginRecording(doctorStream);
  } catch (error) {
    doctorError = error instanceof Error ? error.message : 'Doctor recording failed.';
  }
  if (!patient && !doctor) {
    throw new Error('Neither participant recording could start.');
  }

  const origin = Math.min(
    ...[patient, doctor].filter((recording): recording is ActiveRecording => recording !== null)
      .map((recording) => recording.startedAt),
  );
  let resultPromise: Promise<RecordingResult> | null = null;
  return {
    stop(): Promise<RecordingResult> {
      if (!resultPromise) {
        resultPromise = Promise.all(
          [patient, doctor].map(async (recording) => {
            if (!recording) return null;
            if (recording.recorder.state !== 'inactive') recording.recorder.stop();
            return recording.stopped;
          }),
        ).then(([patientAudio, doctorAudio]) => ({
          patientAudio,
          doctorAudio,
          patientStartOffsetMs: patient ? patient.startedAt - origin : null,
          doctorStartOffsetMs: doctor ? doctor.startedAt - origin : null,
          patientError: patientAudio ? null : patientError || 'No patient audio was recorded.',
          doctorError: doctorAudio ? null : doctorError || 'No doctor audio was recorded.',
        }));
      }
      return resultPromise;
    },
    startedAt,
  };
}

export type ActiveCallRecordings = ReturnType<typeof startCallRecordings>;

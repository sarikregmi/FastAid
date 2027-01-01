function createRecording(stream) {
  const audioStream = new MediaStream(stream.getAudioTracks());
  const recorder = new MediaRecorder(audioStream);
  const chunks = [];
  const stopped = new Promise((resolve) => {
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) chunks.push(event.data);
    });
    recorder.addEventListener("stop", () => {
      const audio = new Blob(chunks, { type: recorder.mimeType });
      resolve({
        audio: audio.size ? audio : null,
        error: audio.size ? null : "No audio data was recorded.",
      });
    }, { once: true });
    recorder.addEventListener("error", () => {
      resolve({ audio: null, error: "Recording failed." });
    }, { once: true });
  });
  recorder.start();
  return { recorder, stopped, startedAt: performance.now() };
}

export function startCallRecordings({
  patientStream,
  doctorStream,
  consentConfirmed = false,
}) {
  if (!consentConfirmed) {
    throw new Error("Both people must agree before recording starts.");
  }
  const startedAt = Date.now();
  const recordings = {};
  const errors = {};
  for (const [label, stream] of [
    ["patient", patientStream],
    ["doctor", doctorStream],
  ]) {
    try {
      if (!stream || stream.getAudioTracks().length === 0) {
        throw new Error("Audio stream is not available.");
      }
      recordings[label] = createRecording(stream);
      errors[label] = null;
    } catch (error) {
      recordings[label] = null;
      errors[label] = error.message || "Recording could not start.";
    }
  }
  if (!recordings.patient && !recordings.doctor) {
    throw new Error("Neither recording could start. Check both audio streams.");
  }
  const recordingOrigin = Math.min(
    ...Object.values(recordings)
      .filter(Boolean)
      .map((recording) => recording.startedAt),
  );

  let stopPromise;
  return {
    stop() {
      if (!stopPromise) {
        stopPromise = Promise.all(
          ["patient", "doctor"].map(async (label) => {
            const recording = recordings[label];
            if (!recording) return null;
            if (recording.recorder.state !== "inactive") recording.recorder.stop();
            return recording.stopped;
          }),
        ).then(([patientResult, doctorResult]) => ({
          patientAudio: patientResult?.audio || null,
          doctorAudio: doctorResult?.audio || null,
          patientError: patientResult?.error || errors.patient,
          doctorError: doctorResult?.error || errors.doctor,
          patientStartOffsetMs: recordings.patient
            ? recordings.patient.startedAt - recordingOrigin
            : null,
          doctorStartOffsetMs: recordings.doctor
            ? recordings.doctor.startedAt - recordingOrigin
            : null,
          startedAt,
          stoppedAt: Date.now(),
        }));
      }
      return stopPromise;
    },
  };
}

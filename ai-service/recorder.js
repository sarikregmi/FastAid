function createRecording(stream) {
  const audioStream = new MediaStream(stream.getAudioTracks());
  const recorder = new MediaRecorder(audioStream);
  const chunks = [];
  const stopped = new Promise((resolve, reject) => {
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) chunks.push(event.data);
    });
    recorder.addEventListener("stop", () => {
      resolve(new Blob(chunks, { type: recorder.mimeType }));
    }, { once: true });
    recorder.addEventListener("error", (event) => {
      reject(event.error || new Error("Audio recording failed."));
    }, { once: true });
  });
  recorder.start();
  return { recorder, stopped };
}

export function startCallRecordings({
  patientStream,
  doctorStream,
  consentConfirmed = false,
}) {
  if (!consentConfirmed) {
    throw new Error("Both people must agree before recording starts.");
  }
  for (const [label, stream] of [
    ["patient", patientStream],
    ["doctor", doctorStream],
  ]) {
    if (!stream || stream.getAudioTracks().length === 0) {
      throw new Error(`The ${label} audio stream is not available.`);
    }
  }

  const startedAt = Date.now();
  const patient = createRecording(patientStream);
  let doctor;
  try {
    doctor = createRecording(doctorStream);
  } catch (error) {
    patient.recorder.stop();
    throw error;
  }

  let stopPromise;
  return {
    stop() {
      if (!stopPromise) {
        stopPromise = Promise.all(
          [patient, doctor].map(({ recorder, stopped }) => {
            if (recorder.state !== "inactive") recorder.stop();
            return stopped;
          }),
        ).then(([patientAudio, doctorAudio]) => ({
          patientAudio,
          doctorAudio,
          startedAt,
          stoppedAt: Date.now(),
        }));
      }
      return stopPromise;
    },
  };
}

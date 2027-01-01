import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { startCallRecordings, type RecordingResult } from './callRecorder';
import { startPeerCall, type PeerCallHandle } from './peerCall';

interface Props {
  roomId: string;
  callType: 'audio' | 'video';
  role: 'patient' | 'doctor';
  patientTicket?: string | null;
}

export interface VideoRoomHandle {
  finishRecording: () => Promise<RecordingResult | null>;
}

const VideoRoom = forwardRef<VideoRoomHandle, Props>(function VideoRoom(
  { roomId, callType, role, patientTicket },
  ref,
) {
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const peerCallRef = useRef<PeerCallHandle | null>(null);
  const recordingRef = useRef<ReturnType<typeof startCallRecordings> | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [status, setStatus] = useState(
    callType === 'audio'
      ? 'Requesting microphone access...'
      : 'Requesting microphone and camera access...',
  );
  const [muted, setMuted] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [switchingCamera, setSwitchingCamera] = useState(false);
  const [myConsent, setMyConsent] = useState(false);
  const [consent, setConsent] = useState({ patient: false, doctor: false });
  const [consentError, setConsentError] = useState('');
  const partnerRole = role === 'patient' ? 'doctor' : 'patient';

  useImperativeHandle(ref, () => ({
    async finishRecording() {
      const current = recordingRef.current;
      recordingRef.current = null;
      if (!current) return null;
      try {
        const response = await fetch(`/api/signal/${encodeURIComponent(roomId)}`);
        const state = await response.json();
        if (!response.ok || !state.consent?.patient || !state.consent?.doctor) {
          await current.stop();
          return null;
        }
      } catch {
        await current.stop();
        return null;
      }
      return current.stop();
    },
  }), [roomId]);

  useEffect(() => {
    let cancelled = false;
    let peerCall: PeerCallHandle | undefined;

    async function join() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus('Calls require HTTPS. Open FastAid using a secure address.');
        return;
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: callType === 'video',
        });
      } catch {
        setStatus('Microphone or camera access was blocked. Allow access and reload.');
        return;
      }

      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      if (stream.getVideoTracks()[0]?.getSettings().facingMode === 'environment') {
        setCameraFacing('environment');
      }
      setLocalStream(stream);
      if (localRef.current) localRef.current.srcObject = stream;
      peerCall = startPeerCall({
        roomId,
        role,
        localStream: stream,
        onStatus: setStatus,
        onConsentState: (nextConsent) => {
          setConsent(nextConsent);
          setMyConsent(nextConsent[role]);
        },
        onRemoteStream: (remote) => {
          setRemoteStream(remote);
          if (callType === 'audio' && remoteAudioRef.current) {
            remoteAudioRef.current.srcObject = remote;
          } else if (remoteVideoRef.current) {
            remoteVideoRef.current.srcObject = remote;
          }
        },
      });
      peerCallRef.current = peerCall;
    }

    void join();
    return () => {
      cancelled = true;
      peerCall?.stop();
      peerCallRef.current = null;
      const recording = recordingRef.current;
      recordingRef.current = null;
      if (recording) void recording.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, [roomId, callType, role]);

  useEffect(() => {
    if ((!consent.patient || !consent.doctor) && recordingRef.current) {
      const recording = recordingRef.current;
      recordingRef.current = null;
      void recording.stop();
      setStatus('Recording stopped because consent was withdrawn.');
      return;
    }
    if (
      role !== 'doctor' ||
      !consent.patient ||
      !consent.doctor ||
      !localStream ||
      !remoteStream ||
      recordingRef.current
    ) {
      return;
    }
    try {
      recordingRef.current = startCallRecordings(remoteStream, localStream);
      setStatus('Both people consented. Recording patient and doctor separately.');
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Recording could not start.');
    }
  }, [consent, localStream, remoteStream, role]);

  const updateConsent = async (value: boolean) => {
    setConsentError('');
    setMyConsent(value);
    if (!value) {
      setConsent((current) => ({ ...current, [role]: false }));
    }
    try {
      const token =
        localStorage.getItem('fastaid_token') ||
        sessionStorage.getItem('fastaid_token');
      const response = await fetch(`/api/signal/${encodeURIComponent(roomId)}/consent`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(role === 'doctor' && token ? { Authorization: `Bearer ${token}` } : {}),
          ...(role === 'patient' && patientTicket
            ? { 'X-Waiting-Ticket': patientTicket }
            : {}),
        },
        body: JSON.stringify({ role, consent: value }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not save recording consent.');
      }
      setConsent(data.consent);
    } catch (error) {
      setMyConsent(false);
      setConsent((current) => ({ ...current, [role]: false }));
      setConsentError(
        error instanceof Error ? error.message : 'Could not save recording consent.',
      );
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMuted(nextMuted);
  };

  const switchCamera = async () => {
    const stream = streamRef.current;
    if (!stream || switchingCamera) return;
    const nextFacing: 'user' | 'environment' =
      cameraFacing === 'user' ? 'environment' : 'user';
    let nextStream: MediaStream | null = null;
    let lastCameraError: unknown;
    setSwitchingCamera(true);
    try {
      const currentTrack = stream.getVideoTracks()[0];
      const currentSettings = currentTrack?.getSettings();
      const currentDeviceId = currentSettings?.deviceId;
      const previousFacing: 'user' | 'environment' =
        currentSettings?.facingMode === 'environment' ? 'environment' : cameraFacing;
      const installVideoTrack = async (track: MediaStreamTrack) => {
        const peerCall = peerCallRef.current;
        if (peerCall) {
          await peerCall.replaceVideoTrack(track);
        } else {
          stream.getVideoTracks().forEach((current) => {
            stream.removeTrack(current);
            current.stop();
          });
          stream.addTrack(track);
        }
        const previewStream = new MediaStream(stream.getTracks());
        if (localRef.current) localRef.current.srcObject = previewStream;
        setLocalStream(previewStream);
      };
      const requestCamera = async (
        video: MediaTrackConstraints,
        expectedFacing?: 'user' | 'environment',
      ) => {
        try {
          const candidate = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video,
          });
          const candidateTrack = candidate.getVideoTracks()[0];
          const settings = candidateTrack?.getSettings();
          const sameDevice =
            currentDeviceId &&
            settings?.deviceId &&
            settings.deviceId === currentDeviceId;
          const wrongFacing =
            expectedFacing &&
            settings?.facingMode &&
            settings.facingMode !== expectedFacing;
          if (!candidateTrack || sameDevice || wrongFacing) {
            candidate.getTracks().forEach((track) => track.stop());
            lastCameraError = new Error(
              'The browser did not select a different camera.',
            );
            return null;
          }
          return candidate;
        } catch (error) {
          lastCameraError = error;
          return null;
        }
      };

      stream.getVideoTracks().forEach((track) => {
        stream.removeTrack(track);
        track.stop();
      });

      nextStream = await requestCamera(
        { facingMode: { exact: nextFacing } },
        nextFacing,
      );
      if (!nextStream) {
        nextStream = await requestCamera(
          { facingMode: { ideal: nextFacing } },
          nextFacing,
        );
      }

      if (!nextStream) {
        let cameras: MediaDeviceInfo[] = [];
        try {
          cameras = (await navigator.mediaDevices.enumerateDevices())
            .filter((device) => device.kind === 'videoinput' && device.deviceId)
            .filter((device) => device.deviceId !== currentDeviceId);
        } catch (error) {
          lastCameraError = error;
        }
        const targetLabel = nextFacing === 'environment'
          ? /(back|rear|environment)/i
          : /(front|user|facetime)/i;
        const orderedCameras = [
          ...cameras.filter((device) => targetLabel.test(device.label)),
          ...cameras.filter((device) => !targetLabel.test(device.label)),
        ];
        for (const camera of orderedCameras) {
          nextStream = await requestCamera(
            { deviceId: { exact: camera.deviceId } },
            nextFacing,
          );
          if (nextStream) break;
        }
      }

      if (!nextStream) {
        const switchError =
          lastCameraError instanceof Error
            ? lastCameraError.message
            : 'No alternate camera is available.';
        const restoreConstraints: MediaTrackConstraints[] = currentDeviceId
          ? [
              { deviceId: { exact: currentDeviceId } },
              { facingMode: { ideal: previousFacing } },
            ]
          : [{ facingMode: { ideal: previousFacing } }];
        let restoreError: unknown;
        let restoredTrack: MediaStreamTrack | undefined;
        try {
          for (const video of restoreConstraints) {
            try {
              const restored = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video,
              });
              restoredTrack = restored.getVideoTracks()[0];
              if (!restoredTrack) {
                restored.getTracks().forEach((track) => track.stop());
                throw new Error('The previous camera did not provide a video track.');
              }
              break;
            } catch (error) {
              restoreError = error;
            }
          }
          if (!restoredTrack) throw restoreError;
          await installVideoTrack(restoredTrack);
        } catch (error) {
          const restoreMessage =
            error instanceof Error
              ? error.message
              : 'The previous camera could not be restored.';
          throw new Error(
            `${switchError} The previous camera could not be restored: ${restoreMessage}`,
          );
        }
        throw new Error(switchError);
      }
      const nextTrack = nextStream.getVideoTracks()[0];
      if (!nextTrack) throw new Error('The selected camera did not provide a video track.');
      await installVideoTrack(nextTrack);
      setCameraFacing(nextFacing);
      setStatus(nextFacing === 'environment' ? 'Back camera active.' : 'Front camera active.');
    } catch (error) {
      nextStream?.getTracks().forEach((track) => track.stop());
      setStatus(
        error instanceof Error
          ? `Could not switch camera: ${error.message}`
          : 'Could not switch camera.',
      );
    } finally {
      setSwitchingCamera(false);
    }
  };

  return (
    <div className="bg-[#0f172a] p-3 text-white">
      <p role="status" className="mb-2 text-sm">{status}</p>
      {callType === 'video' ? (
        <>
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="h-[55vh] w-full rounded-lg bg-black object-contain"
          />
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <video
              ref={localRef}
              autoPlay
              playsInline
              muted
              className="h-24 rounded-md bg-black"
            />
            <div className="flex flex-wrap gap-2">
              {role === 'patient' && (
                <button
                  type="button"
                  disabled={switchingCamera}
                  onClick={() => void switchCamera()}
                  className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-[#111827] disabled:opacity-60"
                >
                  {switchingCamera
                    ? 'Switching camera…'
                    : `Switch to ${cameraFacing === 'user' ? 'back' : 'front'} camera`}
                </button>
              )}
              <button
                type="button"
                onClick={toggleMute}
                className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-[#111827]"
              >
                {muted ? 'Unmute' : 'Mute'}
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          <audio ref={remoteAudioRef} autoPlay />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={toggleMute}
              className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-[#111827]"
            >
              {muted ? 'Unmute' : 'Mute'}
            </button>
          </div>
        </>
      )}
      <div className="mt-4 rounded-lg border border-white/20 p-3">
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            checked={myConsent}
            onChange={(event) => void updateConsent(event.target.checked)}
            className="mt-1"
          />
          <span>
            I agree to record this call for the doctor’s review and draft report.
            The other person must agree separately.
          </span>
        </label>
        <p className="mt-2 text-xs text-white/75">
          {consent[partnerRole]
            ? 'The other person has agreed.'
            : 'Waiting for the other person’s consent. Recording will not start yet.'}
        </p>
        {consentError && <p role="alert" className="mt-2 text-xs text-red-200">{consentError}</p>}
      </div>
    </div>
  );
});

export default VideoRoom;

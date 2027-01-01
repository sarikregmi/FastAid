import {
  ArrowLeft,
  Mic,
  MicOff,
  Phone,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

interface EmergencyCallPageProps {
  onBackHome: () => void;
  onOpenOpd: () => void;
}

type EmergencyStep = 'form' | 'choose' | 'calling' | 'ended';
type CallMode = 'video' | 'voice';

const ON_DUTY_DOCTOR = {
  name: 'Dr. Daniel Okafor',
  role: 'Emergency Physician · On Duty',
  hospital: 'City General Hospital · ER Desk',
  phoneDisplay: '+977 1-422-2911',
  phoneHref: 'tel:+97714222911',
};

function formatDuration(totalSeconds: number): string {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function EmergencyCallPage({ onBackHome, onOpenOpd }: EmergencyCallPageProps) {
  const [step, setStep] = useState<EmergencyStep>('form');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [errors, setErrors] = useState<{ fullName?: string; phoneNumber?: string }>({});
  const [caseId, setCaseId] = useState('');

  const [callMode, setCallMode] = useState<CallMode>('voice');
  const [callStatus, setCallStatus] = useState<'connecting' | 'connected'>('connecting');
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [lastDuration, setLastDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const connectTimerRef = useRef<number | null>(null);
  const durationTimerRef = useRef<number | null>(null);

  const stopMediaAndTimers = () => {
    if (connectTimerRef.current !== null) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
    if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopMediaAndTimers();
    };
  }, []);

  useEffect(() => {
    if (step === 'calling' && callMode === 'video' && localVideoRef.current && mediaStreamRef.current) {
      localVideoRef.current.srcObject = mediaStreamRef.current;
    }
  }, [step, callMode]);

  const startCall = async (mode: CallMode) => {
    stopMediaAndTimers();
    setCallMode(mode);
    setCallStatus('connecting');
    setDurationSeconds(0);
    setIsMuted(false);
    setIsCameraOff(false);
    setMediaNotice(null);
    setStep('calling');

    // Request camera/microphone when available so video/voice call preview is real
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: mode === 'video',
        });
        mediaStreamRef.current = stream;
        if (localVideoRef.current && mode === 'video') {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        setMediaNotice(
          mode === 'video'
            ? 'Camera or microphone access was not granted. You can still dial the ER desk directly by phone.'
            : 'Microphone access was not granted. Use the direct phone dial button below to speak with the doctor.'
        );
      }
    }

    connectTimerRef.current = window.setTimeout(() => {
      setCallStatus('connected');
      durationTimerRef.current = window.setInterval(() => {
        setDurationSeconds((prev) => prev + 1);
      }, 1000);
    }, 1400);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = !nextMuted;
      });
    }
  };

  const handleToggleCamera = () => {
    const nextOff = !isCameraOff;
    setIsCameraOff(nextOff);
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !nextOff;
      });
    }
  };

  const handleEndCall = () => {
    setLastDuration(durationSeconds);
    stopMediaAndTimers();
    setStep('ended');
  };

  const handleSubmitDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { fullName?: string; phoneNumber?: string } = {};

    if (fullName.trim().length < 2) {
      nextErrors.fullName = 'Please enter your full name.';
    }
    if (phoneNumber.replace(/\D/g, '').length < 7) {
      nextErrors.phoneNumber = 'Please enter a valid phone number.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setCaseId(`EMG-${Math.floor(100000 + Math.random() * 900000)}`);
    setStep('choose');
  };

  return (
    <main className="panel-reveal min-h-[calc(100vh-140px)] bg-[#eef0f3] py-14 sm:py-20">
      <div className="mx-auto max-w-[680px] px-6 lg:px-8">
        <button
          type="button"
          onClick={() => {
            stopMediaAndTimers();
            onBackHome();
          }}
          className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-[#525866] transition-colors hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>

        {/* STEP 1: Name & Phone Number ONLY */}
        {step === 'form' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 sm:p-10">
            <h1 className="text-[clamp(1.65rem,3vw,2.15rem)] leading-[1.15] font-semibold tracking-[-0.025em] text-[#111827]">
              Emergency doctor help
            </h1>
            <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-[#525866]">
              Enter your name and phone number. On the next screen, choose Video Call or Voice Call
              to connect straight with an on-duty doctor.
            </p>

            <form onSubmit={handleSubmitDetails} noValidate className="mt-8 space-y-5">
              <div>
                <label
                  htmlFor="emgCallName"
                  className="mb-1.5 block text-sm font-medium text-[#111827]"
                >
                  Full name
                </label>
                <input
                  id="emgCallName"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  placeholder="Enter your full name"
                  className={`min-h-[48px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#98a2b3] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#b91c1c] ${
                    errors.fullName ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                  }`}
                />
                {errors.fullName && (
                  <p role="alert" className="mt-1.5 text-xs text-[#b91c1c]">
                    {errors.fullName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="emgCallPhone"
                  className="mb-1.5 block text-sm font-medium text-[#111827]"
                >
                  Phone number
                </label>
                <input
                  id="emgCallPhone"
                  type="tel"
                  autoComplete="tel"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    if (errors.phoneNumber) {
                      setErrors((prev) => ({ ...prev, phoneNumber: undefined }));
                    }
                  }}
                  placeholder="+977 9800000000"
                  className={`min-h-[48px] w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#98a2b3] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#b91c1c] ${
                    errors.phoneNumber ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                  }`}
                />
                {errors.phoneNumber && (
                  <p role="alert" className="mt-1.5 text-xs text-[#b91c1c]">
                    {errors.phoneNumber}
                  </p>
                )}
              </div>

              <button
                type="submit"
                className="mt-2 inline-flex min-h-[50px] w-full items-center justify-center rounded-lg bg-[#b91c1c] px-6 py-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#991b1b]"
              >
                Continue to Contact Doctor
              </button>
            </form>

            <p className="mt-6 border-t border-[#e4e7ec] pt-5 text-xs leading-relaxed text-[#525866]">
              For immediate life-threatening emergencies, dial local emergency services (102 / 112)
              right away.
            </p>
          </section>
        )}

        {/* STEP 2: Choose Video Call or Voice Call */}
        {step === 'choose' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 sm:p-10">
            <p className="text-xs font-medium text-[#525866] tabular-nums">
              {fullName.trim()} · {phoneNumber.trim()} · {caseId}
            </p>
            <h1 className="mt-2 text-[clamp(1.65rem,3vw,2.15rem)] leading-[1.15] font-semibold tracking-[-0.025em] text-[#111827]">
              How would you like to contact the doctor?
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              {ON_DUTY_DOCTOR.name} · {ON_DUTY_DOCTOR.hospital}
            </p>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => startCall('video')}
                className="group flex flex-col justify-between rounded-xl border border-[#d0d5dd] bg-[#fafbfc] p-6 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#b91c1c] hover:bg-[#fef2f2]"
              >
                <Video className="h-6 w-6 text-[#b91c1c]" />
                <div className="mt-6">
                  <span className="block text-base font-semibold text-[#111827] group-hover:text-[#991b1b]">
                    Video Call
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-[#525866]">
                    Start a live video consultation so the doctor can assess visibly.
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => startCall('voice')}
                className="group flex flex-col justify-between rounded-xl border border-[#d0d5dd] bg-[#fafbfc] p-6 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#0f766e] hover:bg-[#f0fdfa]"
              >
                <PhoneCall className="h-6 w-6 text-[#0f766e]" />
                <div className="mt-6">
                  <span className="block text-base font-semibold text-[#111827] group-hover:text-[#115e59]">
                    Voice Call
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-[#525866]">
                    Speak immediately over audio or dial the ER desk phone directly.
                  </span>
                </div>
              </button>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#e4e7ec] pt-5 text-sm">
              <a
                href={ON_DUTY_DOCTOR.phoneHref}
                className="inline-flex items-center gap-2 font-semibold text-[#b91c1c] hover:underline"
              >
                <Phone className="h-4 w-4" />
                Dial {ON_DUTY_DOCTOR.phoneDisplay}
              </a>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="text-xs font-medium text-[#525866] hover:text-[#111827]"
              >
                Edit details
              </button>
            </div>
          </section>
        )}

        {/* STEP 3: Connecting / Connected Call Stage */}
        {step === 'calling' && (
          <section className="overflow-hidden rounded-2xl border border-[#d0d5dd] bg-white">
            <div className="bg-[#111827] p-7 text-white sm:p-10">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-[#cbd5e1] tabular-nums">
                    {callMode === 'video' ? 'Video Call' : 'Voice Call'} · {caseId}
                  </p>
                  <h1 className="mt-2 text-2xl font-semibold tracking-tight">
                    {ON_DUTY_DOCTOR.name}
                  </h1>
                  <p className="mt-1 text-sm text-[#cbd5e1]">{ON_DUTY_DOCTOR.hospital}</p>
                </div>

                <div className="text-right">
                  <span className="block text-xs text-[#cbd5e1]">
                    {callStatus === 'connecting' ? 'Connecting...' : 'Connected'}
                  </span>
                  <strong className="mt-1 block font-mono text-lg font-semibold tabular-nums">
                    {callStatus === 'connecting' ? '00:00' : formatDuration(durationSeconds)}
                  </strong>
                </div>
              </div>

              {callMode === 'video' && (
                <div className="mt-7 overflow-hidden rounded-xl bg-[#1f2937]">
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`aspect-[16/9] w-full object-cover ${isCameraOff ? 'hidden' : 'block'}`}
                  />
                  {isCameraOff && (
                    <div className="flex aspect-[16/9] w-full items-center justify-center text-sm text-[#cbd5e1]">
                      Camera paused
                    </div>
                  )}
                </div>
              )}

              {mediaNotice && (
                <p className="mt-5 rounded-lg bg-white/10 px-4 py-3 text-xs leading-relaxed text-[#e2e8f0]">
                  {mediaNotice}
                </p>
              )}

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white/12 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
                >
                  {isMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {isMuted ? 'Unmute' : 'Mute'}
                </button>

                {callMode === 'video' ? (
                  <button
                    type="button"
                    onClick={handleToggleCamera}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white/12 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
                  >
                    {isCameraOff ? <VideoOff className="h-4 w-4" /> : <Video className="h-4 w-4" />}
                    {isCameraOff ? 'Camera On' : 'Camera Off'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => startCall('video')}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white/12 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
                  >
                    <Video className="h-4 w-4" />
                    Switch to Video
                  </button>
                )}

                <a
                  href={ON_DUTY_DOCTOR.phoneHref}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white/12 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/20"
                >
                  <Phone className="h-4 w-4" />
                  Dial Phone
                </a>

                <button
                  type="button"
                  onClick={handleEndCall}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#b91c1c] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#991b1b]"
                >
                  <PhoneOff className="h-4 w-4" />
                  End Call
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-7 py-4 text-xs text-[#525866] sm:px-10">
              <span>Patient: {fullName.trim()}</span>
              <span className="font-mono tabular-nums">{phoneNumber.trim()}</span>
            </div>
          </section>
        )}

        {/* STEP 4: Call Ended Summary */}
        {step === 'ended' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 sm:p-10">
            <p className="text-xs font-medium text-[#525866] tabular-nums">
              Call ended · {formatDuration(lastDuration)} · {caseId}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#111827]">
              Session completed
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              If you need to speak with {ON_DUTY_DOCTOR.name} again or visit the hospital in person,
              you can reconnect below.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => startCall(callMode)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#b91c1c] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#991b1b]"
              >
                <PhoneCall className="h-4 w-4" />
                Call Again
              </button>
              <button
                type="button"
                onClick={onOpenOpd}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#d0d5dd] bg-white px-5 py-2.5 text-sm font-semibold text-[#111827] transition-colors hover:border-[#98a2b3]"
              >
                Book Priority OPD
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-[#525866] hover:text-[#111827]"
              >
                Back to Home
              </button>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

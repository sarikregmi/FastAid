import { ArrowLeft, Clock, PhoneCall, Video, XCircle } from 'lucide-react';
import React, { useEffect, useState } from 'react';

interface EmergencyCallPageProps {
  onBackHome: () => void;
  onOpenOpd: () => void;
}

type EmergencyStep = 'form' | 'choose' | 'waiting' | 'calling' | 'ended';
type CallType = 'audio' | 'video';

interface AcceptedCall {
  call_id: number;
  room_id: string;
  room_url: string;
  call_type: CallType;
  doctor_name: string;
}

const API = `${window.location.protocol}//${window.location.hostname}:5000/api`;

export function EmergencyCallPage({
  onBackHome,
  onOpenOpd,
}: EmergencyCallPageProps) {
  const [step, setStep] = useState<EmergencyStep>('form');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [formError, setFormError] = useState('');
  const [requestError, setRequestError] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [ticket, setTicket] = useState<string | null>(null);
  const [position, setPosition] = useState<number | null>(null);
  const [acceptedCall, setAcceptedCall] = useState<AcceptedCall | null>(null);

  useEffect(() => {
    if (!ticket || (step !== 'waiting' && step !== 'calling')) return;

    let active = true;
    let inFlight = false;
    const pollStatus = async () => {
      if (inFlight) return;
      inFlight = true;

      try {
        const response = await fetch(`${API}/waiting-room/status`, {
          headers: { 'X-Waiting-Ticket': ticket },
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Could not check the waiting list.');
        }
        if (!active) return;

        if (data.status === 'WAITING') setPosition(data.position);
        if (data.status === 'ACCEPTED' && data.call && step === 'waiting') {
          setAcceptedCall(data.call);
          setStep('calling');
        }
        if (data.status === 'COMPLETED') setStep('ended');
      } catch (error) {
        if (active) {
          setRequestError(
            error instanceof Error ? error.message : 'Could not check the waiting list.'
          );
        }
      } finally {
        inFlight = false;
      }
    };

    void pollStatus();
    const interval = window.setInterval(() => void pollStatus(), 3000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [step, ticket]);

  const handleSubmitDetails = (event: React.FormEvent) => {
    event.preventDefault();
    if (patientName.trim().length < 2) {
      setFormError('Please enter your full name.');
      return;
    }
    if (patientPhone.replace(/\D/g, '').length < 7) {
      setFormError('Please enter a valid phone number.');
      return;
    }
    setFormError('');
    setStep('choose');
  };

  const requestCall = async (callType: CallType) => {
    setRequesting(true);
    setRequestError('');
    try {
      const response = await fetch(`${API}/waiting-room/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_name: patientName.trim(),
          patient_phone: patientPhone.trim(),
          call_type: callType,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not join the waiting list.');
      }
      setTicket(data.ticket);
      setPosition(1);
      setStep('waiting');
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : 'Could not join the waiting list.'
      );
    } finally {
      setRequesting(false);
    }
  };

  const cancelRequest = async (goHome = false) => {
    if (!ticket) {
      if (goHome) onBackHome();
      else setStep('choose');
      return;
    }
    try {
      const response = await fetch(`${API}/waiting-room/status/cancel`, {
        method: 'POST',
        headers: { 'X-Waiting-Ticket': ticket },
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not cancel this request.');
      }
      setTicket(null);
      if (goHome) onBackHome();
      else setStep('choose');
      setRequestError('');
    } catch (error) {
      setRequestError(
        error instanceof Error ? error.message : 'Could not cancel this request.'
      );
    }
  };

  const backToHome = () => {
    if (step === 'waiting') {
      void cancelRequest(true);
      return;
    }
    onBackHome();
  };

  return (
    <main className="panel-reveal min-h-[calc(100vh-140px)] bg-[#eef0f3] py-14 sm:py-20">
      <div className="mx-auto max-w-[680px] px-6 lg:px-8">
        <button
          type="button"
          onClick={backToHome}
          className="mb-8 inline-flex items-center gap-1.5 text-sm font-medium text-[#525866] transition-colors hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          {step === 'waiting' ? 'Cancel and go home' : 'Back to Home'}
        </button>

        {step === 'form' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 sm:p-10">
            <h1 className="text-[clamp(1.65rem,3vw,2.15rem)] leading-[1.15] font-semibold tracking-[-0.025em] text-[#111827]">
              Request emergency doctor help
            </h1>
            <p className="mt-3 max-w-[46ch] text-sm leading-relaxed text-[#525866]">
              Add your contact details. You will wait until a doctor volunteers to take your call.
            </p>

            <form onSubmit={handleSubmitDetails} noValidate className="mt-8 space-y-5">
              <div>
                <label htmlFor="emergencyName" className="mb-1.5 block text-sm font-medium">
                  Full name
                </label>
                <input
                  id="emergencyName"
                  type="text"
                  autoComplete="name"
                  value={patientName}
                  onChange={(event) => setPatientName(event.target.value)}
                  placeholder="Enter your full name"
                  className="min-h-[48px] w-full rounded-lg border border-[#d0d5dd] bg-white px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-[#b91c1c]"
                />
              </div>
              <div>
                <label htmlFor="emergencyPhone" className="mb-1.5 block text-sm font-medium">
                  Phone number
                </label>
                <input
                  id="emergencyPhone"
                  type="tel"
                  autoComplete="tel"
                  value={patientPhone}
                  onChange={(event) => setPatientPhone(event.target.value)}
                  placeholder="+977 9800000000"
                  className="min-h-[48px] w-full rounded-lg border border-[#d0d5dd] bg-white px-3.5 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-[#b91c1c]"
                />
              </div>
              {formError && <p role="alert" className="text-sm text-[#b91c1c]">{formError}</p>}
              <button
                type="submit"
                className="inline-flex min-h-[50px] w-full items-center justify-center rounded-lg bg-[#b91c1c] px-6 py-3 text-sm font-semibold text-white hover:bg-[#991b1b]"
              >
                Continue
              </button>
            </form>

            <p className="mt-6 border-t border-[#e4e7ec] pt-5 text-xs leading-relaxed text-[#525866]">
              For immediate life-threatening emergencies, dial local emergency services (102 / 112)
              right away.
            </p>
          </section>
        )}

        {step === 'choose' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 sm:p-10">
            <p className="text-xs font-medium text-[#525866]">
              {patientName.trim()} · {patientPhone.trim()}
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-[#111827]">
              Choose how you would like to talk
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              Your request goes into the doctor queue. The call starts only after a doctor volunteers.
            </p>
            {requestError && <p role="alert" className="mt-4 text-sm text-[#b91c1c]">{requestError}</p>}
            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <button
                type="button"
                disabled={requesting}
                onClick={() => void requestCall('video')}
                className="group rounded-xl border border-[#d0d5dd] bg-[#fafbfc] p-6 text-left hover:border-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
              >
                <Video className="h-6 w-6 text-[#b91c1c]" />
                <span className="mt-6 block font-semibold text-[#111827]">Video call</span>
                <span className="mt-1 block text-xs text-[#525866]">
                  Join the waiting list for a video consultation.
                </span>
              </button>
              <button
                type="button"
                disabled={requesting}
                onClick={() => void requestCall('audio')}
                className="group rounded-xl border border-[#d0d5dd] bg-[#fafbfc] p-6 text-left hover:border-[#0f766e] hover:bg-[#f0fdfa] disabled:opacity-50"
              >
                <PhoneCall className="h-6 w-6 text-[#0f766e]" />
                <span className="mt-6 block font-semibold text-[#111827]">Voice call</span>
                <span className="mt-1 block text-xs text-[#525866]">
                  Join the waiting list for an audio consultation.
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setStep('form')}
              className="mt-6 text-xs font-medium text-[#525866] hover:text-[#111827]"
            >
              Edit details
            </button>
          </section>
        )}

        {step === 'waiting' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 text-center sm:p-10" aria-live="polite">
            <Clock className="mx-auto h-10 w-10 animate-pulse text-[#0f766e]" />
            <h1 className="mt-5 text-2xl font-semibold text-[#111827]">
              Waiting for a doctor
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#525866]">
              Your request is in the waiting list. A doctor will press “I will volunteer” before the
              call starts. Keep this page open.
            </p>
            {position !== null && (
              <p className="mt-5 font-semibold text-[#0f766e]">
                Queue position: {position}
              </p>
            )}
            {requestError && <p role="alert" className="mt-4 text-sm text-[#b91c1c]">{requestError}</p>}
            <button
              type="button"
              onClick={() => void cancelRequest()}
              className="mt-7 inline-flex items-center gap-2 rounded-lg border border-[#d0d5dd] px-4 py-2.5 text-sm font-medium text-[#525866] hover:bg-gray-50"
            >
              <XCircle className="h-4 w-4" />
              Cancel request
            </button>
          </section>
        )}

        {step === 'calling' && acceptedCall && (
          <section className="overflow-hidden rounded-2xl border border-[#d0d5dd] bg-white">
            <div className="p-6 sm:p-8">
              <p className="text-xs font-medium text-[#525866]">
                {acceptedCall.call_type === 'video' ? 'Video call' : 'Voice call'}
              </p>
              <h1 className="mt-2 text-2xl font-semibold text-[#111827]">
                {acceptedCall.doctor_name} volunteered
              </h1>
              <p className="mt-2 text-sm text-[#525866]">
                Joining the call now. Use the meeting controls to manage your microphone and camera.
              </p>
            </div>
            <div className="px-6 pb-2 sm:px-8">
              <div className="rounded-xl border border-[#d0d5dd] bg-[#f8fafc] px-6 py-12 text-center">
                <p className="mx-auto max-w-xl text-sm leading-relaxed text-[#525866]">
                  Open the meeting in a new tab to avoid browser restrictions on
                  embedded rooms. If the room also fails there, the public Jitsi
                  service may be unavailable.
                </p>
                <a
                  href={acceptedCall.room_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-flex rounded-lg bg-[#0f766e] px-5 py-3 text-sm font-semibold text-white hover:bg-[#115e59]"
                >
                  Open meeting in a new tab
                </a>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-5">
              <button
                type="button"
                onClick={() => setStep('ended')}
                className="rounded-lg bg-[#b91c1c] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#991b1b]"
              >
                Leave call
              </button>
            </div>
          </section>
        )}

        {step === 'ended' && (
          <section className="rounded-2xl border border-[#d0d5dd] bg-white p-7 sm:p-10">
            <h1 className="text-2xl font-semibold text-[#111827]">Call ended</h1>
            <p className="mt-3 text-sm text-[#525866]">
              You can request another call or book a priority OPD visit.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setAcceptedCall(null);
                  setTicket(null);
                  setStep('choose');
                }}
                className="rounded-lg bg-[#b91c1c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#991b1b]"
              >
                Request another call
              </button>
              <button
                type="button"
                onClick={onOpenOpd}
                className="rounded-lg border border-[#d0d5dd] px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-gray-50"
              >
                Book priority OPD
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="px-4 py-2.5 text-sm font-medium text-[#525866] hover:text-[#111827]"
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

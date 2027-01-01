
import React, { useEffect, useRef, useState } from 'react';
import { Phone, Video, PhoneOff, LogOut, Clock } from 'lucide-react';
import CallReportReview from './CallReportReview';
import { AMBULANCE_PROVIDERS } from '../data/ambulanceProviders';
import type { RecordingResult } from './callRecorder';
import VideoRoom, { type VideoRoomHandle } from './VideoRoom';

const API = '/api';

interface CallRecord {
  id: number;
  patient_name: string | null;
  room_id: string;
  call_type: string;
  status: string;
  created_at: string | null;
  report_status: string;
}

interface ActiveCall {
  id: number;
  room_url: string;
  room_id: string;
  call_type: 'audio' | 'video';
  patient_name?: string;
  patient_details?: string;
  description?: string;
}

interface WaitingCall {
  id: number;
  patient_name: string;
  description?: string;
  call_type: 'audio' | 'video';
  created_at: string;
  position: number;
}

interface EmergencyCase {
  id: number;
  patient_name: string | null;
  patient_phone: string | null;
  location: string | null;
  condition: string;
  critical: boolean;
  status: string;
  ambulance_status: string;
  hospital_name: string | null;
  hospital_status: string;
  created_at: string;
}

interface AmbulanceRequest {
  id: string;
  patientName: string;
  phone: string;
  location: string;
  providerName: string;
  providerPhone: string;
  status: string;
  createdAt: string;
}

interface OpdBooking {
  tokenId: string;
  queueNumber: number | null;
  priority: 'normal' | 'emergency';
  status: 'confirmed' | 'rescheduled' | 'cancelled';
  doctorName: string;
  department: string;
  hospital: string;
  room: string;
  appointmentDate: string;
  visitType: 'new' | 'follow_up';
  patientName: string;
  age: string;
  gender: string;
  phone: string;
  email: string;
  location?: string;
  ambulanceProvider?: string;
  ambulancePhone?: string;
  bedRequested?: boolean;
  bedStatus?: 'NOT_REQUESTED' | 'REQUESTED' | 'CONFIRMED' | 'DECLINED';
  symptoms: string;
  createdAt: string;
}

interface Props {
  onLogout: () => void;
}

interface CallReview {
  callId: number;
  recording: RecordingResult | null;
  existingReport?: boolean;
  patientName?: string;
  description?: string;
}

export default function ConsultationDashboard({ onLogout }: Props) {
  const [patientName, setPatientName] = useState('');
  const [patientDescription, setPatientDescription] = useState('');
  const [patientDetails, setPatientDetails] = useState('');
  const [opdBookings, setOpdBookings] = useState<OpdBooking[]>([]);
  const [emergencyCases, setEmergencyCases] = useState<EmergencyCase[]>([]);
  const [hospitalAlerts, setHospitalAlerts] = useState<EmergencyCase[]>([]);
  const [ambulanceRequests, setAmbulanceRequests] = useState<AmbulanceRequest[]>([]);
  const [bedRequests, setBedRequests] = useState<OpdBooking[]>([]);
  const [selectedOpdBookingId, setSelectedOpdBookingId] = useState('');
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);
  const [history, setHistory] = useState<CallRecord[]>([]);
  const [waitingCalls, setWaitingCalls] = useState<WaitingCall[]>([]);
  const [loading, setLoading] = useState(false);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [waitingError, setWaitingError] = useState('');
  const [callReview, setCallReview] = useState<CallReview | null>(null);
  const videoRoomRef = useRef<VideoRoomHandle>(null);

  const token =
    localStorage.getItem('fastaid_token') ||
    sessionStorage.getItem('fastaid_token');

  const userData =
    localStorage.getItem('fastaid_user') ||
    sessionStorage.getItem('fastaid_user');

  const user = userData ? JSON.parse(userData) : null;

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const loadOpdBookings = () => {
    try {
      const stored = JSON.parse(
        localStorage.getItem('fastaid_opd_bookings_v1') || '[]'
      );
      setOpdBookings(Array.isArray(stored) ? stored : []);
      setBedRequests(
        Array.isArray(stored)
          ? stored.filter(
              (booking: OpdBooking) =>
                booking.priority === 'emergency' && booking.bedRequested
            )
          : []
      );
    } catch {
      setOpdBookings([]);
    }
  };

  const updateBedRequest = (tokenId: string, bedStatus: 'CONFIRMED' | 'DECLINED') => {
    try {
      const stored = JSON.parse(
        localStorage.getItem('fastaid_opd_bookings_v1') || '[]'
      );
      if (!Array.isArray(stored)) return;
      const updated = stored.map((booking: OpdBooking) =>
        booking.tokenId === tokenId ? { ...booking, bedStatus } : booking
      );
      localStorage.setItem('fastaid_opd_bookings_v1', JSON.stringify(updated));
      loadOpdBookings();
    } catch {
      setWaitingError('Could not update the bed request.');
    }
  };

  const loadAmbulanceRequests = () => {
    if (user?.role !== 'dispatcher') return;
    try {
      const stored = JSON.parse(
        localStorage.getItem('fastaid_ambulance_requests_v1') || '[]'
      );
      setAmbulanceRequests(Array.isArray(stored) ? stored : []);
    } catch {
      setAmbulanceRequests([]);
    }
  };

  const updateAmbulanceRequest = (id: string, providerName: string, providerPhone: string) => {
    setAmbulanceRequests((current) => {
      const updated = current.map((request) =>
        request.id === id
          ? { ...request, providerName, providerPhone, status: 'DISPATCH_ASSIGNED' }
          : request
      );
      localStorage.setItem('fastaid_ambulance_requests_v1', JSON.stringify(updated));
      return updated;
    });
  };

  const loadHistory = async () => {
    try {
      const response = await fetch(`${API}/calls/history`, {
        headers,
      });

      if (!response.ok) throw new Error('Could not load call history.');

      const data = await response.json();
      setHistory(data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadEmergencyCases = async () => {
    if (user?.role !== 'dispatcher') return;
    try {
      const response = await fetch(`${API}/emergencies/`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load emergency cases.');
      setEmergencyCases(Array.isArray(data.emergencies) ? data.emergencies : []);
    } catch (err) {
      console.error(err);
    }
  };

  const updateAmbulanceStatus = async (caseId: number, status: string) => {
    try {
      const response = await fetch(`${API}/emergencies/${caseId}/ambulance`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not update ambulance status.');
      await loadEmergencyCases();
    } catch (err) {
      setWaitingError(err instanceof Error ? err.message : 'Could not update ambulance status.');
    }
  };

  const loadHospitalAlerts = async () => {
    if (user?.role !== 'hospital_staff') return;
    try {
      const response = await fetch(`${API}/emergencies/hospital-alerts`, { headers });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load hospital alerts.');
      setHospitalAlerts(Array.isArray(data.alerts) ? data.alerts : []);
    } catch (err) {
      setWaitingError(err instanceof Error ? err.message : 'Could not load hospital alerts.');
    }
  };

  const respondToHospitalAlert = async (caseId: number, accepted: boolean) => {
    try {
      const response = await fetch(`${API}/emergencies/${caseId}/hospital-response`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          accepted,
          room: accepted ? 'Emergency Receiving Bay' : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not respond to the alert.');
      await loadHospitalAlerts();
    } catch (err) {
      setWaitingError(err instanceof Error ? err.message : 'Could not respond to the alert.');
    }
  };

  const loadWaitingCalls = async () => {
    if (user?.role !== 'doctor') return;
    try {
      const response = await fetch(`${API}/waiting-room/`, { headers });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not load the waiting list.');
      }
      setWaitingCalls(data.waiting);
      setWaitingError('');
    } catch (err) {
      setWaitingError(
        err instanceof Error ? err.message : 'Could not load the waiting list.'
      );
    }
  };

  useEffect(() => {
    loadHistory();
    void loadWaitingCalls();
    void loadEmergencyCases();
    void loadHospitalAlerts();
    loadAmbulanceRequests();
    loadOpdBookings();
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'fastaid_opd_bookings_v1') loadOpdBookings();
    };
    window.addEventListener('storage', handleStorage);
    const interval = window.setInterval(() => void loadWaitingCalls(), 5000);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(interval);
    };
  }, []);

  const startCall = async (type: 'audio' | 'video') => {
    setError('');
    setLoading(true);

    try {
      const response = await fetch(`${API}/calls/create`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          call_type: type,
          patient_name: patientName.trim() || 'Patient',
          patient_details: patientDetails,
          description: patientDescription.trim() || 'Not confirmed',
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Unable to start call.');
      }

      setActiveCall({
        id: data.call_id,
        room_url: data.room_url,
        room_id: data.room_id,
        call_type: type,
        patient_name: patientName.trim() || 'Patient',
        patient_details: patientDetails,
        description: patientDescription.trim() || 'Not confirmed',
      });

      await loadHistory();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Call failed.');
    } finally {
      setLoading(false);
    }
  };

  const endCall = async () => {
    if (!activeCall) return;
    const finishedRecording = await videoRoomRef.current?.finishRecording();

    try {
      await fetch(`${API}/calls/${activeCall.id}/end`, {
        method: 'POST',
        headers,
      });
    } catch (err) {
      console.error(err);
    }

    setCallReview({
      callId: activeCall.id,
      recording: finishedRecording || null,
      patientName: activeCall.patient_name,
      description: activeCall.description,
    });
    setActiveCall(null);
    await loadHistory();
  };

  const selectOpdBooking = (booking: OpdBooking) => {
    setSelectedOpdBookingId(booking.tokenId);
    setPatientName(booking.patientName);
    setPatientDetails(
      [
        `Age: ${booking.age || 'Not confirmed'}`,
        `Gender: ${booking.gender || 'Not confirmed'}`,
        `Phone: ${booking.phone || 'Not confirmed'}`,
        `Token: ${booking.tokenId}`,
      ].join(' · ')
    );
    setPatientDescription(booking.symptoms);
  };

  const volunteerForCall = async (waitingCallId: number) => {
    setAcceptingId(waitingCallId);
    setWaitingError('');
    try {
      const response = await fetch(
        `${API}/waiting-room/${waitingCallId}/volunteer`,
        {
          method: 'POST',
          headers,
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not accept this call.');
      }
      setActiveCall({
        id: data.call.call_id,
        room_url: data.call.room_url,
        room_id: data.call.room_id,
        call_type: data.call.call_type,
        patient_name: data.call.patient_name,
        description: data.call.description,
      });
      await loadWaitingCalls();
      await loadHistory();
    } catch (err) {
      setWaitingError(
        err instanceof Error ? err.message : 'Could not accept this call.'
      );
      await loadWaitingCalls();
    } finally {
      setAcceptingId(null);
    }
  };

  const logout = () => {
    localStorage.removeItem('fastaid_token');
    localStorage.removeItem('fastaid_user');
    sessionStorage.removeItem('fastaid_token');
    sessionStorage.removeItem('fastaid_user');
    onLogout();
  };

  if (callReview) {
    return (
      <CallReportReview
        callId={callReview.callId}
        doctorName={user?.full_name || 'Doctor'}
        recording={callReview.recording}
        existingReport={callReview.existingReport}
        patientName={callReview.patientName}
        description={callReview.description}
        onDone={() => setCallReview(null)}
      />
    );
  }

  if (activeCall) {
    return (
      <div className="min-h-screen bg-[#f6f7f8] p-4 sm:p-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#111827]">
                {activeCall.call_type === 'audio' ? 'Audio consultation' : 'Video consultation'}
              </h1>
              <p className="text-sm text-[#64748b]">
                Room: {activeCall.room_id}
              </p>
            </div>

            <button
              onClick={() => void endCall()}
              className="flex items-center gap-2 rounded-md bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700"
            >
              <PhoneOff size={17} />
              End consultation
            </button>
          </div>

          {(activeCall.patient_name || activeCall.description) && (
            <section className="mb-5 rounded-xl border border-[#e2e8f0] bg-white p-4">
              <h2 className="text-sm font-semibold">Patient details</h2>
              {activeCall.patient_name && (
                <p className="mt-1 text-sm">
                  <span className="font-medium">Name:</span> {activeCall.patient_name}
                </p>
              )}
              {activeCall.patient_details && (
                <p className="mt-1 text-sm">
                  <span className="font-medium">Details:</span>{' '}
                  {activeCall.patient_details}
                </p>
              )}
              {activeCall.description && activeCall.description !== 'Not confirmed' && (
                <p className="mt-1 text-sm">
                  <span className="font-medium">Description:</span> {activeCall.description}
                </p>
              )}
            </section>
          )}

          {user?.role === 'hospital_staff' && (
            <section className="mb-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold">Bed requests</h3>
              {bedRequests.length === 0 ? (
                <p className="mt-3 text-sm text-[#64748b]">No bed requests are waiting.</p>
              ) : (
                <div className="mt-4 divide-y divide-[#e2e8f0]">
                  {bedRequests.map((booking) => (
                    <div key={booking.tokenId} className="flex flex-wrap items-start justify-between gap-4 py-4">
                      <div>
                        <p className="font-semibold">{booking.patientName}</p>
                        <p className="mt-1 text-sm text-[#475569]">
                          <span className="font-medium">Location:</span>{' '}
                          {booking.location || 'Not confirmed'}
                        </p>
                        <p className="mt-1 text-xs text-[#64748b]">
                          Token: {booking.tokenId} · Bed status: {booking.bedStatus}
                        </p>
                      </div>
                      {booking.bedStatus === 'REQUESTED' && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => updateBedRequest(booking.tokenId, 'CONFIRMED')}
                            className="rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white"
                          >
                            Confirm bed
                          </button>
                          <button
                            type="button"
                            onClick={() => updateBedRequest(booking.tokenId, 'DECLINED')}
                            className="rounded-md border border-[#d0d5dd] px-4 py-2 text-sm font-semibold"
                          >
                            Decline
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <div className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white">
            <VideoRoom
              ref={videoRoomRef}
              key={activeCall.room_id}
              roomId={activeCall.room_id}
              callType={activeCall.call_type}
              role="doctor"
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f6f7f8] text-[#111827]">
      <header className="border-b border-[#e4e7ec] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-xl font-bold">FastAid</h1>
            <p className="text-sm text-[#64748b]">Clinical consultation portal</p>
          </div>

          <button
            onClick={logout}
            className="flex items-center gap-2 rounded-md border border-[#d0d5dd] px-4 py-2 text-sm hover:bg-gray-50"
          >
            <LogOut size={16} />
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <h2 className="text-2xl font-bold">
            Welcome, {user?.full_name || 'Doctor'}
          </h2>
          <p className="mt-1 text-sm text-[#64748b]">
            Start an audio or video consultation.
          </p>
        </div>

        {user?.role === 'hospital_staff' && (
          <section className="mb-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Hospital emergency alerts</h3>
                <p className="mt-1 text-sm text-[#64748b]">
                  Accept or decline emergency patients sent to your hospital.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadHospitalAlerts()}
                className="text-sm font-medium text-[#0f766e] hover:underline"
              >
                Refresh
              </button>
            </div>
            {waitingError && (
              <p role="alert" className="mb-3 text-sm text-red-600">{waitingError}</p>
            )}
            {hospitalAlerts.length === 0 ? (
              <p className="text-sm text-[#64748b]">No pending hospital alerts.</p>
            ) : (
              <div className="divide-y divide-[#e2e8f0]">
                {hospitalAlerts.map((alert) => (
                  <div key={alert.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div>
                      <p className="font-semibold">{alert.patient_name || 'Patient not named'}</p>
                      <p className="mt-1 text-sm text-[#475569]">
                        <span className="font-medium">Location:</span>{' '}
                        {alert.location || 'Not confirmed'}
                      </p>
                      <p className="mt-1 text-sm text-[#475569]">
                        <span className="font-medium">Condition:</span> {alert.condition}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void respondToHospitalAlert(alert.id, true)}
                        className="rounded-md bg-[#0f766e] px-4 py-2 text-sm font-semibold text-white"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => void respondToHospitalAlert(alert.id, false)}
                        className="rounded-md border border-[#d0d5dd] px-4 py-2 text-sm font-semibold"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {user?.role === 'dispatcher' && (
          <section className="mb-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Ambulance bookings</h3>
                <p className="mt-1 text-sm text-[#64748b]">
                  Patient phone number and location are sent to the dispatcher.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAmbulanceRequests}
                className="text-sm font-medium text-[#0f766e] hover:underline"
              >
                Refresh
              </button>
            </div>
            {ambulanceRequests.length === 0 ? (
              <p className="text-sm text-[#64748b]">No ambulance bookings are waiting.</p>
            ) : (
              <div className="divide-y divide-[#e2e8f0]">
                {ambulanceRequests.map((request) => (
                  <div key={request.id} className="flex flex-wrap items-start justify-between gap-4 py-4">
                    <div>
                      <p className="font-semibold">{request.patientName}</p>
                      <p className="mt-1 text-sm text-[#475569]">
                        <span className="font-medium">Phone:</span>{' '}
                        <span className="font-mono">{request.phone}</span>
                      </p>
                      <p className="mt-1 text-sm text-[#475569]">
                        <span className="font-medium">Location:</span> {request.location}
                      </p>
                      <p className="mt-1 text-xs text-[#64748b]">
                        Status: {request.status} · {request.providerName} · {request.providerPhone}
                      </p>
                    </div>
                    <label className="text-xs font-medium text-[#475569]">
                      Assign ambulance
                      <select
                        value={
                          AMBULANCE_PROVIDERS.find(
                            (provider) =>
                              provider.name === request.providerName &&
                              provider.phone === request.providerPhone
                          )?.id || ''
                        }
                        onChange={(event) => {
                          const provider = AMBULANCE_PROVIDERS.find(
                            (item) => item.id === event.target.value
                          );
                          if (provider) {
                            updateAmbulanceRequest(
                              request.id,
                              provider.name,
                              provider.phone
                            );
                          }
                        }}
                        className="mt-1 block rounded-md border border-[#cbd5e1] bg-white px-3 py-2 text-sm"
                      >
                        {!AMBULANCE_PROVIDERS.some(
                          (provider) =>
                            provider.name === request.providerName &&
                            provider.phone === request.providerPhone
                        ) && <option value="">Current provider</option>}
                        {AMBULANCE_PROVIDERS.map((provider) => (
                          <option key={provider.id} value={provider.id}>
                            {provider.name} · {provider.phone}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {user?.role === 'dispatcher' && (
          <section className="mb-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Ambulance dispatch</h3>
                <p className="mt-1 text-sm text-[#64748b]">
                  Review emergency patients, locations, and ambulance status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadEmergencyCases()}
                className="text-sm font-medium text-[#0f766e] hover:underline"
              >
                Refresh
              </button>
            </div>
            {waitingError && (
              <p role="alert" className="mb-3 text-sm text-red-600">{waitingError}</p>
            )}
            {emergencyCases.length === 0 ? (
              <p className="text-sm text-[#64748b]">No emergency cases are active.</p>
            ) : (
              <div className="divide-y divide-[#e2e8f0]">
                {emergencyCases.map((emergencyCase) => (
                  <div key={emergencyCase.id} className="py-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          {emergencyCase.patient_name || 'Patient not named'}
                        </p>
                        <p className="mt-1 text-sm text-[#475569]">
                          <span className="font-medium">Location:</span>{' '}
                          {emergencyCase.location || 'Not confirmed'}
                        </p>
                        <p className="mt-1 text-sm text-[#475569]">
                          <span className="font-medium">Condition:</span>{' '}
                          {emergencyCase.condition}
                        </p>
                        <p className="mt-1 text-xs text-[#64748b]">
                          Status: {emergencyCase.status} · Ambulance: {emergencyCase.ambulance_status}
                        </p>
                      </div>
                      <label className="text-xs font-medium text-[#475569]">
                        Ambulance status
                        <select
                          value={emergencyCase.ambulance_status}
                          onChange={(event) =>
                            void updateAmbulanceStatus(emergencyCase.id, event.target.value)
                          }
                          className="mt-1 block rounded-md border border-[#cbd5e1] bg-white px-3 py-2 text-sm"
                        >
                          <option value="NOT_CALLED">Not called</option>
                          <option value="CALLED">Called</option>
                          <option value="OWN_VEHICLE">Own vehicle</option>
                          <option value="NOT_NEEDED">Not needed</option>
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {(user?.role === 'doctor' || user?.role === 'dispatcher') && (
          <section className="mb-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
            <div className="mb-5">
              <h3 className="text-lg font-semibold">OPD patients</h3>
              <p className="mt-1 text-sm text-[#64748b]">
                Select a booking to automatically fill the patient name and reason for visit.
              </p>
            </div>

            {opdBookings.filter(
              (booking) =>
                booking.priority === 'normal' &&
                booking.status !== 'cancelled'
            ).length === 0 ? (
              <p className="text-sm text-[#64748b]">No OPD bookings are available.</p>
            ) : (
              <div className="divide-y divide-[#e2e8f0]">
                {opdBookings
                  .filter(
                    (booking) =>
                      booking.priority === 'normal' &&
                      booking.status !== 'cancelled'
                  )
                  .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate))
                  .map((booking) => (
                    <div
                      key={booking.tokenId}
                      className="flex flex-wrap items-start justify-between gap-4 py-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{booking.patientName}</p>
                          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                            {booking.tokenId}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[#475569]">
                          {booking.age || 'Age not confirmed'} · {booking.gender || 'Gender not confirmed'}
                          {' · '}{booking.phone}
                        </p>
                        {booking.location && (
                          <p className="mt-1 text-sm text-[#475569]">
                            <span className="font-medium">Location:</span> {booking.location}
                          </p>
                        )}
                        <p className="mt-1 text-sm text-[#475569]">
                          <span className="font-medium">Reason:</span> {booking.symptoms}
                        </p>
                        <p className="mt-1 text-xs text-[#64748b]">
                          {booking.appointmentDate} · {booking.visitType === 'follow_up' ? 'Follow-up' : 'New visit'}
                          {' · '}{booking.doctorName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectOpdBooking(booking)}
                        className={`rounded-md px-4 py-2.5 text-sm font-semibold ${
                          selectedOpdBookingId === booking.tokenId
                            ? 'bg-[#d1fae5] text-[#065f46]'
                            : 'bg-[#0f766e] text-white hover:bg-[#115e59]'
                        }`}
                      >
                        {selectedOpdBookingId === booking.tokenId ? 'Selected' : 'Use patient details'}
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </section>
        )}

        {user?.role === 'doctor' && (
          <section className="mb-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">Patients waiting for a doctor</h3>
                <p className="mt-1 text-sm text-[#64748b]">
                  The patient stays queued until a doctor volunteers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadWaitingCalls()}
                className="text-sm font-medium text-[#0f766e] hover:underline"
              >
                Refresh
              </button>
            </div>

            {waitingError && <p role="alert" className="mb-3 text-sm text-red-600">{waitingError}</p>}
            {waitingCalls.length === 0 ? (
              <p className="text-sm text-[#64748b]">No patients are waiting right now.</p>
            ) : (
              <div className="divide-y divide-[#e2e8f0]">
                {waitingCalls.map((waitingCall) => (
                  <div
                    key={waitingCall.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
                  >
                    <div>
                      <p className="font-semibold">{waitingCall.patient_name}</p>
                      <p className="mt-1 max-w-xl text-sm text-[#475569]">
                        {waitingCall.description || 'No description provided'}
                      </p>
                      <p className="mt-1 text-xs text-[#64748b]">
                        Queue #{waitingCall.position} · {waitingCall.call_type} call · Waiting since{' '}
                        {new Date(waitingCall.created_at).toLocaleTimeString()}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={acceptingId !== null}
                      onClick={() => void volunteerForCall(waitingCall.id)}
                      className="rounded-md bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
                    >
                      {acceptingId === waitingCall.id ? 'Joining...' : 'I will volunteer'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {user?.role === 'doctor' && (
        <section className="rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
          <h3 className="text-lg font-semibold">Start a consultation</h3>

          <label className="mt-5 block text-sm font-medium">
            Patient name
          </label>

          <input
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="Enter patient name"
            className="mt-2 min-h-12 w-full rounded-md border border-[#cbd5e1] px-4 outline-none focus:border-[#0f766e] sm:max-w-md"
          />

          <label className="mt-5 block text-sm font-medium">
            Patient details / reason for visit
          </label>
          <textarea
            value={patientDescription}
            onChange={(e) => setPatientDescription(e.target.value)}
            rows={3}
            placeholder="Automatically filled from the selected OPD booking"
            className="mt-2 w-full rounded-md border border-[#cbd5e1] px-4 py-3 outline-none focus:border-[#0f766e] sm:max-w-2xl"
          />

          {error && (
            <p className="mt-3 text-sm text-red-600">{error}</p>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => startCall('audio')}
              disabled={loading}
              className="flex items-center gap-2 rounded-md bg-[#0f766e] px-6 py-3 font-semibold text-white hover:bg-[#115e59] disabled:opacity-50"
            >
              <Phone size={18} />
              {loading ? 'Starting...' : 'Start Audio Call'}
            </button>

            <button
              onClick={() => startCall('video')}
              disabled={loading}
              className="flex items-center gap-2 rounded-md bg-[#111827] px-6 py-3 font-semibold text-white hover:bg-black disabled:opacity-50"
            >
              <Video size={18} />
              {loading ? 'Starting...' : 'Start Video Call'}
            </button>
          </div>
        </section>
        )}

        {user?.role === 'doctor' && (
        <section className="mt-8 rounded-xl border border-[#e2e8f0] bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h3 className="text-lg font-semibold">Consultation history</h3>
            <button
              onClick={loadHistory}
              className="text-sm font-medium text-[#0f766e] hover:underline"
            >
              Refresh
            </button>
          </div>

          {history.length === 0 ? (
            <p className="text-sm text-[#64748b]">
              No consultations yet.
            </p>
          ) : (
            <div className="divide-y divide-[#e2e8f0]">
              {history.map((call) => (
                <div
                  key={call.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div>
                    <p className="font-semibold">
                      {call.patient_name || 'Patient'}
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-[#64748b]">
                      <Clock size={13} />
                      {call.created_at
                        ? new Date(call.created_at).toLocaleString()
                        : 'Date unavailable'}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-sm font-medium capitalize">
                      {call.call_type} call
                    </p>
                    <span className={`text-xs font-semibold ${
                      call.status === 'COMPLETED'
                        ? 'text-green-700'
                        : 'text-amber-700'
                    }`}>
                      {call.status}
                    </span>
                    {call.status === 'COMPLETED' && (
                      <div>
                        <p className="mt-1 text-xs text-[#64748b]">
                          Report: {call.report_status}
                        </p>
                        <button
                          type="button"
                          onClick={() => setCallReview({
                            callId: call.id,
                            recording: null,
                            existingReport: true,
                          })}
                          className="mt-2 text-xs font-semibold text-[#0f766e] hover:underline"
                        >
                          Review report
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        )}
      </main>
    </div>
  );
}

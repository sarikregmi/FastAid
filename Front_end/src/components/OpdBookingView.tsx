import { Calendar, Printer, RotateCcw, Search, X } from 'lucide-react';
import QRCode from 'qrcode';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BookingPriority,
  EMERGENCY_TRIAGE_FEE,
  formatReadableDate,
  getTodayIsoDate,
  OPD_DEPARTMENTS,
  OPD_DOCTORS,
  OPD_HOSPITALS,
  OpdBooking,
  VisitType,
} from '../data/opdData';

const STORAGE_KEY = 'fastaid_opd_bookings_v1';

function readStoredBookings(): OpdBooking[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OpdBooking[]) : [];
  } catch {
    return [];
  }
}

export function OpdBookingView() {
  const [priority, setPriority] = useState<BookingPriority>('normal');
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(OPD_DOCTORS[0].id);
  const [emergencyHospital, setEmergencyHospital] = useState<string>(OPD_HOSPITALS[0]);

  const [appointmentDate, setAppointmentDate] = useState<string>(getTodayIsoDate());
  const [visitType, setVisitType] = useState<VisitType>('new');

  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [ambulanceProvider, setAmbulanceProvider] = useState('National Ambulance');
  const [ambulancePhone, setAmbulancePhone] = useState('102');
  const [bedRequested, setBedRequested] = useState(false);
  const [patientPassUrl, setPatientPassUrl] = useState('');
  const [patientPassQr, setPatientPassQr] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [bookings, setBookings] = useState<OpdBooking[]>(() => readStoredBookings());
  const [activeBooking, setActiveBooking] = useState<OpdBooking | null>(null);
  const [reschedulingTokenId, setReschedulingTokenId] = useState<string | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  const isEmergency = priority === 'emergency';

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }, [bookings]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('fastaid_opd_handoff_v1');
      if (!raw) return;
      const handoff = JSON.parse(raw) as {
        patientName?: string;
        phone?: string;
        location?: string;
        symptoms?: string;
        priority?: 'emergency';
        patientPassUrl?: string;
      };
      if (handoff.priority === 'emergency') setPriority('emergency');
      if (handoff.patientName) setPatientName(handoff.patientName);
      if (handoff.phone) setPhone(handoff.phone);
      if (handoff.location) setLocation(handoff.location);
      if (handoff.symptoms) setSymptoms(handoff.symptoms);
      if (handoff.patientPassUrl) setPatientPassUrl(handoff.patientPassUrl);
      sessionStorage.removeItem('fastaid_opd_handoff_v1');
    } catch {
      sessionStorage.removeItem('fastaid_opd_handoff_v1');
    }
  }, []);

  useEffect(() => {
    let active = true;
    if (!activeBooking?.patientPassUrl) {
      setPatientPassQr('');
      return () => {
        active = false;
      };
    }
    void QRCode.toDataURL(activeBooking.patientPassUrl, { width: 320, margin: 2 })
      .then((qr) => {
        if (active) setPatientPassQr(qr);
      })
      .catch(() => {
        if (active) setPatientPassQr('');
      });
    return () => {
      active = false;
    };
  }, [activeBooking?.patientPassUrl]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OPD_DOCTORS.filter((doc) => {
      if (departmentFilter && doc.department !== departmentFilter) return false;
      if (hospitalFilter && doc.hospital !== hospitalFilter) return false;
      if (
        q &&
        !doc.name.toLowerCase().includes(q) &&
        !doc.department.toLowerCase().includes(q) &&
        !doc.hospital.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [searchQuery, departmentFilter, hospitalFilter]);

  const selectedDoctor = useMemo(
    () => OPD_DOCTORS.find((d) => d.id === selectedDoctorId) ?? null,
    [selectedDoctorId]
  );

  const clearError = (field: string) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setDepartmentFilter('');
    setHospitalFilter('');
  };

  const handlePriorityChange = (nextPriority: BookingPriority) => {
    setPriority(nextPriority);
    setErrors({});
    if (nextPriority === 'emergency') {
      setAppointmentDate(getTodayIsoDate());
    }
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!isEmergency && !selectedDoctor) {
      nextErrors.doctor = 'Please select a doctor from the list.';
    }
    if (isEmergency && !emergencyHospital) {
      nextErrors.hospital = 'Please select a hospital.';
    }
    if (!isEmergency && !appointmentDate) {
      nextErrors.appointmentDate = 'Please select a date.';
    }
    if (patientName.trim().length < 2) {
      nextErrors.patientName = 'Enter the patient full name.';
    }
    const numericAge = Number(age);
    if (!age.trim() || Number.isNaN(numericAge) || numericAge < 0 || numericAge > 120) {
      nextErrors.age = 'Enter a valid age.';
    }
    if (!gender) {
      nextErrors.gender = 'Select gender.';
    }
    if (phone.replace(/\D/g, '').length < 8) {
      nextErrors.phone = 'Enter a valid phone number.';
    }
    if (isEmergency && location.trim().length < 3) {
      nextErrors.location = 'Enter the patient current location.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (symptoms.trim().length < 5) {
      nextErrors.symptoms = isEmergency
        ? 'Briefly describe the emergency condition.'
        : 'Briefly describe the reason for visit.';
    }

    if (Object.keys(nextErrors).length > 0 || (!isEmergency && !selectedDoctor)) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    const existing = reschedulingTokenId
      ? bookings.find((b) => b.tokenId === reschedulingTokenId) ?? null
      : null;

    const booking: OpdBooking = isEmergency
      ? {
          tokenId: existing
            ? existing.tokenId
            : `EMG-${Math.floor(100000 + Math.random() * 900000)}`,
          queueNumber: null,
          priority: 'emergency',
          status: existing ? 'rescheduled' : 'confirmed',
          doctorId: null,
          doctorName: 'Assigned on arrival by hospital triage',
          department: 'Emergency Triage',
          hospital: emergencyHospital,
          room: 'Emergency / Priority Desk',
          fee: EMERGENCY_TRIAGE_FEE,
          appointmentDate,
          visitType: 'new',
          patientName: patientName.trim(),
          age: age.trim(),
          gender,
          phone: phone.trim(),
          email: email.trim(),
          location: location.trim(),
          ambulanceProvider: isEmergency ? ambulanceProvider : '',
          ambulancePhone: isEmergency ? ambulancePhone : '',
          bedRequested: isEmergency && bedRequested,
          bedStatus: isEmergency && bedRequested ? 'REQUESTED' : 'NOT_REQUESTED',
          patientPassUrl,
          symptoms: symptoms.trim(),
          createdAt: existing ? existing.createdAt : new Date().toISOString(),
        }
      : {
          tokenId: existing
            ? existing.tokenId
            : `OPD-${Math.floor(100000 + Math.random() * 900000)}`,
          queueNumber:
            existing && existing.queueNumber !== null
              ? existing.queueNumber
              : Math.floor(3 + Math.random() * 14),
          priority: 'normal',
          status: existing ? 'rescheduled' : 'confirmed',
          doctorId: selectedDoctor!.id,
          doctorName: selectedDoctor!.name,
          department: selectedDoctor!.department,
          hospital: selectedDoctor!.hospital,
          room: selectedDoctor!.room,
          fee: selectedDoctor!.fee,
          appointmentDate,
          visitType,
          patientName: patientName.trim(),
          age: age.trim(),
          gender,
          phone: phone.trim(),
          email: email.trim(),
          location: location.trim(),
          ambulanceProvider: isEmergency ? ambulanceProvider : '',
          ambulancePhone: isEmergency ? ambulancePhone : '',
          bedRequested: isEmergency && bedRequested,
          bedStatus: isEmergency && bedRequested ? 'REQUESTED' : 'NOT_REQUESTED',
          patientPassUrl,
          symptoms: symptoms.trim(),
          createdAt: existing ? existing.createdAt : new Date().toISOString(),
        };

    setBookings((prev) =>
      existing ? prev.map((b) => (b.tokenId === booking.tokenId ? booking : b)) : [booking, ...prev]
    );
    setReschedulingTokenId(null);
    setShowCancelConfirm(false);
    setActiveBooking(booking);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReschedule = (booking: OpdBooking) => {
    setReschedulingTokenId(booking.tokenId);
    const bookingPriority: BookingPriority = booking.priority === 'emergency' ? 'emergency' : 'normal';
    setPriority(bookingPriority);
    if (bookingPriority === 'emergency') {
      setEmergencyHospital(booking.hospital);
    } else if (booking.doctorId) {
      setSelectedDoctorId(booking.doctorId);
    }
    setAppointmentDate(booking.appointmentDate);
    setVisitType(booking.visitType);
    setPatientName(booking.patientName);
    setAge(booking.age);
    setGender(booking.gender);
    setPhone(booking.phone);
    setEmail(booking.email);
    setAmbulanceProvider(booking.ambulanceProvider || 'National Ambulance');
    setAmbulancePhone(booking.ambulancePhone || '102');
    setBedRequested(Boolean(booking.bedRequested));
    setPatientPassUrl(booking.patientPassUrl || '');
    setLocation(booking.location || '');
    setSymptoms(booking.symptoms);
    setErrors({});
    setShowCancelConfirm(false);
    setActiveBooking(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmCancel = () => {
    if (!activeBooking) return;
    const cancelled: OpdBooking = { ...activeBooking, status: 'cancelled' };
    setBookings((prev) => prev.map((b) => (b.tokenId === cancelled.tokenId ? cancelled : b)));
    setActiveBooking(cancelled);
    setShowCancelConfirm(false);
  };

  const handleStartNewBooking = () => {
    setReschedulingTokenId(null);
    setPriority('normal');
    setVisitType('new');
    setAppointmentDate(getTodayIsoDate());
    setPatientName('');
    setAge('');
    setGender('');
    setPhone('');
    setEmail('');
    setSymptoms('');
    setErrors({});
    setShowCancelConfirm(false);
    setActiveBooking(null);
  };

  const focusClass = isEmergency
    ? 'focus-visible:outline-[#b91c1c]'
    : 'focus-visible:outline-[#0f766e]';

  const inputBase = `min-h-[44px] w-full rounded-md border bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#98a2b3] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${focusClass}`;

  return (
    <div className="panel-reveal">
      {/* Matte White Intro Band */}
      <section className="no-print bg-[#f6f7f8] pt-10 pb-8 sm:pt-14 sm:pb-12 lg:pt-16 lg:pb-14">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <h1 className="max-w-2xl text-[clamp(2rem,3.6vw,3rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-[#111827]">
            Book an OPD appointment.
          </h1>
          <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-[#525866]">
            Choose a doctor and visit date for standard OPD, or select Emergency Priority so the
            hospital triage desk assigns the on-duty doctor immediately.
          </p>
        </div>
      </section>

      {/* Recessed Matte Stone-White Booking Workspace */}
      <section className="border-t border-[#e4e7ec] bg-[#eef0f3] py-8 sm:py-14 lg:py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          {activeBooking ? (
            /* Digital OPD / Emergency Priority Token Slip */
            <div className="mx-auto max-w-[680px]">
              <article
                className="printable-token-slip rounded-[14px] border border-[#d0d5dd] bg-white p-5 sm:p-8"
                aria-live="polite"
              >
                <div className="flex flex-col gap-3 border-b border-[#e4e7ec] pb-5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div>
                    <p className="font-display text-base font-bold text-[#111827]">
                      {activeBooking.priority === 'emergency'
                        ? 'FastAid · Emergency Priority Slip'
                        : 'FastAid · OPD Token Slip'}
                    </p>
                    <p
                      className={`mt-1 text-sm font-semibold ${
                        activeBooking.status === 'cancelled'
                          ? 'text-[#525866]'
                          : activeBooking.priority === 'emergency'
                            ? 'text-[#991b1b]'
                            : 'text-[#0f766e]'
                      }`}
                    >
                      {activeBooking.status === 'cancelled'
                        ? 'Booking Cancelled'
                        : activeBooking.status === 'rescheduled'
                          ? 'Updated Booking'
                          : activeBooking.priority === 'emergency'
                            ? 'Priority Triage Registered'
                            : 'Booking Confirmed'}
                    </p>
                  </div>
                  <div className="text-left sm:shrink-0 sm:text-right">
                    <span className="block text-xs text-[#525866]">Token ID</span>
                    <strong className="font-mono text-lg font-bold text-[#111827] tabular-nums">
                      {activeBooking.tokenId}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 border-b border-[#e4e7ec] py-5 sm:grid-cols-3">
                  <div>
                    <span className="block text-xs text-[#525866]">Priority / Queue</span>
                    <strong
                      className={`mt-1 block text-base font-bold tabular-nums ${
                        activeBooking.priority === 'emergency'
                          ? 'text-[#991b1b]'
                          : 'font-mono text-[#111827]'
                      }`}
                    >
                      {activeBooking.priority === 'emergency'
                        ? 'Emergency · Priority'
                        : `#${String(activeBooking.queueNumber ?? 1).padStart(2, '0')}`}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-xs text-[#525866]">
                      {activeBooking.priority === 'emergency' ? 'Arrival' : 'Visit Date'}
                    </span>
                    <strong className="mt-1 block text-sm font-semibold text-[#111827]">
                      {activeBooking.priority === 'emergency'
                        ? 'Immediate Triage'
                        : formatReadableDate(activeBooking.appointmentDate)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-xs text-[#525866]">Fee</span>
                    <strong className="mt-1 block font-mono text-base font-bold text-[#111827] tabular-nums">
                      {activeBooking.fee}
                    </strong>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-[#525866]">Hospital</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                      {activeBooking.hospital}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525866]">Desk / Room</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                      {activeBooking.room}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525866]">Doctor</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                      {activeBooking.doctorName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525866]">Department</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                      {activeBooking.department}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525866]">Patient</dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                      {activeBooking.patientName} ({activeBooking.age}, {activeBooking.gender})
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#525866]">Phone</dt>
                    <dd className="mt-0.5 font-mono text-sm font-medium text-[#111827] tabular-nums">
                      {activeBooking.phone}
                    </dd>
                  </div>
                  {activeBooking.priority !== 'emergency' && (
                    <div>
                      <dt className="text-xs text-[#525866]">Visit Type</dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                        {activeBooking.visitType === 'follow_up' ? 'Follow-Up Visit' : 'New Visit'}
                      </dd>
                    </div>
                  )}
                  {activeBooking.email && (
                    <div>
                      <dt className="text-xs text-[#525866]">Email</dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                        {activeBooking.email}
                      </dd>
                    </div>
                  )}
                  {activeBooking.location && (
                    <div>
                      <dt className="text-xs text-[#525866]">Location</dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                        {activeBooking.location}
                      </dd>
                    </div>
                  )}
                  {activeBooking.priority === 'emergency' && activeBooking.ambulanceProvider && (
                    <div>
                      <dt className="text-xs text-[#525866]">Ambulance</dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                        {activeBooking.ambulanceProvider} ·{' '}
                        <span className="font-mono">{activeBooking.ambulancePhone}</span>
                      </dd>
                    </div>
                  )}
                  {activeBooking.priority === 'emergency' && activeBooking.bedRequested && (
                    <div>
                      <dt className="text-xs text-[#525866]">Bed request</dt>
                      <dd className="mt-0.5 text-sm font-medium text-[#991b1b]">
                        Requested · {activeBooking.bedStatus}
                      </dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#525866]">
                      {activeBooking.priority === 'emergency'
                        ? 'Emergency Condition / Notes'
                        : 'Reason for Visit'}
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-[#111827]">
                      {activeBooking.symptoms}
                    </dd>
                  </div>
                </dl>

                {activeBooking.patientPassUrl && patientPassQr && (
                  <section className="mt-6 rounded-xl border border-[#d0d5dd] bg-[#fafbfc] p-4">
                    <h2 className="font-semibold text-[#111827]">
                      Doctor-approved transcript QR
                    </h2>
                    <p className="mt-1 text-xs text-[#64748b]">
                      This is the same patient transcript pass provided by the doctor.
                    </p>
                    <img
                      src={patientPassQr}
                      alt="QR code containing the doctor-approved patient transcript and report"
                      className="mt-3 h-64 w-64 rounded-md bg-white p-2"
                    />
                  </section>
                )}

                <p className="mt-6 border-t border-[#e4e7ec] pt-4 text-xs leading-relaxed text-[#525866]">
                  {activeBooking.priority === 'emergency'
                    ? 'Show this priority slip at the hospital Emergency / Priority Desk. The triage nurse will assign the on-duty doctor immediately upon arrival.'
                    : 'Show this token ID at the hospital OPD counter on your scheduled date to complete check-in.'}
                </p>

                <div className="no-print mt-6 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors ${
                      activeBooking.priority === 'emergency'
                        ? 'bg-[#b91c1c] hover:bg-[#991b1b]'
                        : 'bg-[#0f766e] hover:bg-[#115e59]'
                    }`}
                  >
                    <Printer className="h-4 w-4 shrink-0" />
                    Print Slip
                  </button>
                  {activeBooking.status !== 'cancelled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleReschedule(activeBooking)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#d0d5dd] bg-white px-4 py-2.5 text-sm font-semibold text-[#111827] whitespace-nowrap transition-colors hover:border-[#98a2b3]"
                      >
                        <RotateCcw className="h-4 w-4 shrink-0" />
                        Update Date / Details
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(true)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md border border-[#fecaca] bg-white px-4 py-2.5 text-sm font-semibold text-[#b91c1c] whitespace-nowrap transition-colors hover:bg-[#fef2f2]"
                      >
                        <X className="h-4 w-4 shrink-0" />
                        Cancel Booking
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleStartNewBooking}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-md px-4 py-2.5 text-sm font-semibold text-[#525866] whitespace-nowrap transition-colors hover:text-[#111827]"
                  >
                    Book Another Visit
                  </button>
                </div>

                {showCancelConfirm && (
                  <div className="no-print mt-4 rounded-lg border border-[#fecaca] bg-[#fef2f2] p-4">
                    <p className="text-sm text-[#991b1b]">
                      Are you sure you want to cancel this booking?
                    </p>
                    <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                      <button
                        type="button"
                        onClick={handleConfirmCancel}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-md bg-[#991b1b] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap hover:bg-[#7f1d1d]"
                      >
                        Confirm Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCancelConfirm(false)}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-md border border-[#d0d5dd] bg-white px-4 py-2 text-sm font-semibold text-[#111827] whitespace-nowrap hover:border-[#98a2b3]"
                      >
                        Keep Booking
                      </button>
                    </div>
                  </div>
                )}
              </article>

            </div>
          ) : (
            /* Booking Workspace Form + Sticky Summary */
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
              <div className="space-y-6">
                {reschedulingTokenId && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#0f766e]/25 bg-[#f0fdfa] px-4 py-3 text-sm text-[#115e59]">
                    <span>
                      Updating booking <strong className="font-mono">{reschedulingTokenId}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={handleStartNewBooking}
                      className="text-sm font-semibold underline"
                    >
                      Cancel update
                    </button>
                  </div>
                )}

                {/* Priority Selector: Standard OPD vs Emergency Priority */}
                <section className="rounded-[14px] border border-[#d0d5dd] bg-white p-4 sm:p-7">
                  <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
                    1. Booking priority
                  </h2>
                  <p className="mt-1 text-sm text-[#525866]">
                    Select Emergency Priority if the patient needs urgent attention — you do not
                    need to choose a doctor.
                  </p>

                  <div
                    className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
                    role="radiogroup"
                    aria-label="Booking priority"
                  >
                    <button
                      type="button"
                      aria-checked={!isEmergency}
                      onClick={() => handlePriorityChange('normal')}
                      className={`rounded-lg border p-4 text-left transition-colors ${
                        !isEmergency
                          ? 'border-[#0f766e] bg-[#f0fdfa]'
                          : 'border-[#e4e7ec] bg-[#fafbfc] hover:border-[#98a2b3]'
                      }`}
                    >
                      <span
                        className={`block text-sm font-semibold ${
                          !isEmergency ? 'text-[#115e59]' : 'text-[#111827]'
                        }`}
                      >
                        Standard OPD
                      </span>
                      <span className="mt-1 block text-xs leading-snug text-[#525866]">
                        Choose your department, hospital, doctor, and preferred visit date.
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-checked={isEmergency}
                      onClick={() => handlePriorityChange('emergency')}
                      className={`rounded-lg border p-4 text-left transition-colors ${
                        isEmergency
                          ? 'border-[#b91c1c] bg-[#fef2f2]'
                          : 'border-[#e4e7ec] bg-[#fafbfc] hover:border-[#98a2b3]'
                      }`}
                    >
                      <span
                        className={`block text-sm font-semibold ${
                          isEmergency ? 'text-[#991b1b]' : 'text-[#111827]'
                        }`}
                      >
                        Emergency Priority
                      </span>
                      <span className="mt-1 block text-xs leading-snug text-[#525866]">
                        Hospital gives priority access and assigns the on-duty doctor on arrival.
                      </span>
                    </button>
                  </div>
                </section>

                {/* Step 2: Hospital (Emergency) OR Doctor Finder (Standard OPD) */}
                {isEmergency ? (
                  <section className="rounded-[14px] border border-[#d0d5dd] bg-white p-4 sm:p-7">
                    <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
                      2. Select hospital
                    </h2>
                    <p className="mt-1 text-sm text-[#525866]">
                      No doctor selection is needed for emergency cases. The selected hospital
                      triage desk will assign an available doctor right away.
                    </p>

                    <div
                      className="mt-4 space-y-2.5"
                      role="radiogroup"
                      aria-label="Hospital for emergency priority"
                    >
                      {OPD_HOSPITALS.map((hospitalName) => {
                        const active = emergencyHospital === hospitalName;
                        return (
                          <button
                            key={hospitalName}
                            type="button"
                            aria-checked={active}
                            onClick={() => {
                              setEmergencyHospital(hospitalName);
                              clearError('hospital');
                            }}
                            className={`flex w-full items-center justify-between gap-4 rounded-lg border p-4 text-left transition-colors ${
                              active
                                ? 'border-[#b91c1c] bg-[#fef2f2]'
                                : 'border-[#e4e7ec] bg-[#fafbfc] hover:border-[#98a2b3]'
                            }`}
                          >
                            <div>
                              <span className="block text-sm font-semibold text-[#111827]">
                                {hospitalName}
                              </span>
                              <span className="mt-0.5 block text-xs text-[#525866]">
                                Emergency / Priority Triage Desk · Doctor assigned on arrival
                              </span>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-semibold text-[#991b1b] tabular-nums whitespace-nowrap">
                              {EMERGENCY_TRIAGE_FEE}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {errors.hospital && (
                      <p role="alert" className="mt-2 text-xs text-[#b91c1c]">
                        {errors.hospital}
                      </p>
                    )}
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <label className="text-sm font-medium text-[#111827]">
                        Ambulance provider
                        <select
                          value={`${ambulanceProvider}|${ambulancePhone}`}
                          onChange={(event) => {
                            const [name, phone] = event.target.value.split('|');
                            setAmbulanceProvider(name);
                            setAmbulancePhone(phone);
                          }}
                          className="mt-1.5 w-full rounded-md border border-[#d0d5dd] px-3 py-2.5 text-sm"
                        >
                          <option value="National Ambulance|102">National Ambulance · 102</option>
                          <option value="Red Cross Ambulance|1130">Red Cross Ambulance · 1130</option>
                          <option value="City Emergency Ambulance|+977 9800000102">City Emergency · +977 9800000102</option>
                        </select>
                      </label>
                      <label className="flex min-h-[68px] items-center gap-3 rounded-md border border-[#d0d5dd] px-4 py-3 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={bedRequested}
                          onChange={(event) => setBedRequested(event.target.checked)}
                          className="h-4 w-4"
                        />
                        Request a hospital bed
                      </label>
                    </div>
                  </section>
                ) : (
                  <section className="rounded-[14px] border border-[#d0d5dd] bg-white p-4 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
                          2. Find a doctor
                        </h2>
                        <p className="mt-1 text-sm text-[#525866]">
                          Filter by department and hospital, or search doctors directly.
                        </p>
                      </div>
                      {(searchQuery || departmentFilter || hospitalFilter) && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-xs font-medium text-[#0f766e] hover:underline"
                        >
                          Clear filters
                        </button>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="relative">
                        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search doctor name"
                          aria-label="Search doctor name"
                          className="min-h-[44px] w-full rounded-md border border-[#d0d5dd] bg-white py-2 pr-3 pl-9 text-sm text-[#111827] placeholder:text-[#98a2b3] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0f766e]"
                        />
                      </div>

                      <select
                        value={departmentFilter}
                        onChange={(e) => setDepartmentFilter(e.target.value)}
                        aria-label="Filter by department"
                        className="min-h-[44px] w-full rounded-md border border-[#d0d5dd] bg-white px-3 py-2 text-sm text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0f766e]"
                      >
                        <option value="">All Departments</option>
                        {OPD_DEPARTMENTS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>

                      <select
                        value={hospitalFilter}
                        onChange={(e) => setHospitalFilter(e.target.value)}
                        aria-label="Filter by hospital"
                        className="min-h-[44px] w-full rounded-md border border-[#d0d5dd] bg-white px-3 py-2 text-sm text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0f766e]"
                      >
                        <option value="">All Hospitals</option>
                        {OPD_HOSPITALS.map((hosp) => (
                          <option key={hosp} value={hosp}>
                            {hosp}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div
                      className="mt-4 space-y-2.5"
                      role="radiogroup"
                      aria-label="Select a doctor"
                    >
                      {filteredDoctors.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#d0d5dd] bg-[#fafbfc] px-4 py-8 text-center text-sm text-[#525866]">
                          No doctors match these filters.{' '}
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="font-semibold text-[#0f766e] underline"
                          >
                            Show all doctors
                          </button>
                        </div>
                      ) : (
                        filteredDoctors.map((doc) => {
                          const active = doc.id === selectedDoctorId;
                          return (
                            <button
                              key={doc.id}
                              type="button"
                              aria-checked={active}
                              onClick={() => {
                                setSelectedDoctorId(doc.id);
                                clearError('doctor');
                              }}
                              className={`flex w-full flex-col justify-between gap-2 rounded-lg border p-4 text-left transition-colors sm:flex-row sm:items-start ${
                                active
                                  ? 'border-[#0f766e] bg-[#f0fdfa]'
                                  : 'border-[#e4e7ec] bg-[#fafbfc] hover:border-[#98a2b3]'
                              }`}
                            >
                              <div>
                                <p className="text-sm font-semibold text-[#111827]">{doc.name}</p>
                                <p className="mt-0.5 text-xs text-[#525866]">
                                  {doc.department} · {doc.hospital} · {doc.experience}
                                </p>
                                <p className="mt-0.5 text-xs text-[#525866]">
                                  {doc.room} · {doc.hours}
                                </p>
                              </div>
                              <div className="shrink-0 sm:text-right">
                                <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                                  {doc.fee}
                                </span>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                    {errors.doctor && (
                      <p role="alert" className="mt-2 text-xs text-[#b91c1c]">
                        {errors.doctor}
                      </p>
                    )}
                  </section>
                )}

                {/* Step 3: Date & Patient Details (date hidden for Emergency Priority) */}
                <section className="rounded-[14px] border border-[#d0d5dd] bg-white p-4 sm:p-7">
                  <h2 className="text-lg font-semibold tracking-tight text-[#111827]">
                    {isEmergency ? '3. Patient details' : '3. Date & patient details'}
                  </h2>
                  <p className="mt-1 text-sm text-[#525866]">
                    {isEmergency
                      ? 'Enter patient information so the triage desk can prioritize care immediately.'
                      : 'Select your preferred visit date and enter patient details.'}
                  </p>

                  <form onSubmit={handleSubmitBooking} noValidate className="mt-5 space-y-4">
                    {!isEmergency && (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="opdDate"
                            className="mb-1.5 block text-sm font-medium text-[#111827]"
                          >
                            Preferred date
                          </label>
                          <div className="relative">
                            <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                            <input
                              id="opdDate"
                              type="date"
                              min={getTodayIsoDate()}
                              value={appointmentDate}
                              onChange={(e) => {
                                setAppointmentDate(e.target.value);
                                clearError('appointmentDate');
                              }}
                              className={`${inputBase} max-w-full min-w-0 appearance-none pl-9 ${
                                errors.appointmentDate ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                              }`}
                            />
                          </div>
                          {errors.appointmentDate && (
                            <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                              {errors.appointmentDate}
                            </p>
                          )}
                        </div>

                        <div>
                          <span className="mb-1.5 block text-sm font-medium text-[#111827]">
                            Visit type
                          </span>
                          <div className="grid grid-cols-2 gap-1 rounded-md bg-[#eef0f3] p-1">
                            <button
                              type="button"
                              onClick={() => setVisitType('new')}
                              className={`min-h-[36px] rounded text-xs font-semibold transition-colors ${
                                visitType === 'new'
                                  ? 'bg-white text-[#111827] shadow-xs'
                                  : 'text-[#525866] hover:text-[#111827]'
                              }`}
                            >
                              New Visit
                            </button>
                            <button
                              type="button"
                              onClick={() => setVisitType('follow_up')}
                              className={`min-h-[36px] rounded text-xs font-semibold transition-colors ${
                                visitType === 'follow_up'
                                  ? 'bg-white text-[#111827] shadow-xs'
                                  : 'text-[#525866] hover:text-[#111827]'
                              }`}
                            >
                              Follow-Up
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="patientName"
                          className="mb-1.5 block text-sm font-medium text-[#111827]"
                        >
                          Patient full name
                        </label>
                        <input
                          id="patientName"
                          type="text"
                          value={patientName}
                          onChange={(e) => {
                            setPatientName(e.target.value);
                            clearError('patientName');
                          }}
                          placeholder="e.g. Aarav Shrestha"
                          className={`${inputBase} ${
                            errors.patientName ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                          }`}
                        />
                        {errors.patientName && (
                          <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                            {errors.patientName}
                          </p>
                        )}
                      </div>

                      <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3">
                        <div>
                          <label
                            htmlFor="patientAge"
                            className="mb-1.5 block text-sm font-medium text-[#111827]"
                          >
                            Age
                          </label>
                          <input
                            id="patientAge"
                            type="number"
                            min={0}
                            max={120}
                            value={age}
                            onChange={(e) => {
                              setAge(e.target.value);
                              clearError('age');
                            }}
                            placeholder="32"
                            className={`${inputBase} ${
                              errors.age ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                            }`}
                          />
                          {errors.age && (
                            <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                              {errors.age}
                            </p>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="patientGender"
                            className="mb-1.5 block text-sm font-medium text-[#111827]"
                          >
                            Gender
                          </label>
                          <select
                            id="patientGender"
                            value={gender}
                            onChange={(e) => {
                              setGender(e.target.value);
                              clearError('gender');
                            }}
                            className={`${inputBase} ${
                              errors.gender ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                            }`}
                          >
                            <option value="">Select</option>
                            <option value="Female">Female</option>
                            <option value="Male">Male</option>
                            <option value="Other">Other</option>
                          </select>
                          {errors.gender && (
                            <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                              {errors.gender}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="patientPhone"
                          className="mb-1.5 block text-sm font-medium text-[#111827]"
                        >
                          Phone number
                        </label>
                        <input
                          id="patientPhone"
                          type="tel"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            clearError('phone');
                          }}
                          placeholder="+977 9800000000"
                          className={`${inputBase} ${
                            errors.phone ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                          }`}
                        />
                        {errors.phone && (
                          <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                            {errors.phone}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="patientEmail"
                          className="mb-1.5 block text-sm font-medium text-[#111827]"
                        >
                          Email (optional)
                        </label>
                        <input
                          id="patientEmail"
                          type="email"
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearError('email');
                          }}
                          placeholder="patient@example.com"
                          className={`${inputBase} ${
                            errors.email ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                          }`}
                        />
                        {errors.email && (
                          <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                            {errors.email}
                          </p>
                        )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="patientLocation"
                        className="mb-1.5 block text-sm font-medium text-[#111827]"
                      >
                        Current location
                      </label>
                      <input
                        id="patientLocation"
                        type="text"
                        value={location}
                        onChange={(e) => {
                          setLocation(e.target.value);
                          clearError('location');
                        }}
                        placeholder="Area, landmark, or address"
                        className={`${inputBase} ${
                          errors.location ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                        }`}
                      />
                      {errors.location && (
                        <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                          {errors.location}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="patientSymptoms"
                        className="mb-1.5 block text-sm font-medium text-[#111827]"
                      >
                        {isEmergency ? 'Emergency condition / symptoms' : 'Reason for visit'}
                      </label>
                      <textarea
                        id="patientSymptoms"
                        rows={3}
                        value={symptoms}
                        onChange={(e) => {
                          setSymptoms(e.target.value);
                          clearError('symptoms');
                        }}
                        placeholder={
                          isEmergency
                            ? 'Briefly describe the urgent condition (e.g. chest pain, severe injury, high fever)'
                            : 'Briefly describe symptoms or check-up reason'
                        }
                        className={`w-full rounded-md border bg-white px-3 py-2.5 text-sm text-[#111827] placeholder:text-[#98a2b3] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${focusClass} ${
                          errors.symptoms ? 'border-[#b91c1c]' : 'border-[#d0d5dd]'
                        }`}
                      />
                      {errors.symptoms && (
                        <p role="alert" className="mt-1 text-xs text-[#b91c1c]">
                          {errors.symptoms}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-stretch gap-3 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                      <button
                        type="submit"
                        className={`inline-flex min-h-[44px] items-center justify-center rounded-md px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors ${
                          isEmergency
                            ? 'bg-[#b91c1c] hover:bg-[#991b1b]'
                            : 'bg-[#0f766e] hover:bg-[#115e59]'
                        }`}
                      >
                        {reschedulingTokenId
                          ? 'Save Updated Booking'
                          : isEmergency
                            ? 'Confirm Emergency Priority'
                            : 'Confirm OPD Booking'}
                      </button>
                      <p className="text-xs text-[#525866]">
                        {isEmergency
                          ? 'Immediate priority pass — no doctor selection required.'
                          : 'Generates your digital OPD token slip immediately.'}
                      </p>
                    </div>
                  </form>
                </section>
              </div>

              {/* Sticky Summary Sidebar */}
              <aside className="space-y-5 lg:sticky lg:top-22">
                <div className="rounded-[14px] border border-[#d0d5dd] bg-white p-6">
                  <h2 className="text-base font-semibold text-[#111827]">Booking summary</h2>
                  <dl className="mt-4 divide-y divide-[#e4e7ec] text-sm">
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-[#525866]">Priority</dt>
                      <dd
                        className={`text-right font-semibold ${
                          isEmergency ? 'text-[#991b1b]' : 'text-[#0f766e]'
                        }`}
                      >
                        {isEmergency ? 'Emergency Priority' : 'Standard OPD'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-[#525866]">Hospital</dt>
                      <dd className="text-right font-medium text-[#111827]">
                        {isEmergency ? emergencyHospital : selectedDoctor?.hospital ?? '—'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-[#525866]">Doctor</dt>
                      <dd className="text-right font-medium text-[#111827]">
                        {isEmergency
                          ? 'Assigned by triage'
                          : selectedDoctor?.name ?? 'Not selected'}
                      </dd>
                    </div>
                    {!isEmergency && selectedDoctor && (
                      <div className="flex justify-between gap-3 py-2.5">
                        <dt className="text-[#525866]">Department</dt>
                        <dd className="text-right font-medium text-[#111827]">
                          {selectedDoctor.department}
                        </dd>
                      </div>
                    )}
                    {!isEmergency && (
                      <div className="flex justify-between gap-3 py-2.5">
                        <dt className="text-[#525866]">Date</dt>
                        <dd className="text-right font-medium text-[#111827]">
                          {formatReadableDate(appointmentDate) || '—'}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-[#525866]">Fee</dt>
                      <dd className="text-right font-mono font-semibold text-[#111827] tabular-nums">
                        {isEmergency ? EMERGENCY_TRIAGE_FEE : selectedDoctor?.fee ?? '—'}
                      </dd>
                    </div>
                  </dl>
                </div>

              </aside>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export interface OpdDoctor {
  id: string;
  name: string;
  department: string;
  hospital: string;
  room: string;
  hours: string;
  fee: string;
  experience: string;
}

export type BookingPriority = 'normal' | 'emergency';
export type VisitType = 'new' | 'follow_up';
export type BookingStatus = 'confirmed' | 'rescheduled' | 'cancelled';

export interface OpdBooking {
  tokenId: string;
  queueNumber: number | null;
  priority: BookingPriority;
  status: BookingStatus;
  doctorId: string | null;
  doctorName: string;
  department: string;
  hospital: string;
  room: string;
  fee: string;
  appointmentDate: string;
  visitType: VisitType;
  patientName: string;
  age: string;
  gender: string;
  phone: string;
  email: string;
  location: string;
  ambulanceProvider: string;
  ambulancePhone: string;
  bedRequested: boolean;
  bedStatus: 'NOT_REQUESTED' | 'REQUESTED' | 'CONFIRMED' | 'DECLINED';
  patientPassUrl?: string;
  symptoms: string;
  createdAt: string;
}

export const EMERGENCY_TRIAGE_FEE = 'Rs. 1,000';

export const OPD_DEPARTMENTS: string[] = [
  'General Medicine',
  'Cardiology',
  'Orthopedics',
  'Pediatrics',
  'Dermatology',
  'ENT & Head/Neck',
];

export const OPD_HOSPITALS: string[] = [
  'City General Hospital',
  'Central Public Clinic',
  'Riverview Medical Center',
];

export const OPD_DOCTORS: OpdDoctor[] = [
  {
    id: 'doc-101',
    name: 'Dr. Sarah Ahmed',
    department: 'General Medicine',
    hospital: 'City General Hospital',
    room: 'Wing A · Room 104',
    hours: '09:00 AM – 05:00 PM',
    fee: 'Rs. 500',
    experience: '12 yrs',
  },
  {
    id: 'doc-102',
    name: 'Dr. Daniel Okafor',
    department: 'Cardiology',
    hospital: 'City General Hospital',
    room: 'Wing B · Room 212',
    hours: '09:00 AM – 03:30 PM',
    fee: 'Rs. 1,000',
    experience: '15 yrs',
  },
  {
    id: 'doc-103',
    name: 'Dr. Priya Nair',
    department: 'Pediatrics',
    hospital: 'Central Public Clinic',
    room: 'Block C · Room 108',
    hours: '09:00 AM – 05:30 PM',
    fee: 'Rs. 600',
    experience: '9 yrs',
  },
  {
    id: 'doc-104',
    name: 'Dr. Marcus Chen',
    department: 'Orthopedics',
    hospital: 'Riverview Medical Center',
    room: 'East Wing · Room 302',
    hours: '10:00 AM – 05:00 PM',
    fee: 'Rs. 800',
    experience: '14 yrs',
  },
  {
    id: 'doc-105',
    name: 'Dr. Claire Bennett',
    department: 'Dermatology',
    hospital: 'Central Public Clinic',
    room: 'Block A · Room 205',
    hours: '09:00 AM – 03:30 PM',
    fee: 'Rs. 700',
    experience: '8 yrs',
  },
  {
    id: 'doc-106',
    name: 'Dr. Omar Hassan',
    department: 'ENT & Head/Neck',
    hospital: 'Riverview Medical Center',
    room: 'North Wing · Room 118',
    hours: '01:00 PM – 06:00 PM',
    fee: 'Rs. 650',
    experience: '11 yrs',
  },
];

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatReadableDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  return dateObj.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

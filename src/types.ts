export type UserRole = 'patient' | 'doctor';

export type ConsultationMode = 'in-person' | 'video';

export type AppointmentStatus = 'upcoming' | 'completed' | 'cancelled';

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface DayAvailability {
  enabled: boolean;
  start: string; // "09:00"
  end: string;   // "17:00"
  breakStart?: string; // "12:00"
  breakEnd?: string;   // "13:00"
}

export interface BlockedDate {
  id: string;
  date: string; // "YYYY-MM-DD"
  reason: string;
}

export type WeeklySchedule = Record<WeekdayKey, DayAvailability>;

export interface BaseUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  password: string; // Stored locally in browser only
  phone: string;
  createdAt: string;
}

export interface PatientProfile extends BaseUser {
  role: 'patient';
  dateOfBirth: string;
  gender: 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';
  bloodGroup: string;
  allergies: string;
  emergencyContact: string;
  insuranceProvider: string;
  insuranceId: string;
}

export interface DoctorProfile extends BaseUser {
  role: 'doctor';
  specialty: string;
  licenseNumber: string;
  yearsExperience: number;
  consultationFee: number;
  slotDurationMinutes: 15 | 20 | 30 | 45 | 60;
  modes: ConsultationMode[];
  languages: string[];
  education: string;
  room: string;
  bio: string;
  avatarUrl?: string;
  schedule: WeeklySchedule;
  blockedDates: BlockedDate[];
}

export type ClinicUser = PatientProfile | DoctorProfile;

export interface Appointment {
  id: string;
  referenceCode: string;
  patientId: string;
  patientName: string;
  patientEmail: string;
  doctorId: string;
  doctorName: string;
  doctorSpecialty: string;
  date: string; // "YYYY-MM-DD"
  startTime: string; // "09:30"
  endTime: string;   // "10:00"
  durationMinutes: number;
  mode: ConsultationMode;
  fee: number;
  status: AppointmentStatus;
  reason: string;
  symptoms: string;
  clinicalNotes?: string;
  followUpPlan?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TimeSlot {
  startTime: string; // "09:00"
  endTime: string;   // "09:30"
  available: boolean;
  reason?: 'booked' | 'past';
}

export interface ClinicToast {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'error';
}

export const SPECIALTIES = [
  'Cardiology',
  'Internal Medicine',
  'Dermatology',
  'Pediatrics',
  'Neurology',
  'Orthopedics',
  'Family Medicine',
  'Ophthalmology',
] as const;

export const WEEKDAY_ORDER: { key: WeekdayKey; label: string; short: string; jsDay: number }[] = [
  { key: 'mon', label: 'Monday', short: 'Mon', jsDay: 1 },
  { key: 'tue', label: 'Tuesday', short: 'Tue', jsDay: 2 },
  { key: 'wed', label: 'Wednesday', short: 'Wed', jsDay: 3 },
  { key: 'thu', label: 'Thursday', short: 'Thu', jsDay: 4 },
  { key: 'fri', label: 'Friday', short: 'Fri', jsDay: 5 },
  { key: 'sat', label: 'Saturday', short: 'Sat', jsDay: 6 },
  { key: 'sun', label: 'Sunday', short: 'Sun', jsDay: 0 },
];

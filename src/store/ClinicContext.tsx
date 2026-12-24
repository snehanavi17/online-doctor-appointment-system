import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  Appointment,
  BlockedDate,
  ClinicToast,
  ClinicUser,
  ConsultationMode,
  DoctorProfile,
  PatientProfile,
  WeeklySchedule,
} from '../types';
import { createDefaultSchedule, createSeedAppointments, createSeedUsers } from '../data/seed';
import {
  generateId,
  generateReferenceCode,
  getSlotsForDoctorDate,
  minutesToTime,
  timeToMinutes,
} from '../utils/scheduling';

const STORAGE_KEYS = {
  users: 'harborview_care_v1_users',
  appointments: 'harborview_care_v1_appointments',
  sessionUserId: 'harborview_care_v1_session_user_id',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export interface RegisterPatientInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  dateOfBirth: string;
  gender: PatientProfile['gender'];
  bloodGroup?: string;
  allergies?: string;
  emergencyContact?: string;
  insuranceProvider?: string;
  insuranceId?: string;
}

export interface RegisterDoctorInput {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  specialty: string;
  licenseNumber: string;
  yearsExperience: number;
  consultationFee: number;
  slotDurationMinutes: DoctorProfile['slotDurationMinutes'];
  modes: ConsultationMode[];
  languages: string[];
  education: string;
  room: string;
  bio: string;
}

export interface BookAppointmentInput {
  doctorId: string;
  date: string;
  startTime: string;
  mode: ConsultationMode;
  reason: string;
  symptoms: string;
}

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface ClinicContextValue {
  users: ClinicUser[];
  doctors: DoctorProfile[];
  patients: PatientProfile[];
  appointments: Appointment[];
  currentUser: ClinicUser | null;
  toasts: ClinicToast[];
  notify: (message: string, tone?: ClinicToast['tone']) => void;
  dismissToast: (id: string) => void;
  signIn: (email: string, password: string) => ActionResult<ClinicUser>;
  switchDemoAccount: (userId: string) => void;
  signOut: () => void;
  registerPatient: (input: RegisterPatientInput) => ActionResult<PatientProfile>;
  registerDoctor: (input: RegisterDoctorInput) => ActionResult<DoctorProfile>;
  updatePatientProfile: (patientId: string, patch: Partial<Omit<PatientProfile, 'id' | 'role' | 'createdAt'>>) => ActionResult;
  updateDoctorProfile: (doctorId: string, patch: Partial<Omit<DoctorProfile, 'id' | 'role' | 'createdAt'>>) => ActionResult;
  updateDoctorAvailability: (
    doctorId: string,
    patch: {
      schedule?: WeeklySchedule;
      slotDurationMinutes?: DoctorProfile['slotDurationMinutes'];
      consultationFee?: number;
      modes?: ConsultationMode[];
      blockedDates?: BlockedDate[];
    }
  ) => ActionResult;
  bookAppointment: (input: BookAppointmentInput) => ActionResult<Appointment>;
  rescheduleAppointment: (appointmentId: string, newDate: string, newStartTime: string, newMode?: ConsultationMode) => ActionResult<Appointment>;
  cancelAppointment: (appointmentId: string, reason: string) => ActionResult;
  completeAppointment: (appointmentId: string, clinicalNotes: string, followUpPlan: string) => ActionResult;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

export function ClinicProvider({ children }: { children: React.ReactNode }) {
  const [users, setUsers] = useState<ClinicUser[]>(() => {
    const existing = readJson<ClinicUser[] | null>(STORAGE_KEYS.users, null);
    if (existing && Array.isArray(existing) && existing.length > 0) return existing;
    const seeded = createSeedUsers();
    writeJson(STORAGE_KEYS.users, seeded);
    return seeded;
  });

  const [appointments, setAppointments] = useState<Appointment[]>(() => {
    const existing = readJson<Appointment[] | null>(STORAGE_KEYS.appointments, null);
    if (existing && Array.isArray(existing)) return existing;
    const seeded = createSeedAppointments();
    writeJson(STORAGE_KEYS.appointments, seeded);
    return seeded;
  });

  const [sessionUserId, setSessionUserId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.sessionUserId);
    } catch {
      return null;
    }
  });

  const [toasts, setToasts] = useState<ClinicToast[]>([]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.users, users);
  }, [users]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.appointments, appointments);
  }, [appointments]);

  useEffect(() => {
    try {
      if (sessionUserId) {
        window.localStorage.setItem(STORAGE_KEYS.sessionUserId, sessionUserId);
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.sessionUserId);
      }
    } catch {
      // Ignore storage error
    }
  }, [sessionUserId]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.users && e.newValue) {
        try {
          setUsers(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      } else if (e.key === STORAGE_KEYS.appointments && e.newValue) {
        try {
          setAppointments(JSON.parse(e.newValue));
        } catch {
          // ignore
        }
      } else if (e.key === STORAGE_KEYS.sessionUserId) {
        setSessionUserId(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ClinicToast['tone'] = 'success') => {
    const id = generateId('tst');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const doctors = useMemo(
    () => users.filter((u): u is DoctorProfile => u.role === 'doctor'),
    [users]
  );

  const patients = useMemo(
    () => users.filter((u): u is PatientProfile => u.role === 'patient'),
    [users]
  );

  const currentUser = useMemo(
    () => users.find((u) => u.id === sessionUserId) ?? null,
    [users, sessionUserId]
  );

  const signIn = useCallback(
    (email: string, password: string): ActionResult<ClinicUser> => {
      const normalized = email.trim().toLowerCase();
      const match = users.find((u) => u.email.toLowerCase() === normalized);
      if (!match) {
        return { ok: false, error: 'No account found with that email address.' };
      }
      if (match.password !== password) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
      }
      setSessionUserId(match.id);
      notify(`Welcome back, ${match.fullName}.`);
      return { ok: true, data: match };
    },
    [users, notify]
  );

  const switchDemoAccount = useCallback(
    (userId: string) => {
      const target = users.find((u) => u.id === userId);
      if (!target) return;
      setSessionUserId(target.id);
      notify(`Signed in as ${target.fullName}.`, 'info');
    },
    [users, notify]
  );

  const signOut = useCallback(() => {
    setSessionUserId(null);
    notify('You have been signed out.', 'info');
  }, [notify]);

  const registerPatient = useCallback(
    (input: RegisterPatientInput): ActionResult<PatientProfile> => {
      const normalized = input.email.trim().toLowerCase();
      if (!input.fullName.trim()) return { ok: false, error: 'Please enter your full name.' };
      if (!normalized.includes('@')) return { ok: false, error: 'Please enter a valid email address.' };
      if (input.password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
      if (users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }

      const newPatient: PatientProfile = {
        id: generateId('pat'),
        role: 'patient',
        fullName: input.fullName.trim(),
        email: normalized,
        password: input.password,
        phone: input.phone.trim(),
        createdAt: new Date().toISOString(),
        dateOfBirth: input.dateOfBirth,
        gender: input.gender,
        bloodGroup: input.bloodGroup?.trim() || 'Not specified',
        allergies: input.allergies?.trim() || 'None reported',
        emergencyContact: input.emergencyContact?.trim() || 'Not provided',
        insuranceProvider: input.insuranceProvider?.trim() || 'Self-pay',
        insuranceId: input.insuranceId?.trim() || '—',
      };

      setUsers((prev) => [...prev, newPatient]);
      setSessionUserId(newPatient.id);
      notify(`Patient account created for ${newPatient.fullName}.`);
      return { ok: true, data: newPatient };
    },
    [users, notify]
  );

  const registerDoctor = useCallback(
    (input: RegisterDoctorInput): ActionResult<DoctorProfile> => {
      const normalized = input.email.trim().toLowerCase();
      if (!input.fullName.trim()) return { ok: false, error: 'Please enter your full name.' };
      if (!normalized.includes('@')) return { ok: false, error: 'Please enter a valid email address.' };
      if (input.password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };
      if (!input.licenseNumber.trim()) return { ok: false, error: 'Please enter your medical license number.' };
      if (users.some((u) => u.email.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      if (!input.modes.length) {
        return { ok: false, error: 'Select at least one consultation mode.' };
      }

      const formattedName = input.fullName.trim().startsWith('Dr.')
        ? input.fullName.trim()
        : `Dr. ${input.fullName.trim()}`;

      const newDoctor: DoctorProfile = {
        id: generateId('doc'),
        role: 'doctor',
        fullName: formattedName,
        email: normalized,
        password: input.password,
        phone: input.phone.trim(),
        createdAt: new Date().toISOString(),
        specialty: input.specialty,
        licenseNumber: input.licenseNumber.trim().toUpperCase(),
        yearsExperience: Math.max(0, Number(input.yearsExperience) || 1),
        consultationFee: Math.max(0, Number(input.consultationFee) || 120),
        slotDurationMinutes: input.slotDurationMinutes,
        modes: input.modes,
        languages: input.languages.length ? input.languages : ['English'],
        education: input.education.trim() || 'Board-certified physician',
        room: input.room.trim() || 'Clinic Wing · By Assignment',
        bio:
          input.bio.trim() ||
          `Practicing ${input.specialty.toLowerCase()} specialist accepting new patient consultations.`,
        schedule: createDefaultSchedule(),
        blockedDates: [],
      };

      setUsers((prev) => [...prev, newDoctor]);
      setSessionUserId(newDoctor.id);
      notify(`Doctor profile registered for ${newDoctor.fullName}.`);
      return { ok: true, data: newDoctor };
    },
    [users, notify]
  );

  const updatePatientProfile = useCallback(
    (patientId: string, patch: Partial<Omit<PatientProfile, 'id' | 'role' | 'createdAt'>>): ActionResult => {
      setUsers((prev) =>
        prev.map((u) => (u.id === patientId && u.role === 'patient' ? { ...u, ...patch } : u))
      );
      if (patch.fullName) {
        setAppointments((prev) =>
          prev.map((a) => (a.patientId === patientId ? { ...a, patientName: patch.fullName! } : a))
        );
      }
      notify('Profile updated.');
      return { ok: true };
    },
    [notify]
  );

  const updateDoctorProfile = useCallback(
    (doctorId: string, patch: Partial<Omit<DoctorProfile, 'id' | 'role' | 'createdAt'>>): ActionResult => {
      setUsers((prev) =>
        prev.map((u) => (u.id === doctorId && u.role === 'doctor' ? { ...u, ...patch } : u))
      );
      if (patch.fullName || patch.specialty) {
        setAppointments((prev) =>
          prev.map((a) =>
            a.doctorId === doctorId
              ? {
                  ...a,
                  doctorName: patch.fullName ?? a.doctorName,
                  doctorSpecialty: patch.specialty ?? a.doctorSpecialty,
                }
              : a
          )
        );
      }
      notify('Doctor profile updated.');
      return { ok: true };
    },
    [notify]
  );

  const updateDoctorAvailability = useCallback(
    (
      doctorId: string,
      patch: {
        schedule?: WeeklySchedule;
        slotDurationMinutes?: DoctorProfile['slotDurationMinutes'];
        consultationFee?: number;
        modes?: ConsultationMode[];
        blockedDates?: BlockedDate[];
      }
    ): ActionResult => {
      setUsers((prev) =>
        prev.map((u) => (u.id === doctorId && u.role === 'doctor' ? { ...u, ...patch } : u))
      );
      notify('Availability settings saved.');
      return { ok: true };
    },
    [notify]
  );

  const bookAppointment = useCallback(
    (input: BookAppointmentInput): ActionResult<Appointment> => {
      if (!currentUser || currentUser.role !== 'patient') {
        return { ok: false, error: 'Please sign in as a patient to book an appointment.' };
      }
      const doctor = doctors.find((d) => d.id === input.doctorId);
      if (!doctor) return { ok: false, error: 'Selected doctor could not be found.' };
      if (!input.reason.trim()) return { ok: false, error: 'Please enter a brief reason for your visit.' };

      const { slots } = getSlotsForDoctorDate(doctor, input.date, appointments);
      const validSlot = slots.find((s) => s.startTime === input.startTime && s.available);
      if (!validSlot) {
        return { ok: false, error: 'That time slot is no longer available. Please select another slot.' };
      }

      const nowIso = new Date().toISOString();
      const appointment: Appointment = {
        id: generateId('apt'),
        referenceCode: generateReferenceCode(),
        patientId: currentUser.id,
        patientName: currentUser.fullName,
        patientEmail: currentUser.email,
        doctorId: doctor.id,
        doctorName: doctor.fullName,
        doctorSpecialty: doctor.specialty,
        date: input.date,
        startTime: validSlot.startTime,
        endTime: validSlot.endTime,
        durationMinutes: doctor.slotDurationMinutes,
        mode: input.mode,
        fee: doctor.consultationFee,
        status: 'upcoming',
        reason: input.reason.trim(),
        symptoms: input.symptoms.trim(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setAppointments((prev) => [appointment, ...prev]);
      notify(`Appointment confirmed with ${doctor.fullName}.`);
      return { ok: true, data: appointment };
    },
    [currentUser, doctors, appointments, notify]
  );

  const rescheduleAppointment = useCallback(
    (
      appointmentId: string,
      newDate: string,
      newStartTime: string,
      newMode?: ConsultationMode
    ): ActionResult<Appointment> => {
      const existing = appointments.find((a) => a.id === appointmentId);
      if (!existing) return { ok: false, error: 'Appointment not found.' };
      if (existing.status !== 'upcoming') {
        return { ok: false, error: 'Only upcoming appointments can be rescheduled.' };
      }
      const doctor = doctors.find((d) => d.id === existing.doctorId);
      if (!doctor) return { ok: false, error: 'Doctor profile not found.' };

      const { slots } = getSlotsForDoctorDate(doctor, newDate, appointments, existing.id);
      const validSlot = slots.find((s) => s.startTime === newStartTime && s.available);
      if (!validSlot) {
        return { ok: false, error: 'Selected time slot is unavailable. Please choose another.' };
      }

      const updated: Appointment = {
        ...existing,
        date: newDate,
        startTime: validSlot.startTime,
        endTime: validSlot.endTime,
        durationMinutes: timeToMinutes(validSlot.endTime) - timeToMinutes(validSlot.startTime),
        mode: newMode ?? existing.mode,
        updatedAt: new Date().toISOString(),
      };

      // Guard consistency if minutesToTime was needed
      if (!updated.endTime) {
        updated.endTime = minutesToTime(timeToMinutes(newStartTime) + doctor.slotDurationMinutes);
      }

      setAppointments((prev) => prev.map((a) => (a.id === appointmentId ? updated : a)));
      notify(`Appointment rescheduled (${updated.referenceCode}).`);
      return { ok: true, data: updated };
    },
    [appointments, doctors, notify]
  );

  const cancelAppointment = useCallback(
    (appointmentId: string, reason: string): ActionResult => {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                status: 'cancelled',
                cancellationReason: reason.trim() || 'Cancelled by user.',
                updatedAt: new Date().toISOString(),
              }
            : a
        )
      );
      notify('Appointment cancelled.', 'info');
      return { ok: true };
    },
    [notify]
  );

  const completeAppointment = useCallback(
    (appointmentId: string, clinicalNotes: string, followUpPlan: string): ActionResult => {
      setAppointments((prev) =>
        prev.map((a) =>
          a.id === appointmentId
            ? {
                ...a,
                status: 'completed',
                clinicalNotes: clinicalNotes.trim() || 'Visit completed without additional notes.',
                followUpPlan: followUpPlan.trim() || 'Follow up as needed.',
                updatedAt: new Date().toISOString(),
              }
            : a
        )
      );
      notify('Appointment marked as completed.');
      return { ok: true };
    },
    [notify]
  );

  const value: ClinicContextValue = {
    users,
    doctors,
    patients,
    appointments,
    currentUser,
    toasts,
    notify,
    dismissToast,
    signIn,
    switchDemoAccount,
    signOut,
    registerPatient,
    registerDoctor,
    updatePatientProfile,
    updateDoctorProfile,
    updateDoctorAvailability,
    bookAppointment,
    rescheduleAppointment,
    cancelAppointment,
    completeAppointment,
  };

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}

export function useClinic() {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error('useClinic must be used within ClinicProvider');
  return ctx;
}

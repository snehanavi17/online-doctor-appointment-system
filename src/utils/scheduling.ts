import { Appointment, DoctorProfile, TimeSlot, WEEKDAY_ORDER, WeekdayKey } from '../types';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function addDaysISO(baseIso: string, delta: number): string {
  const d = parseDateISO(baseIso);
  d.setDate(d.getDate() + delta);
  return formatDateISO(d);
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getWeekdayKey(iso: string): WeekdayKey {
  const jsDay = parseDateISO(iso).getDay();
  const match = WEEKDAY_ORDER.find((w) => w.jsDay === jsDay);
  return match ? match.key : 'mon';
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function formatTime12(hhmm: string): string {
  const [hRaw, m] = hhmm.split(':').map(Number);
  const period = hRaw >= 12 ? 'PM' : 'AM';
  const h = hRaw % 12 === 0 ? 12 : hRaw % 12;
  return `${h}:${pad2(m || 0)} ${period}`;
}

export function formatDateReadable(iso: string, opts?: { includeWeekday?: boolean; short?: boolean }): string {
  const d = parseDateISO(iso);
  return d.toLocaleDateString('en-US', {
    weekday: opts?.includeWeekday ? (opts?.short ? 'short' : 'long') : undefined,
    month: opts?.short ? 'short' : 'long',
    day: 'numeric',
    year: opts?.short ? undefined : 'numeric',
  });
}

export function formatRelativeDate(iso: string): string {
  const today = getTodayISO();
  if (iso === today) return 'Today';
  if (iso === addDaysISO(today, 1)) return 'Tomorrow';
  if (iso === addDaysISO(today, -1)) return 'Yesterday';
  return formatDateReadable(iso, { includeWeekday: true, short: true });
}

export function getUpcomingDates(count = 14): { iso: string; dayShort: string; dayNum: string; monthShort: string; isToday: boolean }[] {
  const today = getTodayISO();
  return Array.from({ length: count }, (_, idx) => {
    const iso = addDaysISO(today, idx);
    const d = parseDateISO(iso);
    return {
      iso,
      dayShort: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: String(d.getDate()),
      monthShort: d.toLocaleDateString('en-US', { month: 'short' }),
      isToday: idx === 0,
    };
  });
}

export function getSlotsForDoctorDate(
  doctor: DoctorProfile,
  dateIso: string,
  appointments: Appointment[],
  excludeAppointmentId?: string
): { slots: TimeSlot[]; blockedReason?: string; isClosed: boolean } {
  const blocked = doctor.blockedDates.find((b) => b.date === dateIso);
  if (blocked) {
    return { slots: [], blockedReason: blocked.reason || 'Unavailable', isClosed: true };
  }

  const weekday = getWeekdayKey(dateIso);
  const daySchedule = doctor.schedule[weekday];
  if (!daySchedule || !daySchedule.enabled) {
    return { slots: [], isClosed: true };
  }

  const startMin = timeToMinutes(daySchedule.start);
  const endMin = timeToMinutes(daySchedule.end);
  const step = doctor.slotDurationMinutes || 30;
  if (endMin <= startMin || step <= 0) {
    return { slots: [], isClosed: true };
  }

  const hasBreak =
    daySchedule.breakStart &&
    daySchedule.breakEnd &&
    timeToMinutes(daySchedule.breakEnd) > timeToMinutes(daySchedule.breakStart);
  const breakStartMin = hasBreak ? timeToMinutes(daySchedule.breakStart!) : -1;
  const breakEndMin = hasBreak ? timeToMinutes(daySchedule.breakEnd!) : -1;

  const activeBookings = appointments.filter(
    (a) =>
      a.doctorId === doctor.id &&
      a.date === dateIso &&
      a.status === 'upcoming' &&
      a.id !== excludeAppointmentId
  );

  const now = new Date();
  const todayIso = getTodayISO();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const slots: TimeSlot[] = [];
  for (let t = startMin; t + step <= endMin; t += step) {
    const slotEnd = t + step;
    if (hasBreak && t < breakEndMin && slotEnd > breakStartMin) {
      continue;
    }

    const startTime = minutesToTime(t);
    const endTime = minutesToTime(slotEnd);

    const overlapsBooking = activeBookings.some((b) => {
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      return t < bEnd && slotEnd > bStart;
    });

    const isPast = dateIso < todayIso || (dateIso === todayIso && t <= currentMinutes + 10);

    slots.push({
      startTime,
      endTime,
      available: !overlapsBooking && !isPast,
      reason: overlapsBooking ? 'booked' : isPast ? 'past' : undefined,
    });
  }

  return { slots, isClosed: false };
}

export function getNextAvailableSlot(
  doctor: DoctorProfile,
  appointments: Appointment[],
  horizonDays = 21
): { date: string; startTime: string; endTime: string } | null {
  const today = getTodayISO();
  for (let i = 0; i < horizonDays; i++) {
    const iso = addDaysISO(today, i);
    const { slots } = getSlotsForDoctorDate(doctor, iso, appointments);
    const open = slots.find((s) => s.available);
    if (open) {
      return { date: iso, startTime: open.startTime, endTime: open.endTime };
    }
  }
  return null;
}

export function countOpenSlotsThisWeek(doctor: DoctorProfile, appointments: Appointment[]): number {
  const today = getTodayISO();
  let count = 0;
  for (let i = 0; i < 7; i++) {
    const iso = addDaysISO(today, i);
    const { slots } = getSlotsForDoctorDate(doctor, iso, appointments);
    count += slots.filter((s) => s.available).length;
  }
  return count;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateReferenceCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'HV-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/^Dr\.\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'HC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(0)}`;
}

export function sortAppointmentsDesc(a: Appointment, b: Appointment): number {
  if (a.date !== b.date) return b.date.localeCompare(a.date);
  return b.startTime.localeCompare(a.startTime);
}

export function sortAppointmentsAsc(a: Appointment, b: Appointment): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  return a.startTime.localeCompare(b.startTime);
}

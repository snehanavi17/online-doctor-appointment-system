import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Calendar, CheckCircle2, Clock, Video, X } from 'lucide-react';
import { useClinic } from '../store/ClinicContext';
import { Appointment, ConsultationMode, DoctorProfile } from '../types';
import {
  formatCurrency,
  formatDateReadable,
  formatTime12,
  getSlotsForDoctorDate,
  getUpcomingDates,
  timeToMinutes,
} from '../utils/scheduling';
import { DoctorAvatar } from './DoctorAvatar';

interface BookingModalProps {
  open: boolean;
  doctor: DoctorProfile | null;
  rescheduleTarget?: Appointment | null;
  onClose: () => void;
  onBooked?: (appointment: Appointment) => void;
}

export function BookingModal({
  open,
  doctor,
  rescheduleTarget,
  onClose,
  onBooked,
}: BookingModalProps) {
  const { appointments, bookAppointment, rescheduleAppointment } = useClinic();
  const upcomingDates = useMemo(() => getUpcomingDates(14), []);

  const [selectedDate, setSelectedDate] = useState<string>(upcomingDates[0].iso);
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [mode, setMode] = useState<ConsultationMode>('in-person');
  const [reason, setReason] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  useEffect(() => {
    if (!open || !doctor) return;
    setConfirmed(null);
    setError('');
    setMode(
      rescheduleTarget?.mode ??
        (doctor.modes.includes('in-person') ? 'in-person' : doctor.modes[0] || 'video')
    );
    setReason(rescheduleTarget?.reason ?? '');
    setSymptoms(rescheduleTarget?.symptoms ?? '');

    // Preselect first date with an open slot
    const excludeId = rescheduleTarget?.id;
    const firstOpenDate = upcomingDates.find((d) => {
      const { slots } = getSlotsForDoctorDate(doctor, d.iso, appointments, excludeId);
      return slots.some((s) => s.available);
    });
    const initialDate = rescheduleTarget?.date && upcomingDates.some((d) => d.iso === rescheduleTarget.date)
      ? rescheduleTarget.date
      : firstOpenDate?.iso ?? upcomingDates[0].iso;

    setSelectedDate(initialDate);
    setSelectedTime('');
  }, [open, doctor, rescheduleTarget]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const dayResult = useMemo(() => {
    if (!doctor) return { slots: [], isClosed: true };
    return getSlotsForDoctorDate(doctor, selectedDate, appointments, rescheduleTarget?.id);
  }, [doctor, selectedDate, appointments, rescheduleTarget]);

  const morningSlots = useMemo(
    () => dayResult.slots.filter((s) => timeToMinutes(s.startTime) < 12 * 60),
    [dayResult.slots]
  );
  const afternoonSlots = useMemo(
    () => dayResult.slots.filter((s) => timeToMinutes(s.startTime) >= 12 * 60),
    [dayResult.slots]
  );

  if (!open || !doctor) return null;

  const isRescheduling = Boolean(rescheduleTarget);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedTime) {
      setError('Please choose an available time slot.');
      return;
    }

    if (isRescheduling && rescheduleTarget) {
      const res = rescheduleAppointment(rescheduleTarget.id, selectedDate, selectedTime, mode);
      if (!res.ok) {
        setError(res.error || 'Could not reschedule appointment.');
        return;
      }
      setConfirmed(res.data!);
      onBooked?.(res.data!);
    } else {
      const res = bookAppointment({
        doctorId: doctor.id,
        date: selectedDate,
        startTime: selectedTime,
        mode,
        reason,
        symptoms,
      });
      if (!res.ok) {
        setError(res.error || 'Could not confirm booking.');
        return;
      }
      setConfirmed(res.data!);
      onBooked?.(res.data!);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2933]/40 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isRescheduling ? 'Reschedule appointment' : 'Book appointment'}
    >
      <div className="bg-white border border-[#E1E7EC] rounded-xl w-full max-w-2xl my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E1E7EC]">
          <div className="flex items-center gap-3.5 min-w-0">
            <DoctorAvatar name={doctor.fullName} avatarUrl={doctor.avatarUrl} size="md" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#0F2933] truncate">
                {isRescheduling ? 'Reschedule appointment' : doctor.fullName}
              </h2>
              <p className="text-sm text-[#485F69] truncate">
                {isRescheduling ? doctor.fullName : doctor.specialty}
                <span aria-hidden="true" className="mx-1.5 text-[#9AAAB2]">·</span>
                <span className="font-mono tabular-nums">{doctor.slotDurationMinutes} min</span>
                <span aria-hidden="true" className="mx-1.5 text-[#9AAAB2]">·</span>
                <span className="font-mono tabular-nums">{formatCurrency(doctor.consultationFee)}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking dialog"
            className="p-1.5 text-[#6E828B] hover:text-[#0F2933] rounded-md hover:bg-[#EEF2F5] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmed ? (
          <div className="p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-semibold text-[#0F2933]">
              {isRescheduling ? 'Appointment rescheduled' : 'Appointment confirmed'}
            </h3>
            <p className="text-sm text-[#485F69] mt-1">
              Reference code:{' '}
              <span className="font-mono font-medium text-[#0F2933]">{confirmed.referenceCode}</span>
            </p>

            <div className="mt-6 max-w-md mx-auto bg-[#F6F8FA] border border-[#E1E7EC] rounded-xl p-5 text-left space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[#6E828B]">Doctor</span>
                <span className="font-medium text-[#0F2933]">{confirmed.doctorName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E828B]">Date</span>
                <span className="font-mono text-[#0F2933] tabular-nums">
                  {formatDateReadable(confirmed.date, { includeWeekday: true })}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E828B]">Time</span>
                <span className="font-mono text-[#0F2933] tabular-nums">
                  {formatTime12(confirmed.startTime)} – {formatTime12(confirmed.endTime)}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#6E828B]">Visit type</span>
                <span className="text-[#0F2933]">
                  {confirmed.mode === 'video' ? 'Video consultation' : `In-person (${doctor.room})`}
                </span>
              </div>
              <div className="flex justify-between gap-4 pt-2 border-t border-[#E1E7EC]">
                <span className="text-[#6E828B]">Consultation fee</span>
                <span className="font-mono font-medium text-[#0F2933] tabular-nums">
                  {formatCurrency(confirmed.fee)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#0B6B6B] hover:bg-[#085454] text-white text-sm font-medium rounded-lg transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {error && (
              <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
                {error}
              </div>
            )}

            {/* Consultation mode */}
            <div>
              <span className="block text-sm font-medium text-[#0F2933] mb-2">Consultation mode</span>
              <div className="grid grid-cols-2 gap-3">
                {doctor.modes.includes('in-person') && (
                  <button
                    type="button"
                    onClick={() => setMode('in-person')}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-sm font-medium transition-colors text-left ${
                      mode === 'in-person'
                        ? 'border-[#0B6B6B] bg-[#EAF4F4] text-[#0F2933]'
                        : 'border-[#CBD5DC] bg-white text-[#485F69] hover:border-[#0B6B6B]'
                    }`}
                  >
                    <Building2 className="w-4 h-4 shrink-0 text-[#0B6B6B]" />
                    <div className="min-w-0">
                      <div>In-person visit</div>
                      <div className="text-xs font-normal text-[#6E828B] truncate">{doctor.room}</div>
                    </div>
                  </button>
                )}
                {doctor.modes.includes('video') && (
                  <button
                    type="button"
                    onClick={() => setMode('video')}
                    className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-sm font-medium transition-colors text-left ${
                      mode === 'video'
                        ? 'border-[#0B6B6B] bg-[#EAF4F4] text-[#0F2933]'
                        : 'border-[#CBD5DC] bg-white text-[#485F69] hover:border-[#0B6B6B]'
                    }`}
                  >
                    <Video className="w-4 h-4 shrink-0 text-[#0B6B6B]" />
                    <div className="min-w-0">
                      <div>Video consultation</div>
                      <div className="text-xs font-normal text-[#6E828B] truncate">Online clinic room</div>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* 14-day horizontal date selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-[#0F2933] inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#6E828B]" />
                  Select date
                </span>
                <span className="text-xs text-[#6E828B] font-mono">
                  {formatDateReadable(selectedDate, { includeWeekday: true })}
                </span>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-2">
                {upcomingDates.map((d) => {
                  const res = getSlotsForDoctorDate(doctor, d.iso, appointments, rescheduleTarget?.id);
                  const openCount = res.slots.filter((s) => s.available).length;
                  const active = selectedDate === d.iso;

                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d.iso);
                        setSelectedTime('');
                        setError('');
                      }}
                      className={`flex flex-col items-center justify-center min-w-[68px] py-2.5 px-2 rounded-lg border transition-colors shrink-0 ${
                        active
                          ? 'bg-[#0B6B6B] border-[#0B6B6B] text-white'
                          : openCount === 0
                            ? 'bg-[#F6F8FA] border-[#E1E7EC] text-[#9AAAB2]'
                            : 'bg-white border-[#CBD5DC] text-[#0F2933] hover:border-[#0B6B6B]'
                      }`}
                    >
                      <span className={`text-[11px] font-medium ${active ? 'text-white/80' : 'text-[#6E828B]'}`}>
                        {d.isToday ? 'Today' : d.dayShort}
                      </span>
                      <span className="font-mono text-base font-medium tabular-nums mt-0.5">
                        {d.dayNum}
                      </span>
                      <span className={`text-[11px] font-mono tabular-nums mt-0.5 ${active ? 'text-white/90' : openCount > 0 ? 'text-[#0B6B6B]' : 'text-[#9AAAB2]'}`}>
                        {res.blockedReason ? 'Off' : res.isClosed ? 'Closed' : `${openCount} open`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Available time slots */}
            <div>
              <span className="text-sm font-medium text-[#0F2933] inline-flex items-center gap-1.5 mb-2.5">
                <Clock className="w-4 h-4 text-[#6E828B]" />
                Available time slots
              </span>

              {dayResult.blockedReason ? (
                <div className="p-5 bg-[#F6F8FA] border border-[#E1E7EC] rounded-lg text-sm text-[#485F69]">
                  {doctor.fullName} is unavailable on this date ({dayResult.blockedReason}). Please select another day.
                </div>
              ) : dayResult.isClosed ? (
                <div className="p-5 bg-[#F6F8FA] border border-[#E1E7EC] rounded-lg text-sm text-[#485F69]">
                  Clinic hours are closed on this day. Please pick another date above.
                </div>
              ) : (
                <div className="space-y-4">
                  {morningSlots.length > 0 && (
                    <div>
                      <div className="text-xs text-[#6E828B] mb-2">Morning</div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {morningSlots.map((slot) => {
                          const isSelected = selectedTime === slot.startTime;
                          return (
                            <button
                              key={slot.startTime}
                              type="button"
                              disabled={!slot.available}
                              onClick={() => {
                                setSelectedTime(slot.startTime);
                                setError('');
                              }}
                              className={`h-10 rounded-lg border text-xs font-mono tabular-nums transition-colors ${
                                isSelected
                                  ? 'bg-[#0B6B6B] border-[#0B6B6B] text-white font-medium'
                                  : slot.available
                                    ? 'bg-white border-[#CBD5DC] text-[#0F2933] hover:border-[#0B6B6B]'
                                    : 'bg-[#F6F8FA] border-[#E1E7EC] text-[#9AAAB2] line-through cursor-not-allowed'
                              }`}
                            >
                              {formatTime12(slot.startTime)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {afternoonSlots.length > 0 && (
                    <div>
                      <div className="text-xs text-[#6E828B] mb-2">Afternoon</div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {afternoonSlots.map((slot) => {
                          const isSelected = selectedTime === slot.startTime;
                          return (
                            <button
                              key={slot.startTime}
                              type="button"
                              disabled={!slot.available}
                              onClick={() => {
                                setSelectedTime(slot.startTime);
                                setError('');
                              }}
                              className={`h-10 rounded-lg border text-xs font-mono tabular-nums transition-colors ${
                                isSelected
                                  ? 'bg-[#0B6B6B] border-[#0B6B6B] text-white font-medium'
                                  : slot.available
                                    ? 'bg-white border-[#CBD5DC] text-[#0F2933] hover:border-[#0B6B6B]'
                                    : 'bg-[#F6F8FA] border-[#E1E7EC] text-[#9AAAB2] line-through cursor-not-allowed'
                              }`}
                            >
                              {formatTime12(slot.startTime)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {dayResult.slots.every((s) => !s.available) && (
                    <p className="text-sm text-[#485F69]">
                      All slots for this date are booked or have passed. Please choose another day.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Visit reason & notes (only when creating a new booking) */}
            {!isRescheduling && (
              <div className="space-y-4 pt-2 border-t border-[#E1E7EC]">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">
                    Reason for visit
                  </label>
                  <input
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Annual checkup, persistent cough, lab review"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">
                    Symptoms or notes for the doctor (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="Duration of symptoms, current medications, or questions to cover."
                    className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] resize-none"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-[#E1E7EC]">
              <div className="text-sm text-[#485F69]">
                {selectedTime ? (
                  <span>
                    Selected:{' '}
                    <span className="font-mono font-medium text-[#0F2933] tabular-nums">
                      {formatDateReadable(selectedDate, { short: true })} · {formatTime12(selectedTime)}
                    </span>
                  </span>
                ) : (
                  <span>Select an available slot to continue</span>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-[#485F69] border border-[#CBD5DC] hover:text-[#0F2933] rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!selectedTime}
                  className="px-5 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] disabled:bg-[#CBD5DC] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
                >
                  {isRescheduling ? 'Confirm Reschedule' : 'Confirm Booking'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

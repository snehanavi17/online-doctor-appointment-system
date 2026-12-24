import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Printer, RotateCcw, X, XCircle } from 'lucide-react';
import { useClinic } from '../store/ClinicContext';
import { Appointment, DoctorProfile, PatientProfile } from '../types';
import { formatCurrency, formatDateReadable, formatTime12 } from '../utils/scheduling';

interface VisitDetailModalProps {
  appointment: Appointment | null;
  viewerRole: 'patient' | 'doctor';
  onClose: () => void;
  onReschedule?: (appointment: Appointment) => void;
  onBookAgain?: (doctor: DoctorProfile) => void;
}

export function VisitDetailModal({
  appointment,
  viewerRole,
  onClose,
  onReschedule,
  onBookAgain,
}: VisitDetailModalProps) {
  const { doctors, patients, cancelAppointment, completeAppointment } = useClinic();
  const [actionMode, setActionMode] = useState<'none' | 'complete' | 'cancel'>('none');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [followUpPlan, setFollowUpPlan] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    setActionMode('none');
    setClinicalNotes(appointment?.clinicalNotes ?? '');
    setFollowUpPlan(appointment?.followUpPlan ?? '');
    setCancelReason('');
  }, [appointment]);

  useEffect(() => {
    if (!appointment) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [appointment, onClose]);

  if (!appointment) return null;

  const doctor = doctors.find((d) => d.id === appointment.doctorId);
  const patient: PatientProfile | undefined = patients.find((p) => p.id === appointment.patientId);

  const statusMeta =
    appointment.status === 'completed'
      ? { label: 'Completed', className: 'text-emerald-700' }
      : appointment.status === 'cancelled'
        ? { label: 'Cancelled', className: 'text-red-700' }
        : { label: 'Upcoming', className: 'text-[#0B6B6B]' };

  const handleComplete = (e: React.FormEvent) => {
    e.preventDefault();
    completeAppointment(appointment.id, clinicalNotes, followUpPlan);
    setActionMode('none');
    onClose();
  };

  const handleCancel = (e: React.FormEvent) => {
    e.preventDefault();
    cancelAppointment(
      appointment.id,
      cancelReason || (viewerRole === 'doctor' ? 'Cancelled by physician.' : 'Cancelled by patient.')
    );
    setActionMode('none');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2933]/40 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Appointment details"
    >
      <div
        id="printable-visit-summary"
        className="bg-white border border-[#E1E7EC] rounded-xl w-full max-w-xl my-auto max-h-[92vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#E1E7EC]">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#6E828B]">
              <span className="font-mono font-medium text-[#0F2933]">{appointment.referenceCode}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${statusMeta.className}`}>{statusMeta.label}</span>
              <span aria-hidden="true">·</span>
              <span>{appointment.mode === 'video' ? 'Video visit' : 'In-person visit'}</span>
            </div>
            <h2 className="font-display text-xl font-semibold text-[#0F2933] mt-1">
              {appointment.reason}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close appointment details"
            className="p-1.5 text-[#6E828B] hover:text-[#0F2933] rounded-md hover:bg-[#EEF2F5] transition-colors shrink-0 print:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 gap-y-4 gap-x-6 text-sm">
            <div>
              <div className="text-xs text-[#6E828B]">Date</div>
              <div className="font-mono text-[#0F2933] tabular-nums mt-0.5">
                {formatDateReadable(appointment.date, { includeWeekday: true })}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E828B]">Time</div>
              <div className="font-mono text-[#0F2933] tabular-nums mt-0.5">
                {formatTime12(appointment.startTime)} – {formatTime12(appointment.endTime)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E828B]">Physician</div>
              <div className="font-medium text-[#0F2933] mt-0.5">{appointment.doctorName}</div>
              <div className="text-xs text-[#6E828B]">{appointment.doctorSpecialty}</div>
            </div>
            <div>
              <div className="text-xs text-[#6E828B]">Patient</div>
              <div className="font-medium text-[#0F2933] mt-0.5">{appointment.patientName}</div>
              <div className="text-xs text-[#6E828B]">{appointment.patientEmail}</div>
            </div>
            <div>
              <div className="text-xs text-[#6E828B]">Consultation fee</div>
              <div className="font-mono text-[#0F2933] tabular-nums mt-0.5">
                {formatCurrency(appointment.fee)}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#6E828B]">Location / channel</div>
              <div className="text-[#0F2933] mt-0.5">
                {appointment.mode === 'video' ? 'Online video link' : doctor?.room || 'Main Clinic'}
              </div>
            </div>
          </div>

          {viewerRole === 'doctor' && patient && (
            <div className="pt-4 border-t border-[#E1E7EC]">
              <h3 className="text-xs font-medium text-[#6E828B] mb-2">Patient chart summary</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div>
                  <span className="text-[#6E828B] text-xs block">Date of birth</span>
                  <span className="font-mono tabular-nums text-[#0F2933]">{patient.dateOfBirth || '—'}</span>
                </div>
                <div>
                  <span className="text-[#6E828B] text-xs block">Blood group</span>
                  <span className="text-[#0F2933]">{patient.bloodGroup}</span>
                </div>
                <div>
                  <span className="text-[#6E828B] text-xs block">Allergies</span>
                  <span className="text-[#0F2933]">{patient.allergies}</span>
                </div>
              </div>
            </div>
          )}

          {appointment.symptoms && (
            <div className="pt-4 border-t border-[#E1E7EC]">
              <h3 className="text-xs font-medium text-[#6E828B] mb-1.5">Symptoms & patient notes</h3>
              <p className="text-sm text-[#485F69] leading-relaxed">{appointment.symptoms}</p>
            </div>
          )}

          {appointment.status === 'completed' && (
            <div className="pt-4 border-t border-[#E1E7EC] space-y-4">
              <div>
                <h3 className="text-xs font-medium text-[#6E828B] mb-1.5">Clinical notes</h3>
                <p className="text-sm text-[#0F2933] leading-relaxed">
                  {appointment.clinicalNotes || 'No notes recorded.'}
                </p>
              </div>
              <div>
                <h3 className="text-xs font-medium text-[#6E828B] mb-1.5">Follow-up plan</h3>
                <p className="text-sm text-[#0F2933] leading-relaxed">
                  {appointment.followUpPlan || 'No follow-up specified.'}
                </p>
              </div>
            </div>
          )}

          {appointment.status === 'cancelled' && appointment.cancellationReason && (
            <div className="pt-4 border-t border-[#E1E7EC]">
              <h3 className="text-xs font-medium text-red-700 mb-1">Cancellation note</h3>
              <p className="text-sm text-[#485F69]">{appointment.cancellationReason}</p>
            </div>
          )}

          {/* Complete visit form (Doctor) */}
          {actionMode === 'complete' && viewerRole === 'doctor' && (
            <form onSubmit={handleComplete} className="pt-4 border-t border-[#E1E7EC] space-y-4 print:hidden">
              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1">
                  Clinical notes & assessment
                </label>
                <textarea
                  rows={3}
                  required
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  placeholder="Vitals, exam observations, diagnosis, and medications discussed..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1">
                  Follow-up instructions
                </label>
                <textarea
                  rows={2}
                  value={followUpPlan}
                  onChange={(e) => setFollowUpPlan(e.target.value)}
                  placeholder="Recommended labs, prescriptions, or next visit timeframe..."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] resize-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode('none')}
                  className="px-4 py-2 text-sm font-medium text-[#485F69] border border-[#CBD5DC] rounded-lg"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg"
                >
                  Save & Complete Visit
                </button>
              </div>
            </form>
          )}

          {/* Cancel form */}
          {actionMode === 'cancel' && (
            <form onSubmit={handleCancel} className="pt-4 border-t border-[#E1E7EC] space-y-3 print:hidden">
              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1">
                  Reason for cancellation (optional)
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Schedule conflict, symptoms resolved, etc."
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActionMode('none')}
                  className="px-4 py-2 text-sm font-medium text-[#485F69] border border-[#CBD5DC] rounded-lg"
                >
                  Keep Appointment
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-red-700 hover:bg-red-800 rounded-lg"
                >
                  Confirm Cancellation
                </button>
              </div>
            </form>
          )}

          {/* Default action bar */}
          {actionMode === 'none' && (
            <div className="pt-4 border-t border-[#E1E7EC] flex flex-wrap items-center justify-between gap-3 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#485F69] hover:text-[#0F2933] border border-[#CBD5DC] rounded-lg transition-colors"
              >
                <Printer className="w-4 h-4" />
                Print Summary
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {appointment.status === 'upcoming' && viewerRole === 'patient' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActionMode('cancel')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancel
                    </button>
                    {onReschedule && (
                      <button
                        type="button"
                        onClick={() => onReschedule(appointment)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors"
                      >
                        <Calendar className="w-4 h-4" />
                        Reschedule
                      </button>
                    )}
                  </>
                )}

                {appointment.status === 'upcoming' && viewerRole === 'doctor' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setActionMode('cancel')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionMode('complete')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Complete Visit
                    </button>
                  </>
                )}

                {appointment.status !== 'upcoming' && viewerRole === 'patient' && doctor && onBookAgain && (
                  <button
                    type="button"
                    onClick={() => onBookAgain(doctor)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Book Again
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

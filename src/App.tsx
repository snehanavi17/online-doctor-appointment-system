import { useState } from 'react';
import { ClinicProvider, useClinic } from './store/ClinicContext';
import { Appointment, DoctorProfile } from './types';
import { LandingPage } from './components/LandingPage';
import { AuthModal, AuthTab } from './components/AuthModal';
import { BookingModal } from './components/BookingModal';
import { VisitDetailModal } from './components/VisitDetailModal';
import { PatientDashboard } from './components/PatientDashboard';
import { DoctorDashboard } from './components/DoctorDashboard';
import { ToastContainer } from './components/Toast';

function ClinicApp() {
  const { currentUser, doctors } = useClinic();

  const [authModal, setAuthModal] = useState<{ open: boolean; tab: AuthTab }>({
    open: false,
    tab: 'signin',
  });
  const [pendingDoctorId, setPendingDoctorId] = useState<string | null>(null);

  const [bookingDoctor, setBookingDoctor] = useState<DoctorProfile | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [inspectedAppointment, setInspectedAppointment] = useState<Appointment | null>(null);

  const handleOpenAuth = (tab: AuthTab) => {
    setAuthModal({ open: true, tab });
  };

  const handleSelectDoctorFromLanding = (doctor: DoctorProfile) => {
    setPendingDoctorId(doctor.id);
    setAuthModal({ open: true, tab: 'signin' });
  };

  const handleAuthSuccess = (role: 'patient' | 'doctor') => {
    if (role === 'patient' && pendingDoctorId) {
      const targetDoc = doctors.find((d) => d.id === pendingDoctorId);
      if (targetDoc) {
        setRescheduleTarget(null);
        setBookingDoctor(targetDoc);
      }
    }
    setPendingDoctorId(null);
  };

  const handleBookDoctor = (doctor: DoctorProfile) => {
    setRescheduleTarget(null);
    setBookingDoctor(doctor);
  };

  const handleRescheduleAppointment = (appointment: Appointment) => {
    const targetDoc = doctors.find((d) => d.id === appointment.doctorId);
    if (!targetDoc) return;
    setInspectedAppointment(null);
    setRescheduleTarget(appointment);
    setBookingDoctor(targetDoc);
  };

  const handleBookAgain = (doctor: DoctorProfile) => {
    setInspectedAppointment(null);
    setRescheduleTarget(null);
    setBookingDoctor(doctor);
  };

  return (
    <>
      {!currentUser && (
        <LandingPage
          onOpenAuth={handleOpenAuth}
          onSelectDoctorToBook={handleSelectDoctorFromLanding}
        />
      )}

      {currentUser?.role === 'patient' && (
        <PatientDashboard
          key={currentUser.id}
          patient={currentUser}
          onBookDoctor={handleBookDoctor}
          onInspectAppointment={setInspectedAppointment}
          onRescheduleAppointment={handleRescheduleAppointment}
        />
      )}

      {currentUser?.role === 'doctor' && (
        <DoctorDashboard
          key={currentUser.id}
          doctor={currentUser}
          onInspectAppointment={setInspectedAppointment}
        />
      )}

      <AuthModal
        open={authModal.open}
        initialTab={authModal.tab}
        onClose={() => {
          setAuthModal((prev) => ({ ...prev, open: false }));
          setPendingDoctorId(null);
        }}
        onSuccess={handleAuthSuccess}
      />

      <BookingModal
        open={Boolean(bookingDoctor)}
        doctor={bookingDoctor}
        rescheduleTarget={rescheduleTarget}
        onClose={() => {
          setBookingDoctor(null);
          setRescheduleTarget(null);
        }}
      />

      <VisitDetailModal
        appointment={inspectedAppointment}
        viewerRole={currentUser?.role ?? 'patient'}
        onClose={() => setInspectedAppointment(null)}
        onReschedule={handleRescheduleAppointment}
        onBookAgain={handleBookAgain}
      />

      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <ClinicProvider>
      <ClinicApp />
    </ClinicProvider>
  );
}

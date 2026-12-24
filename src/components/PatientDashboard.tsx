import React, { useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CalendarPlus,
  Clock,
  History,
  LayoutDashboard,
  LogOut,
  Search,
  User,
  Video,
  Menu,
  X,
} from 'lucide-react';
import { useClinic } from '../store/ClinicContext';
import { Appointment, AppointmentStatus, ConsultationMode, DoctorProfile, PatientProfile } from '../types';
import {
  countOpenSlotsThisWeek,
  formatCurrency,
  formatDateReadable,
  formatRelativeDate,
  formatTime12,
  getNextAvailableSlot,
  sortAppointmentsAsc,
  sortAppointmentsDesc,
} from '../utils/scheduling';
import { DoctorAvatar } from './DoctorAvatar';

type PatientTab = 'overview' | 'book' | 'history' | 'profile';

interface PatientDashboardProps {
  patient: PatientProfile;
  onBookDoctor: (doctor: DoctorProfile) => void;
  onInspectAppointment: (appointment: Appointment) => void;
  onRescheduleAppointment: (appointment: Appointment) => void;
}

export function PatientDashboard({
  patient,
  onBookDoctor,
  onInspectAppointment,
  onRescheduleAppointment,
}: PatientDashboardProps) {
  const { doctors, appointments, signOut, updatePatientProfile } = useClinic();
  const [activeTab, setActiveTab] = useState<PatientTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Booking directory filters
  const [docSearch, setDocSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('All');
  const [modeFilter, setModeFilter] = useState<'all' | ConsultationMode>('all');

  // History filters
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [historySearch, setHistorySearch] = useState('');

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    fullName: patient.fullName,
    phone: patient.phone,
    dateOfBirth: patient.dateOfBirth,
    gender: patient.gender,
    bloodGroup: patient.bloodGroup,
    allergies: patient.allergies,
    emergencyContact: patient.emergencyContact,
    insuranceProvider: patient.insuranceProvider,
    insuranceId: patient.insuranceId,
  });

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.patientId === patient.id),
    [appointments, patient.id]
  );

  const upcomingAppointments = useMemo(
    () => myAppointments.filter((a) => a.status === 'upcoming').sort(sortAppointmentsAsc),
    [myAppointments]
  );
  const completedAppointments = useMemo(
    () => myAppointments.filter((a) => a.status === 'completed').sort(sortAppointmentsDesc),
    [myAppointments]
  );
  const cancelledAppointments = useMemo(
    () => myAppointments.filter((a) => a.status === 'cancelled').sort(sortAppointmentsDesc),
    [myAppointments]
  );

  const specialties = useMemo(
    () => ['All', ...Array.from(new Set(doctors.map((d) => d.specialty))).sort()],
    [doctors]
  );

  const filteredDoctors = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    return doctors.filter((doc) => {
      const matchSpec = specFilter === 'All' || doc.specialty === specFilter;
      const matchMode = modeFilter === 'all' || doc.modes.includes(modeFilter);
      const matchQ =
        !q ||
        doc.fullName.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.languages.some((l) => l.toLowerCase().includes(q));
      return matchSpec && matchMode && matchQ;
    });
  }, [doctors, docSearch, specFilter, modeFilter]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return myAppointments
      .filter((a) => {
        const matchStatus = statusFilter === 'all' || a.status === statusFilter;
        const matchQ =
          !q ||
          a.doctorName.toLowerCase().includes(q) ||
          a.doctorSpecialty.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          a.referenceCode.toLowerCase().includes(q);
        return matchStatus && matchQ;
      })
      .sort(sortAppointmentsDesc);
  }, [myAppointments, statusFilter, historySearch]);

  const nextVisit = upcomingAppointments[0] ?? null;

  const navItems: { id: PatientTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'book', label: 'Book Appointment', icon: CalendarPlus },
    { id: 'history', label: 'Appointment History', icon: History },
    { id: 'profile', label: 'Health Profile', icon: User },
  ];

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updatePatientProfile(patient.id, profileForm);
  };

  const renderStatusText = (status: AppointmentStatus) => {
    if (status === 'completed') return <span className="text-emerald-700 font-medium">Completed</span>;
    if (status === 'cancelled') return <span className="text-red-700 font-medium">Cancelled</span>;
    return <span className="text-[#0B6B6B] font-medium">Upcoming</span>;
  };

  const selectTab = (tab: PatientTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const currentTabLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'Overview';

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F2933] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E1E7EC] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E1E7EC]">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F2933] whitespace-nowrap">
            Harborview Care
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EAF4F4] text-[#0B6B6B]'
                    : 'text-[#485F69] hover:bg-[#F6F8FA] hover:text-[#0F2933]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E1E7EC]">
          <div className="px-3 mb-3">
            <div className="text-sm font-medium text-[#0F2933] truncate">{patient.fullName}</div>
            <div className="text-xs text-[#6E828B] truncate">Patient · {patient.email}</div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#485F69] hover:text-[#0F2933] hover:bg-[#F6F8FA] rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0F2933]/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col border-r border-[#E1E7EC]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#E1E7EC]">
              <span className="font-display text-lg font-bold tracking-tight">Harborview Care</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation"
                className="p-1.5 text-[#485F69]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      active ? 'bg-[#EAF4F4] text-[#0B6B6B]' : 'text-[#485F69] hover:bg-[#F6F8FA]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E1E7EC]">
              <div className="px-3 mb-2 text-sm font-medium truncate">{patient.fullName}</div>
              <button
                type="button"
                onClick={signOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#485F69] hover:bg-[#F6F8FA] rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E1E7EC] px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 text-[#485F69] hover:text-[#0F2933] rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#6E828B] hidden sm:inline">Patient Portal</span>
              <span className="text-[#CBD5DC] hidden sm:inline">/</span>
              <span className="font-semibold text-[#0F2933] truncate">{currentTabLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('book')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-4 h-4" />
            Book Visit
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1160px] w-full mx-auto">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  Welcome, {patient.fullName.split(' ')[0]}
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  Manage your upcoming consultations, browse open doctor schedules, and review past visits.
                </p>
              </div>

              {/* Next appointment spotlight */}
              {nextVisit ? (
                <section className="bg-white border border-[#E1E7EC] rounded-xl p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#0B6B6B] mb-1">
                        Next upcoming appointment · {nextVisit.referenceCode}
                      </div>
                      <h2 className="font-display text-xl font-semibold text-[#0F2933]">
                        {nextVisit.doctorName}
                        <span className="font-normal text-[#485F69] text-base ml-2">
                          {nextVisit.doctorSpecialty}
                        </span>
                      </h2>
                      <p className="text-sm text-[#485F69] mt-1">{nextVisit.reason}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-mono text-[#0F2933] tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-[#6E828B]" />
                          {formatRelativeDate(nextVisit.date)} ({formatDateReadable(nextVisit.date, { short: true })})
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-[#6E828B]" />
                          {formatTime12(nextVisit.startTime)} – {formatTime12(nextVisit.endTime)}
                        </span>
                        <span className="font-sans text-[#485F69]">
                          {nextVisit.mode === 'video' ? 'Video consultation' : 'In-person visit'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRescheduleAppointment(nextVisit)}
                        className="px-4 py-2 text-sm font-medium text-[#0F2933] bg-white border border-[#CBD5DC] hover:border-[#0B6B6B] rounded-lg transition-colors whitespace-nowrap"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectAppointment(nextVisit)}
                        className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </section>
              ) : (
                <section className="bg-white border border-[#E1E7EC] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F2933]">
                      No upcoming appointments scheduled
                    </h2>
                    <p className="text-sm text-[#485F69] mt-1">
                      Book an in-person or video consultation from any registered physician&apos;s live calendar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('book')}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Find a Doctor
                  </button>
                </section>
              )}

              {/* Metrics row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E1E7EC] rounded-xl overflow-hidden">
                <div className="px-6 py-5 border-b sm:border-b-0 sm:border-r border-[#E1E7EC]">
                  <div className="text-xs text-[#6E828B]">Upcoming visits</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {upcomingAppointments.length}
                  </div>
                </div>
                <div className="px-6 py-5 border-b sm:border-b-0 sm:border-r border-[#E1E7EC]">
                  <div className="text-xs text-[#6E828B]">Completed consultations</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {completedAppointments.length}
                  </div>
                </div>
                <div className="px-6 py-5">
                  <div className="text-xs text-[#6E828B]">Cancelled visits</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {cancelledAppointments.length}
                  </div>
                </div>
              </div>

              {/* Recent appointment history */}
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold text-[#0F2933]">
                    Recent appointment history
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-sm font-medium text-[#0B6B6B] hover:underline"
                  >
                    View all
                  </button>
                </div>

                {myAppointments.length === 0 ? (
                  <div className="bg-white border border-[#E1E7EC] rounded-xl p-10 text-center text-sm text-[#485F69]">
                    Your visit history will appear here after you book your first appointment.
                  </div>
                ) : (
                  <div className="bg-white border border-[#E1E7EC] rounded-xl overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E1E7EC] text-left text-xs font-medium text-[#6E828B]">
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4">Physician</th>
                          <th className="py-3 px-4">Reason</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Fee</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1E7EC]">
                        {[...myAppointments]
                          .sort(sortAppointmentsDesc)
                          .slice(0, 5)
                          .map((apt) => (
                            <tr key={apt.id} className="hover:bg-[#F6F8FA]/80 transition-colors">
                              <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#0F2933] whitespace-nowrap">
                                {formatDateReadable(apt.date, { short: true })} · {formatTime12(apt.startTime)}
                              </td>
                              <td className="py-3 px-4">
                                <div className="font-medium text-[#0F2933] whitespace-nowrap">{apt.doctorName}</div>
                                <div className="text-xs text-[#6E828B]">{apt.doctorSpecialty}</div>
                              </td>
                              <td className="py-3 px-4 text-[#485F69] max-w-[220px] truncate">{apt.reason}</td>
                              <td className="py-3 px-4 whitespace-nowrap">{renderStatusText(apt.status)}</td>
                              <td className="py-3 px-4 font-mono tabular-nums text-right text-[#0F2933]">
                                {formatCurrency(apt.fee)}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  onClick={() => onInspectAppointment(apt)}
                                  className="text-xs font-medium text-[#0B6B6B] hover:underline whitespace-nowrap"
                                >
                                  Details
                                </button>
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'book' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  Book an appointment
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  All time slots reflect each physician&apos;s live availability and exclude already booked times.
                </p>
              </div>

              <div className="flex flex-col md:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#6E828B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={docSearch}
                    onChange={(e) => setDocSearch(e.target.value)}
                    placeholder="Search doctor name, specialty, or language..."
                    className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <select
                  value={specFilter}
                  onChange={(e) => setSpecFilter(e.target.value)}
                  aria-label="Filter by specialty"
                  className="h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                >
                  {specialties.map((s) => (
                    <option key={s} value={s}>
                      {s === 'All' ? 'All specialties' : s}
                    </option>
                  ))}
                </select>
                <select
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value as 'all' | ConsultationMode)}
                  aria-label="Filter by consultation mode"
                  className="h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                >
                  <option value="all">Any visit mode</option>
                  <option value="in-person">In-person</option>
                  <option value="video">Video visit</option>
                </select>
              </div>

              {filteredDoctors.length === 0 ? (
                <div className="bg-white border border-[#E1E7EC] rounded-xl p-12 text-center">
                  <p className="font-medium text-[#0F2933]">No matching doctors found</p>
                  <p className="text-sm text-[#485F69] mt-1">Adjust your search or specialty filter.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredDoctors.map((doc) => {
                    const nextSlot = getNextAvailableSlot(doc, appointments);
                    const openCount = countOpenSlotsThisWeek(doc, appointments);
                    return (
                      <article
                        key={doc.id}
                        className="bg-white border border-[#E1E7EC] rounded-xl p-6 flex flex-col justify-between gap-5"
                      >
                        <div className="flex items-start gap-4">
                          <DoctorAvatar name={doc.fullName} avatarUrl={doc.avatarUrl} size="lg" />
                          <div className="min-w-0 flex-1">
                            <h2 className="font-display text-lg font-semibold text-[#0F2933] truncate">
                              {doc.fullName}
                            </h2>
                            <p className="text-sm text-[#485F69] mt-0.5">
                              {doc.specialty} · <span className="tabular-nums">{doc.yearsExperience} yrs</span> ·{' '}
                              <span className="font-mono tabular-nums">{formatCurrency(doc.consultationFee)}</span>
                            </p>
                            <p className="text-xs text-[#6E828B] mt-1 truncate">{doc.education}</p>
                            <p className="text-sm text-[#485F69] mt-2.5 line-clamp-2">{doc.bio}</p>
                            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E828B]">
                              {doc.modes.includes('in-person') && (
                                <span className="inline-flex items-center gap-1">
                                  <Building2 className="w-3.5 h-3.5" />
                                  In-person
                                </span>
                              )}
                              {doc.modes.includes('video') && (
                                <span className="inline-flex items-center gap-1">
                                  <Video className="w-3.5 h-3.5" />
                                  Video
                                </span>
                              )}
                              <span>{doc.languages.join(', ')}</span>
                              <span className="font-mono tabular-nums">{doc.slotDurationMinutes}m slot</span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-[#E1E7EC] flex items-center justify-between gap-4">
                          <div className="text-xs">
                            <div className="text-[#6E828B]">Next open slot</div>
                            {nextSlot ? (
                              <div className="font-mono text-[#0F2933] font-medium tabular-nums mt-0.5">
                                {formatRelativeDate(nextSlot.date)} · {formatTime12(nextSlot.startTime)}
                                <span className="font-sans font-normal text-[#6E828B] ml-1.5">
                                  ({openCount} this week)
                                </span>
                              </div>
                            ) : (
                              <div className="text-[#6E828B] mt-0.5">Currently fully booked</div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => onBookDoctor(doc)}
                            className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
                          >
                            Choose Slot
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  Appointment history
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  Review past clinical notes, print visit summaries, or reschedule upcoming consultations.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-1 p-1 bg-[#EEF2F5] rounded-lg overflow-x-auto w-fit">
                  {(
                    [
                      { id: 'all', label: `All (${myAppointments.length})` },
                      { id: 'upcoming', label: `Upcoming (${upcomingAppointments.length})` },
                      { id: 'completed', label: `Completed (${completedAppointments.length})` },
                      { id: 'cancelled', label: `Cancelled (${cancelledAppointments.length})` },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setStatusFilter(item.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        statusFilter === item.id
                          ? 'bg-white text-[#0F2933] shadow-xs'
                          : 'text-[#485F69] hover:text-[#0F2933]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div className="relative sm:w-64">
                  <Search className="w-4 h-4 text-[#6E828B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                    placeholder="Search visits or code..."
                    className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="bg-white border border-[#E1E7EC] rounded-xl p-12 text-center">
                  <p className="font-medium text-[#0F2933]">No appointments in this view</p>
                  <p className="text-sm text-[#485F69] mt-1">
                    Try switching status tabs or book a new appointment.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-[#E1E7EC] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E1E7EC] text-left text-xs font-medium text-[#6E828B]">
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Physician</th>
                        <th className="py-3 px-4">Mode</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Fee</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E7EC]">
                      {filteredHistory.map((apt) => (
                        <tr key={apt.id} className="hover:bg-[#F6F8FA]/80 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs text-[#485F69] whitespace-nowrap">
                            {apt.referenceCode}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#0F2933] whitespace-nowrap">
                            {formatDateReadable(apt.date, { short: true })} · {formatTime12(apt.startTime)}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#0F2933] whitespace-nowrap">{apt.doctorName}</div>
                            <div className="text-xs text-[#6E828B]">{apt.doctorSpecialty}</div>
                          </td>
                          <td className="py-3.5 px-4 text-[#485F69] whitespace-nowrap">
                            {apt.mode === 'video' ? 'Video' : 'In-person'}
                          </td>
                          <td className="py-3.5 px-4 text-[#485F69] max-w-[200px] truncate">{apt.reason}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">{renderStatusText(apt.status)}</td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-right text-[#0F2933]">
                            {formatCurrency(apt.fee)}
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-3">
                            {apt.status === 'upcoming' && (
                              <button
                                type="button"
                                onClick={() => onRescheduleAppointment(apt)}
                                className="text-xs font-medium text-[#485F69] hover:text-[#0F2933]"
                              >
                                Reschedule
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onInspectAppointment(apt)}
                              className="text-xs font-medium text-[#0B6B6B] hover:underline"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  Health profile
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  This information is shared with your physicians when reviewing upcoming consultations.
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="bg-white border border-[#E1E7EC] rounded-xl p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Full name</label>
                    <input
                      type="text"
                      required
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Phone</label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Date of birth</label>
                    <input
                      type="date"
                      value={profileForm.dateOfBirth}
                      onChange={(e) => setProfileForm((p) => ({ ...p, dateOfBirth: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg font-mono tabular-nums focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Gender</label>
                    <select
                      value={profileForm.gender}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          gender: e.target.value as PatientProfile['gender'],
                        }))
                      }
                      className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    >
                      <option value="Female">Female</option>
                      <option value="Male">Male</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Blood group</label>
                    <input
                      type="text"
                      value={profileForm.bloodGroup}
                      onChange={(e) => setProfileForm((p) => ({ ...p, bloodGroup: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Known allergies</label>
                  <input
                    type="text"
                    value={profileForm.allergies}
                    onChange={(e) => setProfileForm((p) => ({ ...p, allergies: e.target.value }))}
                    className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Emergency contact</label>
                  <input
                    type="text"
                    value={profileForm.emergencyContact}
                    onChange={(e) => setProfileForm((p) => ({ ...p, emergencyContact: e.target.value }))}
                    className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Insurance provider</label>
                    <input
                      type="text"
                      value={profileForm.insuranceProvider}
                      onChange={(e) => setProfileForm((p) => ({ ...p, insuranceProvider: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Insurance member ID</label>
                    <input
                      type="text"
                      value={profileForm.insuranceId}
                      onChange={(e) => setProfileForm((p) => ({ ...p, insuranceId: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg font-mono focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors"
                  >
                    Save Profile
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

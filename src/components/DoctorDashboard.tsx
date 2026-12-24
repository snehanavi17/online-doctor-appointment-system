import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CalendarX2,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import { useClinic } from '../store/ClinicContext';
import {
  Appointment,
  AppointmentStatus,
  BlockedDate,
  ConsultationMode,
  DoctorProfile,
  SPECIALTIES,
  WEEKDAY_ORDER,
  WeekdayKey,
  WeeklySchedule,
} from '../types';
import {
  countOpenSlotsThisWeek,
  formatCurrency,
  formatDateReadable,
  formatRelativeDate,
  formatTime12,
  generateId,
  getTodayISO,
  minutesToTime,
  sortAppointmentsAsc,
  sortAppointmentsDesc,
  timeToMinutes,
} from '../utils/scheduling';
import { DoctorAvatar } from './DoctorAvatar';

type DoctorTab = 'overview' | 'appointments' | 'availability' | 'profile';

interface DoctorDashboardProps {
  doctor: DoctorProfile;
  onInspectAppointment: (appointment: Appointment) => void;
}

export function DoctorDashboard({ doctor, onInspectAppointment }: DoctorDashboardProps) {
  const { appointments, signOut, updateDoctorAvailability, updateDoctorProfile } = useClinic();
  const [activeTab, setActiveTab] = useState<DoctorTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Appointment ledger filters
  const [statusFilter, setStatusFilter] = useState<'all' | AppointmentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Availability draft state
  const [draftSchedule, setDraftSchedule] = useState<WeeklySchedule>(doctor.schedule);
  const [draftSlotDuration, setDraftSlotDuration] = useState<DoctorProfile['slotDurationMinutes']>(
    doctor.slotDurationMinutes
  );
  const [draftFee, setDraftFee] = useState<string>(String(doctor.consultationFee));
  const [draftModes, setDraftModes] = useState<ConsultationMode[]>(doctor.modes);
  const [draftBlockedDates, setDraftBlockedDates] = useState<BlockedDate[]>(doctor.blockedDates);
  const [previewDay, setPreviewDay] = useState<WeekdayKey>('mon');
  const [newBlockDate, setNewBlockDate] = useState('');
  const [newBlockReason, setNewBlockReason] = useState('');
  const [availabilityDirty, setAvailabilityDirty] = useState(false);

  // Profile draft state
  const [profileForm, setProfileForm] = useState({
    fullName: doctor.fullName,
    specialty: doctor.specialty,
    licenseNumber: doctor.licenseNumber,
    yearsExperience: String(doctor.yearsExperience),
    phone: doctor.phone,
    room: doctor.room,
    education: doctor.education,
    languages: doctor.languages.join(', '),
    bio: doctor.bio,
  });

  useEffect(() => {
    setDraftSchedule(doctor.schedule);
    setDraftSlotDuration(doctor.slotDurationMinutes);
    setDraftFee(String(doctor.consultationFee));
    setDraftModes(doctor.modes);
    setDraftBlockedDates(doctor.blockedDates);
    setAvailabilityDirty(false);
  }, [doctor.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const myAppointments = useMemo(
    () => appointments.filter((a) => a.doctorId === doctor.id),
    [appointments, doctor.id]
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

  const openSlots7d = useMemo(
    () => countOpenSlotsThisWeek(doctor, appointments),
    [doctor, appointments]
  );

  const totalCompletedRevenue = useMemo(
    () => completedAppointments.reduce((sum, a) => sum + a.fee, 0),
    [completedAppointments]
  );

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return myAppointments
      .filter((a) => {
        const matchStatus = statusFilter === 'all' || a.status === statusFilter;
        const matchQ =
          !q ||
          a.patientName.toLowerCase().includes(q) ||
          a.patientEmail.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q) ||
          a.referenceCode.toLowerCase().includes(q);
        return matchStatus && matchQ;
      })
      .sort((a, b) =>
        statusFilter === 'upcoming' ? sortAppointmentsAsc(a, b) : sortAppointmentsDesc(a, b)
      );
  }, [myAppointments, statusFilter, searchQuery]);

  // Live preview slots computed from draft schedule
  const previewSlots = useMemo(() => {
    const day = draftSchedule[previewDay];
    if (!day || !day.enabled) return [];
    const startMin = timeToMinutes(day.start);
    const endMin = timeToMinutes(day.end);
    const hasBreak =
      day.breakStart && day.breakEnd && timeToMinutes(day.breakEnd) > timeToMinutes(day.breakStart);
    const breakStart = hasBreak ? timeToMinutes(day.breakStart!) : -1;
    const breakEnd = hasBreak ? timeToMinutes(day.breakEnd!) : -1;

    const list: string[] = [];
    for (let t = startMin; t + draftSlotDuration <= endMin; t += draftSlotDuration) {
      if (hasBreak && t < breakEnd && t + draftSlotDuration > breakStart) continue;
      list.push(minutesToTime(t));
    }
    return list;
  }, [draftSchedule, previewDay, draftSlotDuration]);

  const updateDay = (key: WeekdayKey, patch: Partial<WeeklySchedule[WeekdayKey]>) => {
    setDraftSchedule((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
    setAvailabilityDirty(true);
  };

  const toggleMode = (mode: ConsultationMode) => {
    setDraftModes((prev) => {
      if (prev.includes(mode)) {
        if (prev.length === 1) return prev; // keep at least one mode
        return prev.filter((m) => m !== mode);
      }
      return [...prev, mode];
    });
    setAvailabilityDirty(true);
  };

  const handleAddBlockedDate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockDate) return;
    if (draftBlockedDates.some((b) => b.date === newBlockDate)) return;
    const next: BlockedDate = {
      id: generateId('blk'),
      date: newBlockDate,
      reason: newBlockReason.trim() || 'Time off',
    };
    const updated = [...draftBlockedDates, next].sort((a, b) => a.date.localeCompare(b.date));
    setDraftBlockedDates(updated);
    setNewBlockDate('');
    setNewBlockReason('');
    setAvailabilityDirty(true);
  };

  const handleRemoveBlockedDate = (id: string) => {
    setDraftBlockedDates((prev) => prev.filter((b) => b.id !== id));
    setAvailabilityDirty(true);
  };

  const handleSaveAvailability = () => {
    updateDoctorAvailability(doctor.id, {
      schedule: draftSchedule,
      slotDurationMinutes: draftSlotDuration,
      consultationFee: Math.max(0, Number(draftFee) || doctor.consultationFee),
      modes: draftModes,
      blockedDates: draftBlockedDates,
    });
    setAvailabilityDirty(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateDoctorProfile(doctor.id, {
      fullName: profileForm.fullName.trim(),
      specialty: profileForm.specialty,
      licenseNumber: profileForm.licenseNumber.trim().toUpperCase(),
      yearsExperience: Math.max(0, Number(profileForm.yearsExperience) || 0),
      phone: profileForm.phone.trim(),
      room: profileForm.room.trim(),
      education: profileForm.education.trim(),
      languages: profileForm.languages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      bio: profileForm.bio.trim(),
    });
  };

  const renderStatusText = (status: AppointmentStatus) => {
    if (status === 'completed') return <span className="text-emerald-700 font-medium">Completed</span>;
    if (status === 'cancelled') return <span className="text-red-700 font-medium">Cancelled</span>;
    return <span className="text-[#0B6B6B] font-medium">Upcoming</span>;
  };

  const navItems: { id: DoctorTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'appointments', label: 'Appointments', icon: History },
    { id: 'availability', label: 'Availability', icon: CalendarClock },
    { id: 'profile', label: 'Doctor Profile', icon: UserCog },
  ];

  const selectTab = (tab: DoctorTab) => {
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
          <div className="flex items-center gap-3 px-2 mb-3">
            <DoctorAvatar name={doctor.fullName} avatarUrl={doctor.avatarUrl} size="sm" />
            <div className="min-w-0">
              <div className="text-sm font-medium text-[#0F2933] truncate">{doctor.fullName}</div>
              <div className="text-xs text-[#6E828B] truncate">{doctor.specialty}</div>
            </div>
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
              <div className="px-3 mb-2 text-sm font-medium truncate">{doctor.fullName}</div>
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
              <span className="text-[#6E828B] hidden sm:inline">Doctor Portal</span>
              <span className="text-[#CBD5DC] hidden sm:inline">/</span>
              <span className="font-semibold text-[#0F2933] truncate">{currentTabLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('availability')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <CalendarClock className="w-4 h-4" />
            Manage Hours
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-[1160px] w-full mx-auto">
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  {doctor.fullName}
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  {doctor.specialty} · {doctor.room} · License{' '}
                  <span className="font-mono">{doctor.licenseNumber}</span>
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E1E7EC] rounded-xl overflow-hidden">
                <div className="px-6 py-5 border-b lg:border-b-0 border-r border-[#E1E7EC]">
                  <div className="text-xs text-[#6E828B]">Upcoming visits</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {upcomingAppointments.length}
                  </div>
                </div>
                <div className="px-6 py-5 border-b lg:border-b-0 lg:border-r border-[#E1E7EC]">
                  <div className="text-xs text-[#6E828B]">Completed visits</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {completedAppointments.length}
                  </div>
                </div>
                <div className="px-6 py-5 border-r border-[#E1E7EC]">
                  <div className="text-xs text-[#6E828B]">Open slots next 7 days</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {openSlots7d}
                  </div>
                </div>
                <div className="px-6 py-5">
                  <div className="text-xs text-[#6E828B]">Completed visit fees</div>
                  <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums mt-1">
                    {formatCurrency(totalCompletedRevenue)}
                  </div>
                </div>
              </div>

              {/* Upcoming patient queue */}
              <section>
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display text-lg font-semibold text-[#0F2933]">
                    Upcoming patient schedule
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('upcoming');
                      setActiveTab('appointments');
                    }}
                    className="text-sm font-medium text-[#0B6B6B] hover:underline"
                  >
                    View all
                  </button>
                </div>

                {upcomingAppointments.length === 0 ? (
                  <div className="bg-white border border-[#E1E7EC] rounded-xl p-10 text-center text-sm text-[#485F69]">
                    No upcoming patient bookings on your calendar right now.
                  </div>
                ) : (
                  <div className="bg-white border border-[#E1E7EC] rounded-xl divide-y divide-[#E1E7EC]">
                    {upcomingAppointments.slice(0, 5).map((apt) => (
                      <div
                        key={apt.id}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F6F8FA]/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs font-mono text-[#0B6B6B] tabular-nums">
                            <span>{formatRelativeDate(apt.date)}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {formatTime12(apt.startTime)} – {formatTime12(apt.endTime)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-sans text-[#6E828B]">
                              {apt.mode === 'video' ? 'Video visit' : 'In-person'}
                            </span>
                          </div>
                          <div className="font-medium text-[#0F2933] mt-1">{apt.patientName}</div>
                          <div className="text-sm text-[#485F69] truncate">{apt.reason}</div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onInspectAppointment(apt)}
                            className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap"
                          >
                            Review & Complete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Recent completed */}
              <section>
                <h2 className="font-display text-lg font-semibold text-[#0F2933] mb-4">
                  Recent completed consultations
                </h2>
                {completedAppointments.length === 0 ? (
                  <div className="bg-white border border-[#E1E7EC] rounded-xl p-8 text-center text-sm text-[#485F69]">
                    Completed consultations and recorded clinical notes will appear here.
                  </div>
                ) : (
                  <div className="bg-white border border-[#E1E7EC] rounded-xl overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#E1E7EC] text-left text-xs font-medium text-[#6E828B]">
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Patient</th>
                          <th className="py-3 px-4">Reason</th>
                          <th className="py-3 px-4 text-right">Fee</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E1E7EC]">
                        {completedAppointments.slice(0, 5).map((apt) => (
                          <tr key={apt.id} className="hover:bg-[#F6F8FA]/80">
                            <td className="py-3 px-4 font-mono text-xs tabular-nums text-[#0F2933] whitespace-nowrap">
                              {formatDateReadable(apt.date, { short: true })}
                            </td>
                            <td className="py-3 px-4 font-medium text-[#0F2933] whitespace-nowrap">
                              {apt.patientName}
                            </td>
                            <td className="py-3 px-4 text-[#485F69] max-w-[260px] truncate">
                              {apt.reason}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-right text-[#0F2933]">
                              {formatCurrency(apt.fee)}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => onInspectAppointment(apt)}
                                className="text-xs font-medium text-[#0B6B6B] hover:underline"
                              >
                                Notes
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

          {activeTab === 'appointments' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  Appointments & history
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  Inspect patient chart summaries, record clinical notes, or manage cancellations.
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
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search patient or code..."
                    className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              {filteredAppointments.length === 0 ? (
                <div className="bg-white border border-[#E1E7EC] rounded-xl p-12 text-center text-sm text-[#485F69]">
                  No appointments match the selected filter.
                </div>
              ) : (
                <div className="bg-white border border-[#E1E7EC] rounded-xl overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[#E1E7EC] text-left text-xs font-medium text-[#6E828B]">
                        <th className="py-3 px-4">Reference</th>
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Patient</th>
                        <th className="py-3 px-4">Mode</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Fee</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E1E7EC]">
                      {filteredAppointments.map((apt) => (
                        <tr key={apt.id} className="hover:bg-[#F6F8FA]/80">
                          <td className="py-3.5 px-4 font-mono text-xs text-[#485F69] whitespace-nowrap">
                            {apt.referenceCode}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-[#0F2933] whitespace-nowrap">
                            {formatDateReadable(apt.date, { short: true })} · {formatTime12(apt.startTime)}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#0F2933] whitespace-nowrap">{apt.patientName}</div>
                            <div className="text-xs text-[#6E828B]">{apt.patientEmail}</div>
                          </td>
                          <td className="py-3.5 px-4 text-[#485F69] whitespace-nowrap">
                            {apt.mode === 'video' ? 'Video' : 'In-person'}
                          </td>
                          <td className="py-3.5 px-4 text-[#485F69] max-w-[200px] truncate">{apt.reason}</td>
                          <td className="py-3.5 px-4 whitespace-nowrap">{renderStatusText(apt.status)}</td>
                          <td className="py-3.5 px-4 font-mono tabular-nums text-right text-[#0F2933]">
                            {formatCurrency(apt.fee)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => onInspectAppointment(apt)}
                              className="text-xs font-medium text-[#0B6B6B] hover:underline whitespace-nowrap"
                            >
                              {apt.status === 'upcoming' ? 'Manage' : 'View Notes'}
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

          {activeTab === 'availability' && (
            <div className="space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                    Availability management
                  </h1>
                  <p className="text-sm text-[#485F69] mt-1">
                    Configure weekly clinic hours, break windows, slot duration, and blocked dates. Changes update patient booking instantly.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleSaveAvailability}
                  disabled={!availabilityDirty}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] disabled:bg-[#CBD5DC] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {availabilityDirty ? 'Save Availability' : 'Saved'}
                </button>
              </div>

              {/* Consultation settings */}
              <section className="bg-white border border-[#E1E7EC] rounded-xl p-6">
                <h2 className="font-display text-base font-semibold text-[#0F2933] mb-4">
                  Session defaults
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1.5">
                      Slot duration
                    </label>
                    <select
                      value={draftSlotDuration}
                      onChange={(e) => {
                        setDraftSlotDuration(
                          Number(e.target.value) as DoctorProfile['slotDurationMinutes']
                        );
                        setAvailabilityDirty(true);
                      }}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    >
                      <option value={15}>15 minutes</option>
                      <option value={20}>20 minutes</option>
                      <option value={30}>30 minutes</option>
                      <option value={45}>45 minutes</option>
                      <option value={60}>60 minutes</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1.5">
                      Consultation fee ($)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={draftFee}
                      onChange={(e) => {
                        setDraftFee(e.target.value);
                        setAvailabilityDirty(true);
                      }}
                      className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-[#0F2933] mb-1.5">
                      Accepted visit modes
                    </span>
                    <div className="flex items-center gap-4 h-10">
                      <label className="inline-flex items-center gap-2 text-sm text-[#485F69] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftModes.includes('in-person')}
                          onChange={() => toggleMode('in-person')}
                          className="accent-[#0B6B6B] w-4 h-4"
                        />
                        In-person
                      </label>
                      <label className="inline-flex items-center gap-2 text-sm text-[#485F69] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draftModes.includes('video')}
                          onChange={() => toggleMode('video')}
                          className="accent-[#0B6B6B] w-4 h-4"
                        />
                        Video
                      </label>
                    </div>
                  </div>
                </div>
              </section>

              {/* Weekly hours + live preview */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <section className="xl:col-span-8 bg-white border border-[#E1E7EC] rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#E1E7EC]">
                    <h2 className="font-display text-base font-semibold text-[#0F2933]">
                      Weekly clinic schedule
                    </h2>
                  </div>

                  <div className="divide-y divide-[#E1E7EC]">
                    {WEEKDAY_ORDER.map(({ key, label }) => {
                      const day = draftSchedule[key];
                      return (
                        <div
                          key={key}
                          className="px-6 py-4 flex flex-col sm:flex-row sm:items-center gap-4"
                        >
                          <div className="flex items-center gap-3 w-36 shrink-0">
                            <input
                              type="checkbox"
                              id={`day-${key}`}
                              checked={day.enabled}
                              onChange={(e) => updateDay(key, { enabled: e.target.checked })}
                              className="accent-[#0B6B6B] w-4 h-4 cursor-pointer"
                            />
                            <label
                              htmlFor={`day-${key}`}
                              className={`text-sm font-medium cursor-pointer ${
                                day.enabled ? 'text-[#0F2933]' : 'text-[#9AAAB2]'
                              }`}
                            >
                              {label}
                            </label>
                          </div>

                          {day.enabled ? (
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#6E828B] flex-1">
                              <div className="flex items-center gap-1.5">
                                <span>Hours</span>
                                <input
                                  type="time"
                                  value={day.start}
                                  onChange={(e) => updateDay(key, { start: e.target.value })}
                                  className="h-9 px-2 text-xs font-mono text-[#0F2933] border border-[#CBD5DC] rounded-md"
                                />
                                <span>to</span>
                                <input
                                  type="time"
                                  value={day.end}
                                  onChange={(e) => updateDay(key, { end: e.target.value })}
                                  className="h-9 px-2 text-xs font-mono text-[#0F2933] border border-[#CBD5DC] rounded-md"
                                />
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span>Break</span>
                                <input
                                  type="time"
                                  value={day.breakStart ?? ''}
                                  onChange={(e) =>
                                    updateDay(key, { breakStart: e.target.value || undefined })
                                  }
                                  className="h-9 px-2 text-xs font-mono text-[#0F2933] border border-[#CBD5DC] rounded-md"
                                />
                                <span>to</span>
                                <input
                                  type="time"
                                  value={day.breakEnd ?? ''}
                                  onChange={(e) =>
                                    updateDay(key, { breakEnd: e.target.value || undefined })
                                  }
                                  className="h-9 px-2 text-xs font-mono text-[#0F2933] border border-[#CBD5DC] rounded-md"
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-sm text-[#9AAAB2]">Unavailable</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section className="xl:col-span-4 bg-white border border-[#E1E7EC] rounded-xl p-6">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h2 className="font-display text-base font-semibold text-[#0F2933]">
                      Generated slots preview
                    </h2>
                    <select
                      value={previewDay}
                      onChange={(e) => setPreviewDay(e.target.value as WeekdayKey)}
                      aria-label="Preview weekday"
                      className="h-8 px-2 text-xs bg-white border border-[#CBD5DC] rounded-md"
                    >
                      {WEEKDAY_ORDER.map((w) => (
                        <option key={w.key} value={w.key}>
                          {w.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {previewSlots.length === 0 ? (
                    <p className="text-sm text-[#6E828B] py-4">
                      No bookable slots generated for this day.
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-[#6E828B] mb-3 font-mono tabular-nums">
                        {previewSlots.length} slots · {draftSlotDuration} min each
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {previewSlots.map((slot) => (
                          <div
                            key={slot}
                            className="py-1.5 text-center text-xs font-mono tabular-nums text-[#0F2933] bg-[#F6F8FA] border border-[#E1E7EC] rounded-md"
                          >
                            {formatTime12(slot)}
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>
              </div>

              {/* Blocked dates / time off */}
              <section className="bg-white border border-[#E1E7EC] rounded-xl p-6 space-y-5">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#0F2933]">
                    Blocked dates & time off
                  </h2>
                  <p className="text-sm text-[#485F69] mt-0.5">
                    Block holidays, conferences, or personal leave so patients cannot book on those dates.
                  </p>
                </div>

                <form onSubmit={handleAddBlockedDate} className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="date"
                    required
                    min={getTodayISO()}
                    value={newBlockDate}
                    onChange={(e) => setNewBlockDate(e.target.value)}
                    className="h-10 px-3 text-sm font-mono tabular-nums border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                  <input
                    type="text"
                    value={newBlockReason}
                    onChange={(e) => setNewBlockReason(e.target.value)}
                    placeholder="Reason (e.g. Medical conference, Vacation)"
                    className="flex-1 h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 h-10 text-sm font-medium text-[#0F2933] bg-white border border-[#CBD5DC] hover:border-[#0B6B6B] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Block Date
                  </button>
                </form>

                {draftBlockedDates.length === 0 ? (
                  <div className="flex items-center gap-2.5 text-sm text-[#6E828B] pt-1">
                    <CalendarX2 className="w-4 h-4" />
                    No blocked dates configured.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E1E7EC] border-t border-[#E1E7EC]">
                    {draftBlockedDates.map((b) => (
                      <div key={b.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                          <span className="font-mono text-[#0F2933] tabular-nums">
                            {formatDateReadable(b.date, { includeWeekday: true })}
                          </span>
                          <span className="text-[#485F69]">{b.reason}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveBlockedDate(b.id)}
                          aria-label={`Remove blocked date ${b.date}`}
                          className="p-1.5 text-[#6E828B] hover:text-red-700 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="max-w-2xl space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0F2933]">
                  Doctor profile
                </h1>
                <p className="text-sm text-[#485F69] mt-1">
                  Updates appear immediately on the public clinic directory and patient booking pages.
                </p>
              </div>

              <form onSubmit={handleSaveProfile} className="bg-white border border-[#E1E7EC] rounded-xl p-6 space-y-5">
                <div className="flex items-center gap-4 pb-4 border-b border-[#E1E7EC]">
                  <DoctorAvatar name={doctor.fullName} avatarUrl={doctor.avatarUrl} size="lg" />
                  <div>
                    <div className="font-display font-semibold text-[#0F2933]">{doctor.fullName}</div>
                    <div className="text-sm text-[#6E828B]">{doctor.email}</div>
                  </div>
                </div>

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
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Specialty</label>
                    <select
                      value={profileForm.specialty}
                      onChange={(e) => setProfileForm((p) => ({ ...p, specialty: e.target.value }))}
                      className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    >
                      {SPECIALTIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">License ID</label>
                    <input
                      type="text"
                      required
                      value={profileForm.licenseNumber}
                      onChange={(e) => setProfileForm((p) => ({ ...p, licenseNumber: e.target.value }))}
                      className="w-full h-10 px-3 text-sm font-mono border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Years experience</label>
                    <input
                      type="number"
                      min={0}
                      value={profileForm.yearsExperience}
                      onChange={(e) => setProfileForm((p) => ({ ...p, yearsExperience: e.target.value }))}
                      className="w-full h-10 px-3 text-sm font-mono tabular-nums border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Education</label>
                    <input
                      type="text"
                      value={profileForm.education}
                      onChange={(e) => setProfileForm((p) => ({ ...p, education: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-[#0F2933] mb-1">Clinic room / wing</label>
                    <input
                      type="text"
                      value={profileForm.room}
                      onChange={(e) => setProfileForm((p) => ({ ...p, room: e.target.value }))}
                      className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Languages (comma-separated)</label>
                  <input
                    type="text"
                    value={profileForm.languages}
                    onChange={(e) => setProfileForm((p) => ({ ...p, languages: e.target.value }))}
                    className="w-full h-10 px-3 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Practice bio</label>
                  <textarea
                    rows={3}
                    value={profileForm.bio}
                    onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] resize-none"
                  />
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

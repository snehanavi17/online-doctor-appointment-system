import { useMemo, useState } from 'react';
import { ArrowRight, Calendar, Search, Video, Building2 } from 'lucide-react';
import { useClinic } from '../store/ClinicContext';
import { HERO_CLINIC_IMAGE } from '../data/seed';
import { DoctorProfile } from '../types';
import {
  countOpenSlotsThisWeek,
  formatCurrency,
  formatRelativeDate,
  formatTime12,
  getNextAvailableSlot,
} from '../utils/scheduling';
import { DoctorAvatar } from './DoctorAvatar';
import { AuthTab } from './AuthModal';

interface LandingPageProps {
  onOpenAuth: (tab: AuthTab) => void;
  onSelectDoctorToBook: (doctor: DoctorProfile) => void;
}

export function LandingPage({ onOpenAuth, onSelectDoctorToBook }: LandingPageProps) {
  const { doctors, appointments } = useClinic();
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialty))).sort();
    return ['All', ...unique];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const matchesSpec = selectedSpecialty === 'All' || doc.specialty === selectedSpecialty;
      const matchesQuery =
        !q ||
        doc.fullName.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.bio.toLowerCase().includes(q) ||
        doc.languages.some((l) => l.toLowerCase().includes(q));
      return matchesSpec && matchesQuery;
    });
  }, [doctors, selectedSpecialty, searchQuery]);

  const totalOpenSlots = useMemo(
    () => doctors.reduce((acc, doc) => acc + countOpenSlotsThisWeek(doc, appointments), 0),
    [doctors, appointments]
  );

  const totalCompletedVisits = useMemo(
    () => appointments.filter((a) => a.status === 'completed').length,
    [appointments]
  );

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F2933] flex flex-col">
      {/* Top Bar Contract: exactly 3 zones */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E1E7EC]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-[#0F2933] whitespace-nowrap shrink-0"
          >
            Harborview Care
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#485F69]">
            <a
              href="#doctors"
              className="hover:text-[#0F2933] transition-colors whitespace-nowrap shrink-0"
            >
              Doctors
            </a>
            <a
              href="#workflow"
              className="hover:text-[#0F2933] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('doctor')}
              className="hover:text-[#0F2933] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              For Doctors
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('signin')}
              className="hover:text-[#0F2933] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onOpenAuth('patient')}
            className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            Book Visit
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Split Hero */}
        <section className="max-w-[1200px] mx-auto px-6 pt-12 pb-10 lg:pt-16 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-sm font-medium text-[#0B6B6B] mb-4">
                  Outpatient Scheduling & Care Records
                </p>
                <h1 className="font-display text-[clamp(2.25rem,4vw,3.4rem)] font-bold leading-[1.08] tracking-tight text-[#0F2933] text-balance max-w-xl">
                  Thoughtful medical appointments, booked in real time.
                </h1>
                <p className="mt-5 text-base leading-relaxed text-[#485F69] max-w-lg">
                  Browse registered physicians by specialty, choose an open in-person or video slot
                  directly from each doctor&apos;s live schedule, and keep your complete visit history
                  in one organized place.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#doctors"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Doctors
                  <ArrowRight className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="inline-flex items-center px-5 py-3 text-sm font-medium text-[#0F2933] bg-white border border-[#CBD5DC] hover:border-[#0B6B6B] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In to Portal
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[#E1E7EC] bg-[#E4ECEF]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_CLINIC_IMAGE}
                    alt="Sunlit outpatient reception lobby at Harborview Care"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#EAF4F4] to-[#DCE7EB]">
                    <Calendar className="w-10 h-10 text-[#0B6B6B] mb-3" />
                    <p className="font-display font-semibold text-[#0F2933]">Harborview Care Clinic</p>
                    <p className="text-sm text-[#485F69] mt-1">Same-week appointments across specialties</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-width 4-column clinic strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border-y border-[#E1E7EC] bg-white rounded-xl overflow-hidden border-x">
            <div className="px-6 py-5 border-b lg:border-b-0 border-r border-[#E1E7EC]">
              <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums">
                {doctors.length}
              </div>
              <div className="text-sm text-[#485F69] mt-1">Registered doctors</div>
            </div>
            <div className="px-6 py-5 border-b lg:border-b-0 lg:border-r border-[#E1E7EC]">
              <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums">
                {totalOpenSlots}
              </div>
              <div className="text-sm text-[#485F69] mt-1">Open slots next 7 days</div>
            </div>
            <div className="px-6 py-5 border-r border-[#E1E7EC]">
              <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums">
                {specialties.length - 1}
              </div>
              <div className="text-sm text-[#485F69] mt-1">Medical specialties</div>
            </div>
            <div className="px-6 py-5">
              <div className="font-mono text-2xl font-medium text-[#0F2933] tabular-nums">
                {totalCompletedVisits}
              </div>
              <div className="text-sm text-[#485F69] mt-1">Completed visits logged</div>
            </div>
          </div>
        </section>

        {/* Live Doctor Directory */}
        <section id="doctors" className="max-w-[1200px] mx-auto px-6 py-14">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2933]">
                Available physicians
              </h2>
              <p className="text-sm sm:text-base text-[#485F69] mt-2">
                Select a doctor to view open times and schedule an in-person or video consultation.
              </p>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-[#6E828B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search doctor or specialty..."
                aria-label="Search doctor or specialty"
                className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mb-8">
            {specialties.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => setSelectedSpecialty(spec)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  selectedSpecialty === spec
                    ? 'bg-[#0F2933] text-white'
                    : 'bg-white text-[#485F69] border border-[#E1E7EC] hover:border-[#CBD5DC] hover:text-[#0F2933]'
                }`}
              >
                {spec}
              </button>
            ))}
          </div>

          {filteredDoctors.length === 0 ? (
            <div className="bg-white border border-[#E1E7EC] rounded-xl p-12 text-center">
              <p className="font-medium text-[#0F2933]">No doctors match your search</p>
              <p className="text-sm text-[#485F69] mt-1">
                Try clearing your filter or searching a different specialty.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedSpecialty('All');
                }}
                className="mt-4 px-4 py-2 text-sm font-medium text-[#0B6B6B] border border-[#CBD5DC] rounded-lg hover:border-[#0B6B6B]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredDoctors.map((doc) => {
                const nextSlot = getNextAvailableSlot(doc, appointments);
                const openCount = countOpenSlotsThisWeek(doc, appointments);

                return (
                  <article
                    key={doc.id}
                    className="bg-white border border-[#E1E7EC] rounded-xl p-6 flex flex-col justify-between gap-6"
                  >
                    <div className="flex items-start gap-4">
                      <DoctorAvatar name={doc.fullName} avatarUrl={doc.avatarUrl} size="lg" />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-lg font-semibold text-[#0F2933] truncate">
                          {doc.fullName}
                        </h3>
                        <p className="text-sm text-[#485F69] mt-0.5">
                          {doc.specialty}
                          <span aria-hidden="true" className="mx-1.5 text-[#9AAAB2]">·</span>
                          <span className="tabular-nums">{doc.yearsExperience} yrs exp</span>
                          <span aria-hidden="true" className="mx-1.5 text-[#9AAAB2]">·</span>
                          <span className="font-mono tabular-nums">{formatCurrency(doc.consultationFee)}</span>
                        </p>
                        <p className="text-sm text-[#485F69] mt-3 leading-relaxed line-clamp-2">
                          {doc.bio}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E828B]">
                          {doc.modes.includes('in-person') && (
                            <span className="inline-flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5" />
                              In-person
                            </span>
                          )}
                          {doc.modes.includes('video') && (
                            <span className="inline-flex items-center gap-1.5">
                              <Video className="w-3.5 h-3.5" />
                              Video visit
                            </span>
                          )}
                          <span>{doc.languages.join(', ')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#E1E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="text-sm">
                        <div className="text-[#6E828B] text-xs">Next available</div>
                        {nextSlot ? (
                          <div className="font-medium text-[#0F2933] mt-0.5 font-mono tabular-nums text-[13px]">
                            {formatRelativeDate(nextSlot.date)} · {formatTime12(nextSlot.startTime)}
                            <span className="font-sans font-normal text-[#6E828B] ml-2">
                              ({openCount} open this week)
                            </span>
                          </div>
                        ) : (
                          <div className="text-[#485F69] mt-0.5">No open slots in the next 3 weeks</div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectDoctorToBook(doc)}
                        className="px-4 py-2 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        Book Slot
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* How It Works */}
        <section id="workflow" className="border-t border-[#E1E7EC] bg-white">
          <div className="max-w-[1200px] mx-auto px-6 py-16">
            <div className="max-w-xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2933]">
                Built for both patients and physicians
              </h2>
              <p className="text-sm sm:text-base text-[#485F69] mt-2">
                A unified scheduling record keeps clinic hours, visit bookings, and clinical notes in sync.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
              <div>
                <div className="font-mono text-sm font-medium text-[#0B6B6B] mb-2">01</div>
                <h3 className="font-display text-lg font-semibold text-[#0F2933]">
                  Register your account
                </h3>
                <p className="text-sm text-[#485F69] mt-2 leading-relaxed">
                  Sign up as a patient to store health profile details, or register as a doctor with
                  specialty, license ID, fee, and visit modes.
                </p>
              </div>
              <div>
                <div className="font-mono text-sm font-medium text-[#0B6B6B] mb-2">02</div>
                <h3 className="font-display text-lg font-semibold text-[#0F2933]">
                  Manage live availability
                </h3>
                <p className="text-sm text-[#485F69] mt-2 leading-relaxed">
                  Doctors configure weekly hours, break windows, slot lengths, and blocked dates.
                  Booked times lock automatically to prevent double booking.
                </p>
              </div>
              <div>
                <div className="font-mono text-sm font-medium text-[#0B6B6B] mb-2">03</div>
                <h3 className="font-display text-lg font-semibold text-[#0F2933]">
                  Track appointment history
                </h3>
                <p className="text-sm text-[#485F69] mt-2 leading-relaxed">
                  Reschedule or cancel upcoming visits anytime. Completed consultations record
                  doctor notes, follow-up instructions, and printable summaries.
                </p>
              </div>
            </div>

            <div className="mt-14 pt-10 border-t border-[#E1E7EC] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0F2933]">
                  Ready to manage your schedule or book a visit?
                </h3>
                <p className="text-sm text-[#485F69] mt-1">
                  Create a new patient or doctor account, or test the portal with a preloaded profile.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAuth('patient')}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-[#0B6B6B] hover:bg-[#085454] rounded-lg transition-colors whitespace-nowrap"
                >
                  Register as Patient
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('doctor')}
                  className="px-4 py-2.5 text-sm font-medium text-[#0F2933] bg-white border border-[#CBD5DC] hover:border-[#0B6B6B] rounded-lg transition-colors whitespace-nowrap"
                >
                  Register as Doctor
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E1E7EC] bg-[#F6F8FA]">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#6E828B]">
          <span>© {new Date().getFullYear()} Harborview Care</span>
          <div className="flex items-center gap-6">
            <a href="#doctors" className="hover:text-[#0F2933] transition-colors">
              Doctors
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('patient')}
              className="hover:text-[#0F2933] transition-colors"
            >
              Patient Registration
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('doctor')}
              className="hover:text-[#0F2933] transition-colors"
            >
              Doctor Registration
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

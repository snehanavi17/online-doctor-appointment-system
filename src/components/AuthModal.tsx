import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import { useClinic } from '../store/ClinicContext';
import { ConsultationMode, DoctorProfile, PatientProfile, SPECIALTIES } from '../types';

export type AuthTab = 'signin' | 'patient' | 'doctor';

interface AuthModalProps {
  open: boolean;
  initialTab: AuthTab;
  onClose: () => void;
  onSuccess?: (role: 'patient' | 'doctor') => void;
}

export function AuthModal({ open, initialTab, onClose, onSuccess }: AuthModalProps) {
  const { signIn, registerPatient, registerDoctor, switchDemoAccount, doctors, patients } = useClinic();
  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  // Sign in fields
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  // Patient registration fields
  const [pName, setPName] = useState('');
  const [pEmail, setPEmail] = useState('');
  const [pPassword, setPPassword] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pDob, setPDob] = useState('1992-05-15');
  const [pGender, setPGender] = useState<PatientProfile['gender']>('Prefer not to say');
  const [pBloodGroup, setPBloodGroup] = useState('');
  const [pAllergies, setPAllergies] = useState('');
  const [pInsurance, setPInsurance] = useState('');

  // Doctor registration fields
  const [dName, setDName] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dPassword, setDPassword] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dSpecialty, setDSpecialty] = useState<string>(SPECIALTIES[0]);
  const [dLicense, setDLicense] = useState('');
  const [dExperience, setDExperience] = useState('8');
  const [dFee, setDFee] = useState('150');
  const [dSlotDuration, setDSlotDuration] = useState<DoctorProfile['slotDurationMinutes']>(30);
  const [dModes, setDModes] = useState<ConsultationMode[]>(['in-person', 'video']);
  const [dLanguages, setDLanguages] = useState('English');
  const [dEducation, setDEducation] = useState('');
  const [dRoom, setDRoom] = useState('');
  const [dBio, setDBio] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setError('');
      setShowPassword(false);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleMode = (mode: ConsultationMode) => {
    setDModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = signIn(signInEmail, signInPassword);
    if (!result.ok) {
      setError(result.error || 'Could not sign in.');
      return;
    }
    onSuccess?.(result.data!.role);
    onClose();
  };

  const handlePatientRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = registerPatient({
      fullName: pName,
      email: pEmail,
      password: pPassword,
      phone: pPhone,
      dateOfBirth: pDob,
      gender: pGender,
      bloodGroup: pBloodGroup,
      allergies: pAllergies,
      insuranceProvider: pInsurance,
    });
    if (!result.ok) {
      setError(result.error || 'Could not create patient account.');
      return;
    }
    onSuccess?.('patient');
    onClose();
  };

  const handleDoctorRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const result = registerDoctor({
      fullName: dName,
      email: dEmail,
      password: dPassword,
      phone: dPhone,
      specialty: dSpecialty,
      licenseNumber: dLicense,
      yearsExperience: Number(dExperience) || 1,
      consultationFee: Number(dFee) || 120,
      slotDurationMinutes: dSlotDuration,
      modes: dModes,
      languages: dLanguages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      education: dEducation,
      room: dRoom,
      bio: dBio,
    });
    if (!result.ok) {
      setError(result.error || 'Could not register doctor account.');
      return;
    }
    onSuccess?.('doctor');
    onClose();
  };

  const demoDoctor = doctors.find((d) => d.id === 'doc_chen') ?? doctors[0];
  const demoPatient = patients.find((p) => p.id === 'pat_hannah') ?? patients[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2933]/40 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Account access"
    >
      <div className="bg-white border border-[#E1E7EC] rounded-xl w-full max-w-xl my-auto max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-[#E1E7EC]">
          <div>
            <h2 className="text-xl font-semibold text-[#0F2933] tracking-tight">
              {tab === 'signin'
                ? 'Sign in to Harborview Care'
                : tab === 'patient'
                  ? 'Register as a patient'
                  : 'Register as a physician'}
            </h2>
            <p className="text-sm text-[#485F69] mt-1">
              Accounts and appointment records are saved locally in this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-[#6E828B] hover:text-[#0F2933] rounded-md hover:bg-[#EEF2F5] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#EEF2F5] rounded-lg" role="tablist">
            {(
              [
                { id: 'signin', label: 'Sign In' },
                { id: 'patient', label: 'Patient Sign Up' },
                { id: 'doctor', label: 'Doctor Sign Up' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => {
                  setTab(item.id);
                  setError('');
                }}
                className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                  tab === item.id
                    ? 'bg-white text-[#0F2933] shadow-xs'
                    : 'text-[#485F69] hover:text-[#0F2933]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              {error}
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={handleSignIn} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1.5" htmlFor="signin-email">
                  Email address
                </label>
                <input
                  id="signin-email"
                  type="email"
                  required
                  value={signInEmail}
                  onChange={(e) => setSignInEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1.5" htmlFor="signin-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E828B] hover:text-[#0F2933]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-[#0B6B6B] hover:bg-[#085454] text-white text-sm font-medium rounded-lg transition-colors"
              >
                Sign In
              </button>

              <div className="pt-5 border-t border-[#E1E7EC]">
                <p className="text-xs text-[#485F69] mb-3">
                  Or continue directly with a sample local account:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {demoPatient && (
                    <button
                      type="button"
                      onClick={() => {
                        switchDemoAccount(demoPatient.id);
                        onSuccess?.('patient');
                        onClose();
                      }}
                      className="text-left px-3.5 py-2.5 border border-[#CBD5DC] hover:border-[#0B6B6B] rounded-lg transition-colors"
                    >
                      <div className="text-sm font-medium text-[#0F2933]">{demoPatient.fullName}</div>
                      <div className="text-xs text-[#6E828B] mt-0.5">Patient portal · password123</div>
                    </button>
                  )}
                  {demoDoctor && (
                    <button
                      type="button"
                      onClick={() => {
                        switchDemoAccount(demoDoctor.id);
                        onSuccess?.('doctor');
                        onClose();
                      }}
                      className="text-left px-3.5 py-2.5 border border-[#CBD5DC] hover:border-[#0B6B6B] rounded-lg transition-colors"
                    >
                      <div className="text-sm font-medium text-[#0F2933]">{demoDoctor.fullName}</div>
                      <div className="text-xs text-[#6E828B] mt-0.5">Doctor portal · {demoDoctor.specialty}</div>
                    </button>
                  )}
                </div>
              </div>
            </form>
          )}

          {tab === 'patient' && (
            <form onSubmit={handlePatientRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Jordan Rivera"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Phone number</label>
                  <input
                    type="tel"
                    required
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    placeholder="(415) 555-0100"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Email address</label>
                  <input
                    type="email"
                    required
                    value={pEmail}
                    onChange={(e) => setPEmail(e.target.value)}
                    placeholder="jordan@example.com"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={pPassword}
                    onChange={(e) => setPPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Date of birth</label>
                  <input
                    type="date"
                    required
                    value={pDob}
                    onChange={(e) => setPDob(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Gender</label>
                  <select
                    value={pGender}
                    onChange={(e) => setPGender(e.target.value as PatientProfile['gender'])}
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  >
                    <option value="Prefer not to say">Prefer not to say</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Non-binary">Non-binary</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Blood group</label>
                  <input
                    type="text"
                    value={pBloodGroup}
                    onChange={(e) => setPBloodGroup(e.target.value)}
                    placeholder="e.g. O+"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Known allergies (optional)</label>
                  <input
                    type="text"
                    value={pAllergies}
                    onChange={(e) => setPAllergies(e.target.value)}
                    placeholder="None or list medications"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Insurance provider (optional)</label>
                  <input
                    type="text"
                    value={pInsurance}
                    onChange={(e) => setPInsurance(e.target.value)}
                    placeholder="Blue Shield, Aetna, Self-pay"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-[#0B6B6B] hover:bg-[#085454] text-white text-sm font-medium rounded-lg transition-colors"
              >
                Create Patient Account
              </button>
            </form>
          )}

          {tab === 'doctor' && (
            <form onSubmit={handleDoctorRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Full name</label>
                  <input
                    type="text"
                    required
                    value={dName}
                    onChange={(e) => setDName(e.target.value)}
                    placeholder="Dr. Clara Bennett"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Specialty</label>
                  <select
                    value={dSpecialty}
                    onChange={(e) => setDSpecialty(e.target.value)}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Email address</label>
                  <input
                    type="email"
                    required
                    value={dEmail}
                    onChange={(e) => setDEmail(e.target.value)}
                    placeholder="clara.bennett@clinic.com"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Password</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={dPassword}
                    onChange={(e) => setDPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">License number</label>
                  <input
                    type="text"
                    required
                    value={dLicense}
                    onChange={(e) => setDLicense(e.target.value)}
                    placeholder="CA-MD-55219"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Years experience</label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    required
                    value={dExperience}
                    onChange={(e) => setDExperience(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Consultation fee ($)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={dFee}
                    onChange={(e) => setDFee(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Default slot length</label>
                  <select
                    value={dSlotDuration}
                    onChange={(e) =>
                      setDSlotDuration(Number(e.target.value) as DoctorProfile['slotDurationMinutes'])
                    }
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
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Phone number</label>
                  <input
                    type="tel"
                    required
                    value={dPhone}
                    onChange={(e) => setDPhone(e.target.value)}
                    placeholder="(415) 555-0148"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-[#0F2933] mb-1.5">Consultation modes</span>
                <div className="flex items-center gap-4">
                  <label className="inline-flex items-center gap-2 text-sm text-[#485F69] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dModes.includes('in-person')}
                      onChange={() => toggleMode('in-person')}
                      className="accent-[#0B6B6B] w-4 h-4"
                    />
                    In-person visits
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm text-[#485F69] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={dModes.includes('video')}
                      onChange={() => toggleMode('video')}
                      className="accent-[#0B6B6B] w-4 h-4"
                    />
                    Video consultations
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Education / medical school</label>
                  <input
                    type="text"
                    value={dEducation}
                    onChange={(e) => setDEducation(e.target.value)}
                    placeholder="MD, Harvard Medical School"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#0F2933] mb-1">Languages (comma-separated)</label>
                  <input
                    type="text"
                    value={dLanguages}
                    onChange={(e) => setDLanguages(e.target.value)}
                    placeholder="English, Spanish"
                    className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1">Clinic room / wing (optional)</label>
                <input
                  type="text"
                  value={dRoom}
                  onChange={(e) => setDRoom(e.target.value)}
                  placeholder="Suite 304 · East Wing"
                  className="w-full h-10 px-3 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#0F2933] mb-1">Short practice bio</label>
                <textarea
                  rows={2}
                  value={dBio}
                  onChange={(e) => setDBio(e.target.value)}
                  placeholder="Clinical focus, subspecialties, and approach to patient care."
                  className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5DC] rounded-lg focus:outline-none focus:border-[#0B6B6B] resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 bg-[#0B6B6B] hover:bg-[#085454] text-white text-sm font-medium rounded-lg transition-colors"
              >
                Register Doctor Profile
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

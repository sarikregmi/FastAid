
import { Check, Eye, EyeOff } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { LicenseCapture } from './LicenseCapture';

export type AuthMode = 'login' | 'register';
export type UserRole = 'doctor' | 'staff';

interface AuthCardProps {
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
}

interface ConfirmationState {
  kicker: string;
  title: string;
  message: string;
  rows: Array<[string, string]>;
  licenseName?: string;
  licensePreview?: string | null;
}

const API_URL = 'http://127.0.0.1:5001/api/auth';

const DOCTOR_SPECIALIZATIONS = [
  'Emergency Medicine',
  'General Practice',
  'Internal Medicine',
  'Trauma & Surgery',
  'Pediatrics',
  'Cardiology',
];

const STAFF_DEPARTMENTS = [
  'Registered Nurse',
  'Paramedic / EMT',
  'Triage Coordinator',
  'Pharmacy Staff',
  'Hospital Administration',
];

export function AuthCard({ mode, onModeChange }: AuthCardProps) {
  const [role, setRole] = useState<UserRole>('doctor');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] =
    useState<ConfirmationState | null>(null);

  // Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [department, setDepartment] = useState('');
  const [facilityName, setFacilityName] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [declaration, setDeclaration] = useState(false);
  const [licenseFile, setLicenseFile] = useState<File | null>(null);
  const [licensePreviewUrl, setLicensePreviewUrl] =
    useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    return () => {
      if (licensePreviewUrl) {
        URL.revokeObjectURL(licensePreviewUrl);
      }
    };
  }, [licensePreviewUrl]);

  const clearError = (key: string) => {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleModeSwitch = (nextMode: AuthMode) => {
    setErrors({});
    setConfirmation(null);
    onModeChange(nextMode);
  };

  const handleRoleSwitch = (nextRole: UserRole) => {
    setRole(nextRole);
    setErrors({});
  };

  const handleLicenseFileChange = (
    nextFile: File | null,
    nextUrl: string | null
  ) => {
    if (licensePreviewUrl) {
      URL.revokeObjectURL(licensePreviewUrl);
    }

    setLicenseFile(nextFile);
    setLicensePreviewUrl(nextUrl);

    if (nextFile) {
      clearError('licenseFile');
    }
  };

  // LOGIN: Connect to Flask backend
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: Record<string, string> = {};

    if (!loginIdentifier.trim()) {
      nextErrors.loginIdentifier = 'Enter your registered email address.';
    }

    if (!loginPassword) {
      nextErrors.loginPassword = 'Enter your password.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: loginIdentifier.trim(),
          password: loginPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            'Login failed. Check your credentials.'
        );
      }

      if (rememberMe) {
        localStorage.setItem('fastaid_token', data.access_token);
        localStorage.setItem('fastaid_user', JSON.stringify(data.user));
      } else {
        sessionStorage.setItem('fastaid_token', data.access_token);
        sessionStorage.setItem('fastaid_user', JSON.stringify(data.user));
      }

      setConfirmation({
        kicker: 'Signed In',
        title: 'Access granted',
        message: `Welcome to FastAid, ${data.user.full_name}.`,
        rows: [
          ['Role', data.user.role],
          ['Account', data.user.email],
          ['Status', data.user.verification_status],
        ],
      });
    } catch (error) {
      setErrors({
        loginIdentifier:
          error instanceof Error
            ? error.message
            : 'Unable to connect to FastAid server.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // REGISTRATION: Connect to Flask backend
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const nextErrors: Record<string, string> = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const digitsOnly = phone.replace(/\D/g, '');

    if (fullName.trim().length < 3) {
      nextErrors.fullName = 'Please enter your full legal name.';
    }

    if (!emailPattern.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }

    if (digitsOnly.length < 8) {
      nextErrors.phone = 'Please enter a valid phone number.';
    }

    if (!licenseNumber.trim()) {
      nextErrors.licenseNumber =
        role === 'doctor'
          ? 'Enter your medical license number.'
          : 'Enter your staff or paramedic ID number.';
    }

    if (role === 'doctor' && !specialization) {
      nextErrors.specialization = 'Select your medical specialization.';
    }

    if (role === 'staff' && !department) {
      nextErrors.department = 'Select your department or staff role.';
    }

    if (!facilityName.trim()) {
      nextErrors.facilityName = 'Enter your hospital or clinic name.';
    }

    if (regPassword.length < 8) {
      nextErrors.regPassword = 'Password must be at least 8 characters long.';
    }

    if (regPassword !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!licenseFile) {
      nextErrors.licenseFile =
        'Please upload or capture your original license.';
    }

    if (!declaration) {
      nextErrors.declaration =
        'Confirm that the submitted license belongs to you.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const formData = new FormData();

      formData.append('full_name', fullName.trim());
      formData.append('email', email.trim());
      formData.append('phone', phone.trim());
      formData.append(
        'role',
        role === 'doctor' ? 'doctor' : 'hospital_staff'
      );
      formData.append('password', regPassword);
      formData.append('confirm_password', confirmPassword);
      formData.append('license_number', licenseNumber.trim());
      formData.append(
        'specialization',
        role === 'doctor' ? specialization : department
      );
      formData.append('hospital_name', facilityName.trim());
      formData.append('license_document', licenseFile);

      const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || data.error || 'Registration failed.'
        );
      }

      setConfirmation({
        kicker: 'Registration Submitted',
        title: 'Application received',
        message:
          data.message ||
          'Your registration has been submitted successfully.',
        rows: [
          ['Role', role === 'doctor' ? 'Doctor' : 'Staff'],
          ['Applicant', fullName.trim()],
          ['Email', email.trim()],
          ['License No.', licenseNumber.trim()],
          [
            role === 'doctor' ? 'Specialization' : 'Department',
            role === 'doctor' ? specialization : department,
          ],
          ['Facility', facilityName.trim()],
          ['Status', 'Pending review'],
        ],
        licenseName: licenseFile.name,
        licensePreview: licensePreviewUrl,
      });
    } catch (error) {
      setErrors({
        email:
          error instanceof Error
            ? error.message
            : 'Unable to connect to FastAid server.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const resetToSignIn = () => {
    setConfirmation(null);
    setLoginPassword('');
    setRegPassword('');
    setConfirmPassword('');
    setDeclaration(false);
    handleLicenseFileChange(null, null);
    setErrors({});
    onModeChange('login');
  };

  const inputBase =
    'min-h-[44px] w-full rounded-md border bg-white px-3 py-2 text-[15px] text-[#0f172a] placeholder:text-[#94a3b8] transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0f766e]';

  // CONFIRMATION SCREEN
  if (confirmation) {
    return (
      <div
        className="panel-reveal rounded-[14px] border border-[#e2e8f0] bg-white p-6 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08),0_2px_6px_rgba(15,23,42,0.03)] sm:p-8"
        aria-live="polite"
      >
        <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-[#f0fdfa] text-[#0f766e]">
          <Check className="h-5 w-5" />
        </div>

        <p className="text-[13px] font-semibold text-[#0f766e]">
          {confirmation.kicker}
        </p>

        <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#0f172a]">
          {confirmation.title}
        </h2>

        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          {confirmation.message}
        </p>

        <dl className="my-5 border-t border-[#e2e8f0]">
          {confirmation.rows.map(([label, value]) => (
            <div
              key={label}
              className="flex items-start justify-between gap-4 border-b border-[#e2e8f0] py-2.5 text-sm"
            >
              <dt className="text-[#64748b]">{label}</dt>
              <dd className="text-right font-semibold text-[#0f172a] tabular-nums">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        {confirmation.licenseName && (
          <div className="mb-5 flex items-center gap-3 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-2.5">
            {confirmation.licensePreview ? (
              <img
                src={confirmation.licensePreview}
                alt="Submitted license preview"
                className="h-10 w-13 shrink-0 rounded object-cover"
              />
            ) : (
              <span className="rounded bg-[#f1f5f9] px-2 py-1 font-mono text-xs font-medium text-[#0f172a]">
                PDF
              </span>
            )}

            <span className="truncate text-xs font-medium text-[#475569]">
              {confirmation.licenseName}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={resetToSignIn}
          className="flex min-h-[46px] w-full items-center justify-center rounded-md bg-[#0f766e] px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#115e59]"
        >
          Return to Sign In
        </button>
      </div>
    );
  }

  return (
    <div
      className="rounded-[14px] border border-[#e2e8f0] bg-white p-6 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08),0_2px_6px_rgba(15,23,42,0.03)] sm:p-8"
      aria-live="polite"
    >
      <div className="mb-5">
        <h1 className="text-[26px] leading-tight font-bold tracking-tight text-[#0f172a]">
          {mode === 'login'
            ? 'Responder Sign In'
            : 'Create Responder Account'}
        </h1>

        <p className="mt-1.5 text-[15px] leading-snug text-[#475569]">
          {mode === 'login'
            ? 'Access FastAid emergency coordination as a verified doctor or medical staff member.'
            : 'Submit your basic credentials and original license for verification review.'}
        </p>
      </div>

      {/* Login / Register switch */}
      <div
        className="mb-5 grid grid-cols-2 gap-1 rounded-[10px] bg-[#f1f5f9] p-1"
        role="tablist"
        aria-label="Authentication mode"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'login'}
          onClick={() => handleModeSwitch('login')}
          className={`min-h-[42px] rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap transition-all ${
            mode === 'login'
              ? 'bg-white text-[#0f172a] shadow-sm'
              : 'text-[#475569] hover:text-[#0f172a]'
          }`}
        >
          Sign In
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'register'}
          onClick={() => handleModeSwitch('register')}
          className={`min-h-[42px] rounded-md px-3 py-2 text-sm font-semibold whitespace-nowrap transition-all ${
            mode === 'register'
              ? 'bg-white text-[#0f172a] shadow-sm'
              : 'text-[#475569] hover:text-[#0f172a]'
          }`}
        >
          Register
        </button>
      </div>

      {/* Doctor / Staff switch */}
      <div className="mb-4">
        <span className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]">
          Account Role
        </span>

        <div
          className="grid grid-cols-2 gap-2"
          role="radiogroup"
          aria-label="Account role"
        >
          <button
            type="button"
            role="radio"
            aria-checked={role === 'doctor'}
            onClick={() => handleRoleSwitch('doctor')}
            className={`min-h-[44px] rounded-md border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
              role === 'doctor'
                ? 'border-[#0f766e] bg-[#f0fdfa] text-[#115e59]'
                : 'border-[#e2e8f0] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]'
            }`}
          >
            Doctor
          </button>

          <button
            type="button"
            role="radio"
            aria-checked={role === 'staff'}
            onClick={() => handleRoleSwitch('staff')}
            className={`min-h-[44px] rounded-md border px-4 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${
              role === 'staff'
                ? 'border-[#0f766e] bg-[#f0fdfa] text-[#115e59]'
                : 'border-[#e2e8f0] bg-white text-[#475569] hover:border-[#cbd5e1] hover:text-[#0f172a]'
            }`}
          >
            Staff
          </button>
        </div>
      </div>

      {/* LOGIN FORM */}
      {mode === 'login' ? (
        <form
          key="login-form"
          className="panel-reveal space-y-4"
          onSubmit={handleLoginSubmit}
          noValidate
        >
          <div>
            <label
              htmlFor="login-identifier"
              className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
            >
              Email Address
            </label>

            <input
              id="login-identifier"
              type="email"
              autoComplete="username"
              value={loginIdentifier}
              onChange={(e) => {
                setLoginIdentifier(e.target.value);
                clearError('loginIdentifier');
              }}
              placeholder="doctor@hospital.org"
              className={`${inputBase} ${
                errors.loginIdentifier
                  ? 'border-[#b91c1c] bg-[#fef2f2]'
                  : 'border-[#cbd5e1]'
              }`}
            />

            {errors.loginIdentifier && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.loginIdentifier}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="text-[13px] font-semibold text-[#0f172a]"
              >
                Password
              </label>

              <button
                type="button"
                onClick={() => setShowLoginPassword((prev) => !prev)}
                className="flex items-center gap-1 text-xs font-semibold text-[#0f766e] hover:text-[#115e59]"
              >
                {showLoginPassword ? (
                  <EyeOff className="h-3.5 w-3.5" />
                ) : (
                  <Eye className="h-3.5 w-3.5" />
                )}
                {showLoginPassword ? 'Hide' : 'Show'}
              </button>
            </div>

            <input
              id="login-password"
              type={showLoginPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={loginPassword}
              onChange={(e) => {
                setLoginPassword(e.target.value);
                clearError('loginPassword');
              }}
              placeholder="Enter your password"
              className={`${inputBase} ${
                errors.loginPassword
                  ? 'border-[#b91c1c] bg-[#fef2f2]'
                  : 'border-[#cbd5e1]'
              }`}
            />

            {errors.loginPassword && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.loginPassword}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#475569]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded accent-[#0f766e]"
              />
              Keep me signed in
            </label>

            <a
              href="#verification"
              className="text-[13px] font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline"
            >
              Verification help
            </a>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[46px] w-full items-center justify-center rounded-md bg-[#0f766e] px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {submitting
              ? 'Checking credentials...'
              : role === 'doctor'
                ? 'Sign In as Doctor'
                : 'Sign In as Staff'}
          </button>
        </form>
      ) : (
        /* REGISTRATION FORM */
        <form
          key="register-form"
          className="panel-reveal space-y-3.5"
          onSubmit={handleRegisterSubmit}
          noValidate
        >
          <div>
            <label
              htmlFor="reg-fullname"
              className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
            >
              Full Name
            </label>

            <input
              id="reg-fullname"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                clearError('fullName');
              }}
              placeholder={role === 'doctor' ? 'Dr. Sarah Ahmed' : 'David Miller'}
              className={`${inputBase} ${
                errors.fullName
                  ? 'border-[#b91c1c] bg-[#fef2f2]'
                  : 'border-[#cbd5e1]'
              }`}
            />

            {errors.fullName && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.fullName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-email"
                className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
              >
                Email Address
              </label>

              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError('email');
                }}
                placeholder="name@hospital.org"
                className={`${inputBase} ${
                  errors.email
                    ? 'border-[#b91c1c] bg-[#fef2f2]'
                    : 'border-[#cbd5e1]'
                }`}
              />

              {errors.email && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                  {errors.email}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-phone"
                className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
              >
                Phone Number
              </label>

              <input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  clearError('phone');
                }}
                placeholder="+977 98XXXXXXXX"
                className={`${inputBase} ${
                  errors.phone
                    ? 'border-[#b91c1c] bg-[#fef2f2]'
                    : 'border-[#cbd5e1]'
                }`}
              />

              {errors.phone && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                  {errors.phone}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="reg-license"
                className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
              >
                {role === 'doctor'
                  ? 'Medical License Number'
                  : 'Staff / Paramedic ID'}
              </label>

              <input
                id="reg-license"
                type="text"
                value={licenseNumber}
                onChange={(e) => {
                  setLicenseNumber(e.target.value);
                  clearError('licenseNumber');
                }}
                placeholder={role === 'doctor' ? 'MC-408921' : 'ID-20419'}
                className={`${inputBase} ${
                  errors.licenseNumber
                    ? 'border-[#b91c1c] bg-[#fef2f2]'
                    : 'border-[#cbd5e1]'
                }`}
              />

              {errors.licenseNumber && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                  {errors.licenseNumber}
                </p>
              )}
            </div>

            {role === 'doctor' ? (
              <div>
                <label
                  htmlFor="reg-spec"
                  className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
                >
                  Specialization
                </label>

                <select
                  id="reg-spec"
                  value={specialization}
                  onChange={(e) => {
                    setSpecialization(e.target.value);
                    clearError('specialization');
                  }}
                  className={`${inputBase} ${
                    errors.specialization
                      ? 'border-[#b91c1c] bg-[#fef2f2]'
                      : 'border-[#cbd5e1]'
                  }`}
                >
                  <option value="">Select specialization</option>
                  {DOCTOR_SPECIALIZATIONS.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>

                {errors.specialization && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                    {errors.specialization}
                  </p>
                )}
              </div>
            ) : (
              <div>
                <label
                  htmlFor="reg-dept"
                  className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
                >
                  Department / Role
                </label>

                <select
                  id="reg-dept"
                  value={department}
                  onChange={(e) => {
                    setDepartment(e.target.value);
                    clearError('department');
                  }}
                  className={`${inputBase} ${
                    errors.department
                      ? 'border-[#b91c1c] bg-[#fef2f2]'
                      : 'border-[#cbd5e1]'
                  }`}
                >
                  <option value="">Select role</option>
                  {STAFF_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>

                {errors.department && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                    {errors.department}
                  </p>
                )}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="reg-facility"
              className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
            >
              Primary Hospital / Clinic Name
            </label>

            <input
              id="reg-facility"
              type="text"
              value={facilityName}
              onChange={(e) => {
                setFacilityName(e.target.value);
                clearError('facilityName');
              }}
              placeholder="City General Hospital"
              className={`${inputBase} ${
                errors.facilityName
                  ? 'border-[#b91c1c] bg-[#fef2f2]'
                  : 'border-[#cbd5e1]'
              }`}
            />

            {errors.facilityName && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.facilityName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="reg-password"
                  className="text-[13px] font-semibold text-[#0f172a]"
                >
                  Password
                </label>

                <button
                  type="button"
                  onClick={() => setShowRegPassword((prev) => !prev)}
                  className="text-xs font-semibold text-[#0f766e] hover:text-[#115e59]"
                >
                  {showRegPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              <input
                id="reg-password"
                type={showRegPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={regPassword}
                onChange={(e) => {
                  setRegPassword(e.target.value);
                  clearError('regPassword');
                }}
                placeholder="At least 8 characters"
                className={`${inputBase} ${
                  errors.regPassword
                    ? 'border-[#b91c1c] bg-[#fef2f2]'
                    : 'border-[#cbd5e1]'
                }`}
              />

              {errors.regPassword && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                  {errors.regPassword}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="reg-confirm"
                className="mb-1.5 block text-[13px] font-semibold text-[#0f172a]"
              >
                Confirm Password
              </label>

              <input
                id="reg-confirm"
                type={showRegPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  clearError('confirmPassword');
                }}
                placeholder="Re-enter password"
                className={`${inputBase} ${
                  errors.confirmPassword
                    ? 'border-[#b91c1c] bg-[#fef2f2]'
                    : 'border-[#cbd5e1]'
                }`}
              />

              {errors.confirmPassword && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                  {errors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <LicenseCapture
            file={licenseFile}
            previewUrl={licensePreviewUrl}
            error={errors.licenseFile}
            onFileChange={handleLicenseFileChange}
            onError={(msg) =>
              setErrors((prev) => ({
                ...prev,
                licenseFile: msg,
              }))
            }
          />

          <div className="pt-1">
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug text-[#475569]">
              <input
                type="checkbox"
                checked={declaration}
                onChange={(e) => {
                  setDeclaration(e.target.checked);
                  clearError('declaration');
                }}
                className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0f766e]"
              />

              <span>
                I confirm this original license belongs to me and is valid
                for public-aid verification.
              </span>
            </label>

            {errors.declaration && (
              <p role="alert" className="mt-1 text-xs font-medium text-[#b91c1c]">
                {errors.declaration}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[46px] w-full items-center justify-center rounded-md bg-[#0f766e] px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-65"
          >
            {submitting
              ? 'Submitting application...'
              : role === 'doctor'
                ? 'Submit Doctor Registration'
                : 'Submit Staff Registration'}
          </button>
        </form>
      )}

      <p className="mt-5 text-center text-sm text-[#475569]">
        {mode === 'login'
          ? 'New to FastAid?'
          : 'Already have a verified account?'}{' '}
        <button
          type="button"
          onClick={() =>
            handleModeSwitch(mode === 'login' ? 'register' : 'login')
          }
          className="font-semibold text-[#0f766e] hover:text-[#115e59] hover:underline"
        >
          {mode === 'login' ? 'Create a verified account' : 'Sign in here'}
        </button>
      </p>
    </div>
  );
}

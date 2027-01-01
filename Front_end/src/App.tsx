import { ArrowDown, Stethoscope } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AuthCard, AuthMode } from './components/AuthCard';
import ConsultationDashboard from './components/ConsultationDashboard';
import { EmergencyCallPage } from './components/EmergencyCallPage';
import { HomePage } from './components/HomePage';
import { OpdBookingView } from './components/OpdBookingView';
import { HERO_IMAGE_PATH, VERIFICATION_IMAGE_PATH } from './data/imagePaths';

type ActiveView = 'home' | 'emergency' | 'portal' | 'opd';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [verifyImgFailed, setVerifyImgFailed] = useState(false);
  const [loggedIn, setLoggedIn] = useState(
    () => !!(
      localStorage.getItem('fastaid_token') ||
      sessionStorage.getItem('fastaid_token')
    )
  );

  useEffect(() => {
    const handleLogin = () => setLoggedIn(true);
    window.addEventListener('fastaid-login', handleLogin);
    return () => window.removeEventListener('fastaid-login', handleLogin);
  }, []);

  const navigateToHome = () => {
    setActiveView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToEmergency = () => {
    sessionStorage.removeItem('fastaid_ambulance_mode');
    setActiveView('emergency');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAmbulance = () => {
    sessionStorage.setItem('fastaid_ambulance_mode', 'true');
    setActiveView('emergency');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPortalSection = (sectionId: 'hero' | 'portal' | 'verification') => {
    const needsSwitch = activeView !== 'portal';
    setActiveView('portal');
    window.setTimeout(
      () => {
        if (sectionId === 'hero') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      },
      needsSwitch ? 40 : 0
    );
  };

  const navigateToOpd = () => {
    setActiveView('opd');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (loggedIn) {
    return <ConsultationDashboard onLogout={() => setLoggedIn(false)} />;
  }

  return (
    <div className="min-h-screen bg-[#f6f7f8] text-[#111827]">
      {/* Quiet Matte White Top Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-[#e4e7ec] bg-[#f6f7f8]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 px-4 sm:h-16 sm:flex-nowrap sm:gap-8 sm:py-0 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={navigateToHome}
            className="order-1 text-base font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            FastAid
          </button>

          <nav
            aria-label="Primary navigation"
            className="order-3 flex w-full items-center justify-between gap-4 border-t border-[#e4e7ec] pt-2 text-xs text-[#525866] sm:order-2 sm:w-auto sm:justify-center sm:gap-8 sm:border-t-0 sm:pt-0 sm:text-sm"
          >
            <button
              type="button"
              onClick={navigateToHome}
              aria-current={activeView === 'home' ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111827] ${
                activeView === 'home' ? 'font-semibold text-[#111827]' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={navigateToOpd}
              aria-current={activeView === 'opd' ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111827] ${
                activeView === 'opd' ? 'font-semibold text-[#111827]' : ''
              }`}
            >
              OPD Booking
            </button>
            <button
              type="button"
              onClick={navigateToAmbulance}
              className="transition-colors hover:text-[#991b1b]"
            >
              Ambulance Booking
            </button>
            <button
              type="button"
              onClick={() => navigateToPortalSection('portal')}
              aria-current={activeView === 'portal' ? 'page' : undefined}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111827] ${
                activeView === 'portal' ? 'font-semibold text-[#111827]' : ''
              }`}
            >
              Staff Portal
            </button>
          </nav>

          <button
            type="button"
            onClick={navigateToEmergency}
            aria-current={activeView === 'emergency' ? 'page' : undefined}
            className="order-2 hidden min-h-[36px] shrink-0 items-center justify-center rounded-md bg-[#b91c1c] px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#991b1b] sm:order-3 sm:inline-flex sm:px-4"
          >
            Emergency<span className="hidden sm:inline">&nbsp;Help</span>
          </button>
        </div>
      </header>

      {activeView === 'home' ? (
        <HomePage
          onOpenEmergency={navigateToEmergency}
          onOpenOpd={navigateToOpd}
          onOpenPortal={() => navigateToPortalSection('portal')}
        />
      ) : activeView === 'emergency' ? (
        <EmergencyCallPage
          onBackHome={navigateToHome}
          onOpenOpd={navigateToOpd}
        />
      ) : activeView === 'opd' ? (
        <OpdBookingView />
      ) : (
      <main>
        <section className="bg-[#f6f7f8] py-12 sm:py-20 lg:py-28" id="hero">
          <div className="mx-auto grid max-w-[1160px] grid-cols-1 items-start gap-8 px-4 sm:gap-12 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
            <div className="lg:col-span-5">
              <h1 className="text-[clamp(1.95rem,4vw,3.35rem)] leading-[1.1] font-semibold tracking-[-0.03em]">
                Trusted access for doctors and medical staff.
              </h1>
              <p className="mt-5 max-w-[36ch] text-[15px] leading-relaxed text-[#525866]">
                FastAid connects licensed responders to assist the public safely. Sign in or verify your original credential to begin.
              </p>
              <div className="mt-8">
                <a href="#portal" className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#0f766e] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#115e59]">
                  Sign In or Register <ArrowDown className="h-4 w-4" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 lg:mt-16">
              <figure className="overflow-hidden rounded-xl bg-[#eceef1] ring-1 ring-black/[0.05]">
                {heroImgFailed ? (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 text-[#525866]">
                    <Stethoscope className="h-9 w-9 text-[#0f766e]" />
                    <span className="text-sm font-medium">FastAid Clinical Portal</span>
                  </div>
                ) : (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="Doctors reviewing patient care details"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="aspect-[4/3] w-full object-cover"
                  />
                )}
              </figure>
            </div>
          </div>
        </section>

        <section className="border-t border-[#e4e7ec] bg-[#eef0f3] py-14 sm:py-24 lg:py-32" id="portal">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[540px]">
              <AuthCard mode={authMode} onModeChange={setAuthMode} />
            </div>
          </div>
        </section>

        <section className="border-t border-[#e4e7ec] bg-[#fafbfc] py-14 sm:py-24 lg:py-32" id="verification">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
            <div className="lg:col-span-5">
              <h2 className="text-[28px] font-bold tracking-tight lg:text-[34px]">
                Acceptable original licenses
              </h2>
              <p className="mt-4 max-w-[38ch] text-base leading-relaxed text-[#525866]">
                Upload or photograph a clear copy of your current original credential so review proceeds smoothly.
              </p>

              <div className="mt-10 overflow-hidden rounded-2xl bg-[#eceef1] ring-1 ring-black/[0.06]">
                {verifyImgFailed ? (
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 text-[#525866]">
                    <Stethoscope className="h-8 w-8 text-[#0f766e]" />
                    <span className="text-sm font-medium">Original License Verification</span>
                  </div>
                ) : (
                  <img
                    src={VERIFICATION_IMAGE_PATH}
                    alt="Medical credential and stethoscope"
                    referrerPolicy="no-referrer"
                    onError={() => setVerifyImgFailed(true)}
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
              </div>
            </div>

            <div className="divide-y divide-[#e4e7ec] border-t border-[#111827]/20 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 py-8 sm:grid-cols-[48px_1fr] sm:gap-6">
                <span className="font-mono text-sm font-medium text-[#0f766e]">01</span>
                <div>
                  <h3 className="text-lg font-semibold">Doctors &amp; Physicians</h3>
                  <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#525866]">
                    National or state medical council registration certificate, active license card, or hospital-issued practice ID displaying full name and registration number.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 py-8 sm:grid-cols-[48px_1fr] sm:gap-6">
                <span className="font-mono text-sm font-medium text-[#0f766e]">02</span>
                <div>
                  <h3 className="text-lg font-semibold">Medical &amp; Triage Staff</h3>
                  <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-[#525866]">
                    Nursing council license, EMT or paramedic certification card, pharmacy registration, or verified hospital staff badge with department details.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      )}

      {/* Quiet Matte White Footer */}
      <footer className="no-print border-t border-[#e4e7ec] bg-[#f6f7f8] py-10 text-[#525866] sm:py-12">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-5 px-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-6 sm:px-6 lg:px-8">
          <p className="text-sm font-bold text-[#111827]">FastAid</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm sm:gap-8">
            <button
              type="button"
              onClick={navigateToHome}
              className="transition-colors hover:text-[#111827]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={navigateToEmergency}
              className="transition-colors hover:text-[#991b1b]"
            >
              Emergency Help
            </button>
            <button
              type="button"
              onClick={navigateToOpd}
              className="transition-colors hover:text-[#111827]"
            >
              OPD Booking
            </button>
            <button
              type="button"
              onClick={() => navigateToPortalSection('portal')}
              className="transition-colors hover:text-[#111827]"
            >
              Staff Portal
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

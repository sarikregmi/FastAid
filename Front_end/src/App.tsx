import { ArrowDown, Download, Stethoscope } from 'lucide-react';
import React, { useState } from 'react';
import { AuthCard, AuthMode } from './components/AuthCard';
import { HERO_IMAGE_PATH, VERIFICATION_IMAGE_PATH } from './data/exportBundle';
import { downloadFastAidZip } from './utils/downloadZip';

export default function App() {
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [isZipping, setIsZipping] = useState(false);
  const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [verifyImgFailed, setVerifyImgFailed] = useState(false);

  const handleDownloadZip = async () => {
    setIsZipping(true);
    setDownloadMessage(null);
    try {
      await downloadFastAidZip();
      setDownloadMessage('fastaid-auth-portal.zip downloaded.');
      window.setTimeout(() => setDownloadMessage(null), 4000);
    } catch {
      setDownloadMessage('Could not create the ZIP file. Please try again.');
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f7f8] text-[#111827]">
      {/* Quiet Matte White Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#e4e7ec] bg-[#f6f7f8]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6 lg:px-8">
          <a
            href="#hero"
            className="text-base font-bold tracking-tight text-[#111827] whitespace-nowrap shrink-0"
          >
            FastAid
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-8 text-sm text-[#525866] md:flex"
          >
            <a
              href="#portal"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111827]"
            >
              Portal
            </a>
            <a
              href="#verification"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#111827]"
            >
              Verification
            </a>
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isZipping}
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-2 rounded-md border border-[#d0d5dd] bg-[#fcfcfd] px-4 py-2 text-xs font-medium text-[#344054] whitespace-nowrap transition-colors hover:border-[#98a2b3] hover:text-[#111827] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            {isZipping ? 'Zipping...' : 'Download ZIP'}
          </button>
        </div>
      </header>

      {downloadMessage && (
        <div
          role="status"
          className="border-b border-[#0f766e]/20 bg-[#f0fdfa] px-6 py-2 text-center text-sm font-medium text-[#115e59]"
        >
          {downloadMessage}
        </div>
      )}

      <main>
        {/*
          Calm, Balanced Matte-White Hero:
            Quiet side-by-side layout with restrained headline weight,
            generous whitespace, and one clear path to the login portal.
        */}
        <section className="bg-[#f6f7f8] py-20 lg:py-28" id="hero">
          <div className="mx-auto grid max-w-[1160px] grid-cols-1 items-start gap-12 px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
            <div className="lg:col-span-5">
              <h1 className="text-[clamp(2.35rem,4vw,3.35rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-[#111827]">
                Trusted access for doctors and medical staff.
              </h1>

              <p className="mt-5 max-w-[36ch] text-[15px] leading-relaxed text-[#525866]">
                FastAid connects licensed responders to assist the public safely. Sign in or
                verify your original credential to begin.
              </p>

              <div className="mt-8">
                <a
                  href="#portal"
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#0f766e] px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap transition-colors hover:bg-[#115e59]"
                >
                  Sign In or Register
                  <ArrowDown className="h-4 w-4 shrink-0" />
                </a>
              </div>
            </div>

            <div className="lg:col-span-7 lg:mt-16">
              <figure className="overflow-hidden rounded-xl bg-[#eceef1] ring-1 ring-black/[0.05]">
                {heroImgFailed ? (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 bg-[#eceef1] text-[#525866]">
                    <Stethoscope className="h-9 w-9 text-[#0f766e]" />
                    <span className="text-sm font-medium">FastAid Clinical Portal</span>
                  </div>
                ) : (
                  <img
                    src={HERO_IMAGE_PATH}
                    alt="FastAid doctor and triage nurse reviewing patient care details on a tablet in a bright clinic lobby"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="aspect-[4/3] w-full object-cover"
                  />
                )}
              </figure>
            </div>
          </div>
        </section>

        {/* Dedicated Login & Registration Section — Recessed matte stone-white band, AuthCard untouched */}
        <section className="border-t border-[#e4e7ec] bg-[#eef0f3] py-24 lg:py-32" id="portal">
          <div className="mx-auto max-w-[1200px] px-6 lg:px-8">
            <div className="mx-auto max-w-[540px]">
              <AuthCard mode={authMode} onModeChange={setAuthMode} />
            </div>
          </div>
        </section>

        {/* Verification Guidelines Section — Editorial numbered list on matte chalk white */}
        <section className="border-t border-[#e4e7ec] bg-[#fafbfc] py-24 lg:py-32" id="verification">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-12 px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
            <div className="lg:col-span-5">
              <div className="space-y-4">
                <h2 className="text-[28px] leading-tight font-bold tracking-[-0.025em] text-[#111827] lg:text-[34px]">
                  Acceptable original licenses
                </h2>
                <p className="max-w-[38ch] text-base leading-relaxed text-[#525866]">
                  Upload or photograph a clear copy of your current original credential so review
                  proceeds smoothly.
                </p>
              </div>

              <div className="mt-10 overflow-hidden rounded-2xl bg-[#eceef1] ring-1 ring-black/[0.06]">
                {verifyImgFailed ? (
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 bg-[#eceef1] text-[#525866]">
                    <Stethoscope className="h-8 w-8 text-[#0f766e]" />
                    <span className="text-sm font-medium">Original License Verification</span>
                  </div>
                ) : (
                  <img
                    src={VERIFICATION_IMAGE_PATH}
                    alt="Medical badge lanyard, stethoscope, and pen arranged on a pale stone desk"
                    referrerPolicy="no-referrer"
                    onError={() => setVerifyImgFailed(true)}
                    className="aspect-[16/10] w-full object-cover"
                  />
                )}
              </div>
            </div>

            <div className="divide-y divide-[#e4e7ec] border-t border-[#111827]/20 lg:col-span-7">
              <div className="grid grid-cols-1 gap-4 py-8 sm:grid-cols-[48px_1fr] sm:gap-6">
                <span className="font-mono text-sm font-medium text-[#0f766e] tabular-nums">01</span>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-[#111827]">
                    Doctors &amp; Physicians
                  </h3>
                  <p className="max-w-[52ch] text-sm leading-relaxed text-[#525866]">
                    National or state medical council registration certificate, active license card,
                    or hospital-issued practice ID displaying full name and registration number.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 py-8 sm:grid-cols-[48px_1fr] sm:gap-6">
                <span className="font-mono text-sm font-medium text-[#0f766e] tabular-nums">02</span>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-[#111827]">
                    Medical &amp; Triage Staff
                  </h3>
                  <p className="max-w-[52ch] text-sm leading-relaxed text-[#525866]">
                    Nursing council license, EMT or paramedic certification card, pharmacy
                    registration, or verified hospital staff badge with department details.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 py-8 sm:grid-cols-[48px_1fr] sm:gap-6">
                <span className="font-mono text-sm font-medium text-[#0f766e] tabular-nums">03</span>
                <div className="space-y-2">
                  <h3 className="text-lg font-semibold tracking-tight text-[#111827]">
                    Photo &amp; File Quality
                  </h3>
                  <p className="max-w-[52ch] text-sm leading-relaxed text-[#525866]">
                    Keep all four corners of the original document visible, avoid glare, and save
                    as JPG, PNG, or PDF under 10 MB.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Matte White Footer */}
      <footer className="border-t border-[#e4e7ec] bg-[#f6f7f8] py-12 text-[#525866]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-6 lg:px-8">
          <p className="font-display text-sm font-bold tracking-tight text-[#111827]">FastAid</p>
          <div className="flex flex-wrap items-center gap-8 text-sm">
            <a href="#portal" className="transition-colors hover:text-[#111827]">
              Portal
            </a>
            <a href="#verification" className="transition-colors hover:text-[#111827]">
              Verification
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

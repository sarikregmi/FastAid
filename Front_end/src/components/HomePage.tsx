import { ArrowRight, PhoneCall, ShieldCheck, Stethoscope } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { HERO_IMAGE_PATH, VERIFICATION_IMAGE_PATH } from '../data/imagePaths';

interface HomePageProps {
  onOpenEmergency: () => void;
  onOpenOpd: () => void;
  onOpenPortal: () => void;
}

export function HomePage({ onOpenEmergency, onOpenOpd, onOpenPortal }: HomePageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [verifyImgFailed, setVerifyImgFailed] = useState(false);

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.reveal-section'));
    if (sections.length === 0) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      sections.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    sections.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <main className="bg-[#f6f7f8] text-[#111827]">
      {/*
        Product-led Hero — Strict Visual Hierarchy:
          1st: Enlarged centered headline
          2nd: Wide clinical visual directly on the restrained matte canvas
          3rd: Constrained supporting copy + centered Emergency Help primary CTA
      */}
      <section className="bg-[#f6f7f8] pt-10 pb-14 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28">
        <div className="mx-auto max-w-[1000px] px-4 text-center sm:px-6 lg:px-8">
          <h1 className="hero-reveal mx-auto max-w-[18ch] text-[clamp(2rem,5.2vw,4.35rem)] leading-[1.06] font-semibold tracking-[-0.035em] text-[#111827]">
            Urgent medical help, connected in seconds.
          </h1>
        </div>

        {/* Enlarged visual extending beyond the standard text container without nested UI chrome */}
        <div className="hero-reveal-delay-1 mx-auto mt-10 max-w-[1320px] px-4 sm:mt-12 sm:px-6 lg:mt-14 lg:px-8">
          <figure className="overflow-hidden rounded-2xl bg-[#eceef1]">
            {heroImgFailed ? (
              <div className="flex aspect-[16/9] max-h-[480px] w-full flex-col items-center justify-center gap-3 bg-[#eceef1] text-[#525866]">
                <Stethoscope className="h-10 w-10 text-[#0f766e]" />
                <span className="text-sm font-medium">FastAid Emergency &amp; OPD Care</span>
              </div>
            ) : (
              <img
                src={HERO_IMAGE_PATH}
                alt="FastAid doctor and triage nurse reviewing patient care on a tablet inside a calm modern clinic"
                referrerPolicy="no-referrer"
                onError={() => setHeroImgFailed(true)}
                className="aspect-[16/9] max-h-[480px] w-full object-cover object-center"
              />
            )}
          </figure>
        </div>

        {/* Tight supporting copy with slightly larger separation before the centered Emergency button */}
        <div className="hero-reveal-delay-2 mx-auto mt-10 max-w-[540px] px-6 text-center sm:mt-12">
          <p className="mx-auto max-w-[44ch] text-[15px] leading-relaxed text-[#525866] sm:text-base">
            FastAid links patients straight to verified on-duty doctors by voice or video call,
            and simplifies hospital OPD bookings across Nepal.
          </p>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={onOpenEmergency}
              className="group inline-flex min-h-[52px] w-full max-w-[300px] items-center justify-center gap-2.5 rounded-lg bg-[#b91c1c] px-7 py-3.5 text-base font-semibold text-white whitespace-nowrap shadow-[0_1px_2px_rgba(17,24,39,0.08)] transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-[#991b1b] hover:shadow-[0_6px_18px_rgba(185,28,28,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b91c1c] active:translate-y-0 sm:min-h-[54px] sm:w-auto sm:max-w-none sm:px-9"
            >
              <PhoneCall className="h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:scale-105" />
              Emergency Help
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Why Trust FastAid — License Verification */}
      <section className="reveal-section border-t border-[#e4e7ec] bg-[#eef0f3] py-16 sm:py-24 lg:py-32">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:gap-16 lg:px-8">
          <div className="lg:col-span-6">
            <figure className="overflow-hidden rounded-2xl bg-[#e4e7ec]">
              {verifyImgFailed ? (
                <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 bg-[#e4e7ec] text-[#525866]">
                  <ShieldCheck className="h-9 w-9 text-[#0f766e]" />
                  <span className="text-sm font-medium">Verified Medical Credentials</span>
                </div>
              ) : (
                <img
                  src={VERIFICATION_IMAGE_PATH}
                  alt="Medical badge lanyard, stethoscope, and pen on a calm pale stone desk"
                  referrerPolicy="no-referrer"
                  onError={() => setVerifyImgFailed(true)}
                  className="aspect-[16/10] w-full object-cover"
                />
              )}
            </figure>
          </div>

          <div className="lg:col-span-6">
            <h2 className="max-w-[18ch] text-[clamp(1.75rem,3vw,2.4rem)] leading-[1.15] font-semibold tracking-[-0.025em] text-[#111827]">
              Verified responders only.
            </h2>
            <p className="mt-5 max-w-[48ch] text-[15px] leading-relaxed text-[#525866]">
              Every doctor and medical staff member on FastAid submits an original medical council
              license or hospital-issued ID before responder access is enabled.
            </p>
            <div className="mt-8 divide-y divide-[#d0d5dd] border-t border-[#d0d5dd] text-sm">
              <div className="py-4 text-[#111827]">
                <span className="font-semibold">Original ID check</span>
                <span className="text-[#525866]"> · Scans or live camera capture reviewed before activation</span>
              </div>
              <div className="py-4 text-[#111827]">
                <span className="font-semibold">Clear hospital routing</span>
                <span className="text-[#525866]"> · Patients see the hospital desk, room, and exact fee in Rs.</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Clear Next Steps */}
      <section className="reveal-section border-t border-[#e4e7ec] bg-[#fafbfc] py-16 sm:py-24 lg:py-32">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-[48ch]">
            <h2 className="text-[clamp(1.75rem,3vw,2.4rem)] leading-[1.15] font-semibold tracking-[-0.025em] text-[#111827]">
              What would you like to do next?
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:mt-12 sm:gap-6 md:grid-cols-3">
            <button
              type="button"
              onClick={onOpenEmergency}
              className="group flex flex-col justify-between rounded-[14px] border border-[#d0d5dd] bg-white p-5 text-left transition-colors duration-150 hover:border-[#b91c1c] sm:p-7"
            >
              <div>
                <h3 className="text-lg font-semibold text-[#991b1b]">Emergency Help</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#525866]">
                  Enter your name and phone number to start a voice or video call with an on-duty
                  doctor immediately.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#b91c1c] sm:mt-8">
                Connect now
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenOpd}
              className="group flex flex-col justify-between rounded-[14px] border border-[#d0d5dd] bg-white p-5 text-left transition-colors duration-150 hover:border-[#0f766e] sm:p-7"
            >
              <div>
                <h3 className="text-lg font-semibold text-[#111827]">Book OPD Visit</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#525866]">
                  Find a specialist, choose a date with transparent fees in Nepali Rs., or pick
                  Emergency Priority triage.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f766e] sm:mt-8">
                Open OPD booking
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenPortal}
              className="group flex flex-col justify-between rounded-[14px] border border-[#d0d5dd] bg-white p-5 text-left transition-colors duration-150 hover:border-[#111827] sm:p-7"
            >
              <div>
                <h3 className="text-lg font-semibold text-[#111827]">Staff &amp; Doctor Portal</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#525866]">
                  Sign in or register as a verified doctor or hospital staff responder with your
                  original license.
                </p>
              </div>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[#111827] sm:mt-8">
                Open staff portal
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

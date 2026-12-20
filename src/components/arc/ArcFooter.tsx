"use client";

import Image from "next/image";
import Link from "next/link";
import { Phone, Star } from "lucide-react";
import { siteMeta } from "@/content/siteMeta";
import { bookingLinkExternalProps } from "@/lib/arcBookingLink";
import { FOOTER_AMBIENT_BG } from "@/content/backgroundDecoration";
import { ARC_SECTION_SEAM_TOP } from "@/lib/arc-layout";
import { openCookieSettings } from "@/lib/consent";
import { cn } from "@/lib/utils";
import { IconFacebook, IconInstagram } from "@/components/arc/SocialIcons";

/** Footer ambient plate, same asset family as site decoration (`public/assets/decoration/background/`). */

const footerEyebrowClass =
  "font-sans text-xs font-semibold uppercase tracking-[0.28em] text-arc-charcoal/55 sm:text-[0.8125rem]";

const footerBodyClass =
  "font-sans text-base leading-relaxed text-arc-charcoal/90 md:text-lg";

const footerLinkClass = cn(
  "text-arc-charcoal/88 transition-colors duration-200",
  "underline decoration-transparent underline-offset-[4px]",
  "hover:text-arc-teal-ink hover:decoration-arc-teal-ink/45",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal/55 focus-visible:ring-offset-2 focus-visible:ring-offset-arc-cream/80",
);

const legalLinkClass = cn(
  "text-arc-charcoal/55 transition-colors duration-200",
  "underline decoration-transparent underline-offset-2",
  "hover:text-arc-charcoal hover:decoration-arc-charcoal/35",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal/45 focus-visible:ring-offset-2 focus-visible:ring-offset-arc-cream/80",
);

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z" />
    </svg>
  );
}

const footerLinks = {
  About: [
    { label: "Our story", href: "/about" },
    { label: "Arc Library", href: "/library/education" },
    { label: "Contact", href: "/contact" },
  ],
  Services: [
    { label: "Treatments", href: "/treatments" },
    { label: "Arc Aesthetics", href: "/aesthetics" },
    { label: "Arc Programs", href: "/programs" },
  ],
  Patients: [
    { label: "Financing", href: "/financing" },
    { label: "Book online", href: siteMeta.bookingUrl },
  ],
  Visit: [
    { label: "St. Louis clinic", href: "/contact" },
  ],
};

const marqueeItems = [
  "Elevated care",
  "Extraordinary results",
  "A life well-lived",
  "ARC Wellness",
];

const FOOTER_ADDRESS = {
  line1: siteMeta.address.line1,
  line2: siteMeta.address.line2,
} as const;

const FOOTER_HOURS = [
  "Mon–Fri: 9am – 5pm",
  "Sat: By appointment only",
] as const;

function scrollMainToTop() {
  const ls = (window as unknown as { locomotiveScroll?: { lenisInstance?: { scrollTo: (n: number, o?: object) => void }; LenisInstance?: { scrollTo: (n: number, o?: object) => void } } }).locomotiveScroll;
  const lenis = ls?.lenisInstance ?? ls?.LenisInstance;
  if (lenis?.scrollTo) {
    try {
      lenis.scrollTo(0, { duration: 1.1 });
      return;
    } catch {
      /* fall through */
    }
  }
  const main = document.querySelector("#main");
  if (main) {
    try {
      main.scrollTo({ top: 0, behavior: "smooth" });
      return;
    } catch {
      /* fall through */
    }
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function SocialRow({ className }: { className?: string }) {
  const iconWrap =
    "rounded-full p-3 text-arc-charcoal/72 transition-colors hover:bg-arc-charcoal/5 hover:text-arc-teal-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal/50 focus-visible:ring-offset-2 focus-visible:ring-offset-arc-cream/80";
  return (
    <div className={cn("flex items-center justify-center gap-1 sm:gap-2", className)}>
      <a href="#" aria-label="Instagram" className={iconWrap}>
        <IconInstagram className="size-6" />
      </a>
      <a href="#" aria-label="Facebook" className={iconWrap}>
        <IconFacebook className="size-6" />
      </a>
      <a href="#" aria-label="TikTok" className={iconWrap}>
        <TikTokIcon className="size-6" />
      </a>
    </div>
  );
}

function StarRatingBlock() {
  return (
    <div className="flex flex-col items-center gap-1 text-center md:items-start md:text-left">
      <p className="sr-only">Rated 5.0 out of 5 based on patient feedback.</p>
      <span className={footerEyebrowClass}>Patient experience</span>
      <div className="flex items-baseline gap-2" aria-hidden>
        <span className="font-serif text-[2.85rem] font-light leading-none tracking-tight text-arc-teal-ink sm:text-[3.35rem] md:text-[3.65rem]">
          5.0
        </span>
        <div className="flex gap-0.5 pb-0.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Star key={i} className="size-[1.05rem] fill-arc-teal text-arc-teal sm:size-[1.15rem]" strokeWidth={0} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ArcFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      id="contact"
      className={cn(ARC_SECTION_SEAM_TOP, "relative flex min-h-[100dvh] flex-col overflow-hidden bg-arc-cream")}
    >
      <div className="border-b border-arc-charcoal/10 bg-[#e4d5c8]/90 py-2.5 overflow-hidden">
        <div className="animate-arc-marquee gap-10 whitespace-nowrap font-sans text-[10px] font-semibold uppercase tracking-[0.35em] text-arc-charcoal/50">
          {[0, 1].map((dup) => (
            // The second copy only makes the loop seamless; screen readers hear it once.
            <span key={dup} className="inline-flex gap-10 pr-10" aria-hidden={dup === 1 || undefined}>
              {marqueeItems.map((t) => (
                <span key={`${dup}-${t}`}>
                  {t} <span className="text-arc-teal">✦</span>
                </span>
              ))}
            </span>
          ))}
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-arc-cream/40 text-arc-charcoal">
        <div className="pointer-events-none absolute inset-0 z-0" aria-hidden>
          <Image
            src={FOOTER_AMBIENT_BG}
            alt=""
            fill
            className="object-cover object-center"
            sizes="100vw"
          />
          <div className="absolute inset-0 bg-arc-cream/30" />
        </div>

        <div className="relative z-[1] mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 pt-24 md:px-10 md:pt-32 lg:px-12 lg:pt-36">
          {/* Tier 1, address | brand | contact */}
          <div className="grid gap-14 md:grid-cols-3 md:items-start md:gap-10 lg:gap-14">
            <div className="order-2 flex flex-col gap-1.5 text-center md:order-1 md:text-left">
              <span className={footerEyebrowClass}>Visit</span>
              <address className="not-italic">
                <a
                  href={siteMeta.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    footerBodyClass,
                    "inline-block transition-colors duration-200 hover:text-arc-teal-ink",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal/55 focus-visible:ring-offset-2 focus-visible:ring-offset-arc-cream/80",
                  )}
                  aria-label={`${FOOTER_ADDRESS.line1}, ${FOOTER_ADDRESS.line2} (opens Google Maps in a new tab)`}
                >
                  <span className="block">{FOOTER_ADDRESS.line1}</span>
                  <span className="block">{FOOTER_ADDRESS.line2}</span>
                </a>
              </address>
            </div>

            <div className="order-1 flex flex-col items-center justify-center text-center md:order-2">
              <p className="max-w-[32ch] font-serif text-lg italic leading-snug text-arc-charcoal/88 sm:text-xl md:text-2xl md:leading-relaxed">
                Elevated care, extraordinary results, and a life well-lived.
              </p>
            </div>

            <div className="order-3 flex flex-col items-center text-center md:items-end md:text-right">
              <div>
                <span className={footerEyebrowClass}>Contact</span>
                <a
                  href={`tel:${siteMeta.phoneTel}`}
                  className={cn(
                    footerBodyClass,
                    "mt-2 flex min-h-[48px] items-center justify-center gap-2.5 font-medium transition-colors hover:text-arc-teal-ink md:justify-end",
                  )}
                >
                  <Phone className="size-5 shrink-0 text-arc-teal md:size-[1.35rem]" aria-hidden />
                  {siteMeta.phone}
                </a>
                <ul className="mt-2 space-y-1.5 font-sans text-sm leading-relaxed text-arc-charcoal/78 md:text-base">
                  {FOOTER_HOURS.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="my-6 h-px w-full bg-gradient-to-r from-transparent via-arc-charcoal/14 to-transparent md:my-8" aria-hidden />

          {/* Sitemap-style columns */}
          <nav className="grid grid-cols-2 gap-x-8 gap-y-9 sm:grid-cols-4" aria-label="Footer sitemap">
            {Object.entries(footerLinks).map(([heading, items]) => (
              <div key={heading}>
                <p className={cn("mb-3.5", footerEyebrowClass)}>
                  {heading}
                </p>
                <ul className="space-y-2.5 font-sans text-sm leading-snug md:text-base">
                  {items.map((item) => (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        className={footerLinkClass}
                        {...bookingLinkExternalProps(item.href)}
                      >
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="my-6 h-px w-full bg-gradient-to-r from-transparent via-arc-charcoal/14 to-transparent md:my-8" aria-hidden />
        </div>

        {/* Tier 2, full-width rail: rating flush left, social/legal centered, CTA flush right */}
        <div className="relative z-[1] w-full px-5 pb-14 pt-2 sm:px-8 md:px-12 md:pb-16 lg:px-16 xl:px-20">
          <div className="grid w-full grid-cols-1 gap-10 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-center md:gap-6 lg:gap-10">
            <div className="flex justify-center md:justify-start">
              <StarRatingBlock />
            </div>

            <div className="flex flex-col items-center gap-5 justify-self-center">
              <SocialRow />
              <p className="max-w-[min(100%,36rem)] text-center font-sans text-[10px] font-medium uppercase leading-relaxed tracking-[0.14em] text-arc-charcoal/58 sm:max-w-none sm:text-xs sm:tracking-[0.18em] md:text-[0.8125rem]">
                <span>© {year} ARC Wellness</span>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <span>All rights reserved</span>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <Link href="#" className={legalLinkClass}>
                  Sitemap
                </Link>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <Link href="/privacy" className={legalLinkClass}>
                  Privacy
                </Link>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <Link href="/terms" className={legalLinkClass}>
                  Terms
                </Link>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <Link href="#" className={legalLinkClass}>
                  Accessibility
                </Link>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <button type="button" className={cn(legalLinkClass, "cursor-pointer border-0 bg-transparent p-0")} onClick={openCookieSettings}>
                  Cookie settings
                </button>
                <span className="mx-1.5 text-arc-charcoal/28" aria-hidden>
                  |
                </span>
                <button type="button" className={cn(legalLinkClass, "cursor-pointer border-0 bg-transparent p-0")} onClick={scrollMainToTop}>
                  Back to top
                </button>
              </p>
            </div>

            <div className="flex flex-col items-center text-center md:items-end md:justify-self-end md:text-right">
              <p className={footerEyebrowClass}>New patients</p>
              <Link
                href={siteMeta.bookingUrl}
                {...bookingLinkExternalProps(siteMeta.bookingUrl)}
                className="mt-4 inline-block font-serif text-xl italic text-arc-teal-ink transition-colors hover:text-arc-teal-ink-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal/50 focus-visible:ring-offset-2 focus-visible:ring-offset-arc-cream/80 sm:text-2xl md:text-[1.75rem]"
              >
                Schedule your consultation
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

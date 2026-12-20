"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import {
  CONSENT_STORAGE_KEY,
  OPEN_COOKIE_SETTINGS_EVENT,
  defaultConsent,
  readConsent,
  saveConsent,
  type ConsentChoice,
} from "@/lib/consent";
import { cn } from "@/lib/utils";

/**
 * Cookie pop-up: a card at the bottom right (full width on phones) until the visitor
 * chooses, and the same card with switches when the footer's "Cookie settings" is used.
 * It does not block the page, so it is a non-modal dialog that keeps the page usable.
 * It sits below the header and menu layers (z-[11000]+), so an open menu covers it.
 */

const SERVER_SNAPSHOT = "__server__";
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function storedSnapshot() {
  try {
    return window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

const buttonBase =
  "min-h-12 flex-1 cursor-pointer rounded-full px-4 font-sans text-[15px] font-semibold leading-none transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7EFE7]";
const primaryButton = cn(
  buttonBase,
  "border border-white/60 bg-arc-teal text-[#1f1f1f] shadow-[0_8px_22px_rgba(131,208,187,0.35)] hover:bg-arc-teal-hover",
);
const secondaryButton = cn(
  buttonBase,
  "border border-arc-charcoal/35 bg-transparent text-arc-charcoal hover:border-arc-charcoal/60 hover:bg-arc-charcoal/[0.04]",
);
const textLink =
  "text-arc-charcoal underline underline-offset-[3px] hover:decoration-arc-teal-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7EFE7] rounded-sm";

type SwitchRowProps = {
  title: string;
  description: string;
  checked: boolean;
  locked?: boolean;
  onChange?: (next: boolean) => void;
};

function SwitchRow({ title, description, checked, locked = false, onChange }: SwitchRowProps) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4 border-b border-arc-charcoal/12 py-3.5">
      <div>
        <p id={`${id}-t`} className="mb-0.5 font-sans text-[15px] font-semibold text-arc-charcoal">
          {title}
        </p>
        <p id={`${id}-d`} className="font-sans text-[13.5px] leading-[1.45] text-arc-charcoal/80">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-d`}
        aria-disabled={locked || undefined}
        onClick={() => {
          if (!locked) onChange?.(!checked);
        }}
        className={cn(
          "relative mt-0.5 h-7 w-[46px] flex-none rounded-full transition-colors duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-arc-teal-ink focus-visible:ring-offset-2 focus-visible:ring-offset-[#F7EFE7]",
          checked ? "bg-arc-teal-ink" : "bg-[#7d7976]",
          locked ? "cursor-not-allowed opacity-60" : "cursor-pointer",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute top-[3px] size-[22px] rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)] motion-safe:transition-[left] motion-safe:duration-200",
            checked ? "left-[21px]" : "left-[3px]",
          )}
        />
      </button>
    </div>
  );
}

export function ArcCookieConsent() {
  const stored = useSyncExternalStore(subscribe, storedSnapshot, () => SERVER_SNAPSHOT);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [draft, setDraft] = useState<ConsentChoice | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const prefsHeadingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const bodyId = useId();

  useEffect(() => {
    const open = () => {
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setDraft(null);
      setShowPrefs(true);
      setSettingsOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, open);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, open);
  }, []);

  const view = showPrefs ? "prefs" : "banner";
  useEffect(() => {
    if (view === "prefs") prefsHeadingRef.current?.focus({ preventScroll: true });
  }, [view, settingsOpen]);

  // Nothing on the server or during hydration: the choice lives in this browser only.
  if (stored === SERVER_SNAPSHOT) return null;

  const saved = stored ? readConsent() : null;
  const visible = settingsOpen || saved === null;
  if (!visible) return null;

  const current = draft ?? saved ?? defaultConsent();

  const close = (choice: ConsentChoice) => {
    saveConsent(choice);
    const opener = openerRef.current;
    openerRef.current = null;
    setSettingsOpen(false);
    setShowPrefs(false);
    setDraft(null);
    listeners.forEach((notify) => notify());
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || view !== "prefs") return;
    event.stopPropagation();
    if (settingsOpen && saved) {
      // Opened from the footer: leave without changing anything.
      const opener = openerRef.current;
      openerRef.current = null;
      setSettingsOpen(false);
      setShowPrefs(false);
      setDraft(null);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    } else {
      setShowPrefs(false);
    }
  };

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
      aria-describedby={view === "banner" ? bodyId : undefined}
      onKeyDown={onKeyDown}
      data-arc-cookie-consent=""
      className={cn(
        "fixed inset-x-3 bottom-3 z-[10990] rounded-[20px] border border-arc-charcoal/12 bg-[#F7EFE7] px-5 pb-4 pt-5 text-arc-charcoal",
        "shadow-[0_24px_60px_rgba(44,44,44,0.18),0_2px_6px_rgba(44,44,44,0.06)]",
        "md:inset-x-auto md:bottom-6 md:right-6 md:w-[420px] md:px-6 md:pb-5 md:pt-6",
        "max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain",
        "motion-safe:animate-[arc-consent-in_0.5s_ease-out_0.4s_both]",
      )}
      data-lenis-prevent=""
    >
      {view === "banner" ? (
        <>
          <h2 id={titleId} className="mb-2 font-serif text-xl font-semibold leading-tight tracking-[-0.01em] md:text-[22px]">
            Your <em className="font-medium italic text-arc-teal-ink-hover">privacy</em>
          </h2>
          <p id={bodyId} className="mb-[18px] font-sans text-[15px] leading-[1.55] text-arc-charcoal/[0.86]">
            We use essential cookies to make this site work. With your permission, we&rsquo;d also like to use
            analytics and marketing cookies to see how visitors use the site and to measure our ads.{" "}
            <Link href="/privacy" className={textLink}>
              Privacy policy
            </Link>
          </p>
          <div className="flex gap-2.5">
            <button type="button" className={secondaryButton} onClick={() => close({ analytics: false, marketing: false })}>
              Reject all
            </button>
            <button type="button" className={primaryButton} onClick={() => close({ analytics: true, marketing: true })}>
              Accept all
            </button>
          </div>
          <button
            type="button"
            className={cn(textLink, "mx-auto mt-3.5 block min-h-6 cursor-pointer border-0 bg-transparent px-1 font-sans text-sm font-medium")}
            onClick={() => setShowPrefs(true)}
          >
            Manage preferences
          </button>
        </>
      ) : (
        <>
          <h2
            id={titleId}
            ref={prefsHeadingRef}
            tabIndex={-1}
            className="mb-1 font-serif text-xl font-semibold leading-tight tracking-[-0.01em] outline-none md:text-[22px]"
          >
            Cookie <em className="font-medium italic text-arc-teal-ink-hover">preferences</em>
          </h2>
          <div className="mb-[18px] mt-3 border-t border-arc-charcoal/12">
            <SwitchRow
              title="Essential"
              description="Keep the site working, for example remembering this choice. Always on."
              checked
              locked
            />
            <SwitchRow
              title="Analytics"
              description="Google Analytics and Microsoft Clarity: which pages are visited and how the site is used, so we can improve it."
              checked={current.analytics}
              onChange={(analytics) => setDraft({ ...current, analytics })}
            />
            <SwitchRow
              title="Marketing"
              description="Google Ads and Meta (Facebook): measure our ads and social media campaigns."
              checked={current.marketing}
              onChange={(marketing) => setDraft({ ...current, marketing })}
            />
          </div>
          <div className="flex gap-2.5">
            <button type="button" className={secondaryButton} onClick={() => close({ analytics: false, marketing: false })}>
              Reject all
            </button>
            <button type="button" className={primaryButton} onClick={() => close(current)}>
              Save choices
            </button>
          </div>
        </>
      )}
    </section>
  );
}

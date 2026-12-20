"use client";

/** Target of the skip link: the page content between the header and the footer. */
export const ARC_MAIN_CONTENT_ID = "main-content";

/**
 * "Skip to main content" (WCAG 2.4.1). Hidden until it gets keyboard focus, so nothing
 * changes for mouse and touch visitors. Moves focus without scrolling or touching the URL,
 * so Lenis and the hash-based scroll restore are left alone.
 */
export function ArcSkipLink() {
  return (
    <a
      href={`#${ARC_MAIN_CONTENT_ID}`}
      onClick={(event) => {
        const target = document.getElementById(ARC_MAIN_CONTENT_ID);
        if (!target) return;
        event.preventDefault();
        target.focus({ preventScroll: true });
      }}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[12000] focus:rounded-full focus:bg-arc-cream focus:px-5 focus:py-3 focus:font-sans focus:text-sm focus:font-medium focus:text-arc-charcoal focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-arc-teal/60"
    >
      Skip to main content
    </a>
  );
}

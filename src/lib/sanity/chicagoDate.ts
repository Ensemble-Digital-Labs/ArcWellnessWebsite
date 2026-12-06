import { displayDateToIso } from "./dates";

const CHICAGO = "America/Chicago";

/** Calendar YYYY-MM-DD in America/Chicago for an instant. */
export function chicagoCalendarDate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: CHICAGO,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  if (!year || !month || !day) {
    throw new Error("Could not format America/Chicago calendar date.");
  }
  return `${year}-${month}-${day}`;
}

/**
 * True when the post's published display date is on or before "today" in Chicago.
 * `publishedAtDisplay` is site form like `04 Dec 2026`.
 */
export function isPublishedOnOrBeforeChicagoToday(
  publishedAtDisplay: string,
  now: Date = new Date(),
): boolean {
  const iso = displayDateToIso(publishedAtDisplay);
  return iso <= chicagoCalendarDate(now);
}

export function shouldIncludeFuturePosts(
  envValue: string | undefined = process.env.CMS_INCLUDE_FUTURE,
): boolean {
  return envValue?.trim().toLowerCase() === "true";
}

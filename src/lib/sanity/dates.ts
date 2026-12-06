const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const MONTH_INDEX: Record<string, number> = Object.fromEntries(
  MONTHS.map((name, index) => [name.toLowerCase(), index]),
);

/** Display form used on the site, e.g. `04 Dec 2026`. */
export function isoDateToDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    throw new Error(`Invalid ISO date for display conversion: ${isoDate}`);
  }
  const year = match[1];
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    throw new Error(`Invalid ISO date for display conversion: ${isoDate}`);
  }
  const dayText = String(day).padStart(2, "0");
  return `${dayText} ${MONTHS[monthIndex]} ${year}`;
}

/** Parse site display dates without timezone shifts. */
export function displayDateToIso(display: string): string {
  const match = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})$/.exec(display.trim());
  if (!match) {
    throw new Error(`Invalid display date: ${display}`);
  }
  const day = Number(match[1]);
  const monthIndex = MONTH_INDEX[match[2].toLowerCase()];
  const year = Number(match[3]);
  if (monthIndex === undefined || day < 1 || day > 31) {
    throw new Error(`Invalid display date: ${display}`);
  }
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

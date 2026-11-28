export const SITE_URL = "https://turingalab.in";

/**
 * Converts a display date (e.g. "Nov 28, 2026") to ISO-8601 (YYYY-MM-DD).
 * Returns the original string if parsing fails.
 */
export function toIsoDate(dateStr) {
  if (!dateStr) return undefined;
  const parsed = new Date(`${dateStr} UTC`);
  if (Number.isNaN(parsed.getTime())) {
    const fallback = new Date(dateStr);
    return Number.isNaN(fallback.getTime()) ? dateStr : fallback.toISOString().split("T")[0];
  }
  return parsed.toISOString().split("T")[0];
}

/**
 * Upper bound on serving windows per day.
 *
 * Four covers every real shift pattern this app is for — lunch, afternoon,
 * dinner, late night — while keeping an accidental or malicious payload from
 * writing an unbounded number of rows per weekday.
 */
export const MAX_RANGES_PER_DAY = 4;

/** What the dashboard prefills when the operator adds another window. */
export const NEW_RANGE_OPEN_TIME = "09:00";
export const NEW_RANGE_CLOSE_TIME = "18:00";

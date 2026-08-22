/**
 * The midnight rule, in one place.
 *
 * Serving windows are stored as two "HH:MM" strings and nothing else. When
 * the closing time is not strictly after the opening time, the window ends on
 * the FOLLOWING calendar day — 20:00-02:00 runs into Tuesday morning, and
 * 20:00-00:00 stops exactly at midnight.
 *
 * Encoding it as a relation between the two values rather than as a stored
 * flag means the two can never disagree. There is no state where a row claims
 * to cross midnight while its times say otherwise.
 *
 * These functions are pure and free of database imports on purpose: the
 * dashboard renders the same rule to label a window as running past midnight,
 * and it must be the same rule, not a second implementation of it.
 */

interface TimeRangeLike {
  openTime: string;
  closeTime: string;
}

export function crossesMidnight(range: TimeRangeLike): boolean {
  return range.closeTime <= range.openTime;
}

/**
 * Whether `current` falls inside the part of `range` that belongs to the
 * range's OWN day.
 *
 * For a window that crosses midnight this covers the evening half only —
 * 20:00-02:00 matches 23:30 but not 01:00, because 01:00 belongs to the next
 * calendar day and is answered by `isTimeWithinNextDayPart`.
 *
 * Both ends are inclusive, matching the behaviour the single-range version
 * had: a shop closing at 14:00 is still open at exactly 14:00.
 */
export function isTimeWithinSameDayPart(
  current: string,
  range: TimeRangeLike
): boolean {
  if (crossesMidnight(range)) {
    return current >= range.openTime;
  }

  return current >= range.openTime && current <= range.closeTime;
}

/**
 * Whether `current` falls inside the part of `range` that spills into the day
 * AFTER the one the range belongs to.
 *
 * Only meaningful for a window that crosses midnight, and it is what makes
 * 01:00 on Tuesday resolve against MONDAY's 20:00-02:00. Looking only at the
 * current weekday is why the previous implementation reported a closed shop
 * to everyone ordering after midnight.
 */
export function isTimeWithinNextDayPart(
  current: string,
  range: TimeRangeLike
): boolean {
  if (!crossesMidnight(range)) return false;

  return current <= range.closeTime;
}

/** Sorted by opening time, which is also the order they are displayed in. */
export function sortRanges<T extends TimeRangeLike>(ranges: T[]): T[] {
  return [...ranges].sort((a, b) => a.openTime.localeCompare(b.openTime));
}

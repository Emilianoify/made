/**
 * Smoke test for src/lib/time-range.ts — run with `pnpm smoke:schedule`.
 *
 * The midnight rule decides whether the shop accepts orders, and it is the
 * kind of logic nobody re-checks by hand: verifying 01:00 on a Tuesday
 * against Monday's 20:00-02:00 window means waiting until 01:00 on a Tuesday.
 * These are pure functions with no database, so they get checked directly
 * until the project has a real test runner.
 *
 * The bug this exists to prevent is the one that shipped: a plain string
 * comparison, `current >= open && current <= close`, which can never be true
 * for a window that wraps past midnight.
 */
import {
  crossesMidnight,
  isTimeWithinNextDayPart,
  isTimeWithinSameDayPart,
  sortRanges,
} from "../src/lib/time-range";

let failures = 0;
function check(label: string, ok: boolean, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures++;
}

const lunch = { openTime: "10:00", closeTime: "14:00" };
const night = { openTime: "20:00", closeTime: "02:00" };
const untilMidnight = { openTime: "20:00", closeTime: "00:00" };

// ─── Which windows wrap ──────────────────────────────────

check("an ordinary window does not cross", !crossesMidnight(lunch));
check("20:00-02:00 crosses", crossesMidnight(night));
check("20:00-00:00 crosses", crossesMidnight(untilMidnight));

// ─── Same-day part ───────────────────────────────────────

check("lunch is open at its opening minute", isTimeWithinSameDayPart("10:00", lunch));
check("lunch is open midway", isTimeWithinSameDayPart("12:30", lunch));
check("lunch is open at its closing minute", isTimeWithinSameDayPart("14:00", lunch));
check("lunch is shut a minute early", !isTimeWithinSameDayPart("09:59", lunch));
check("lunch is shut a minute late", !isTimeWithinSameDayPart("14:01", lunch));

check("night is open at 20:00", isTimeWithinSameDayPart("20:00", night));
check("night is open at 23:59", isTimeWithinSameDayPart("23:59", night));
check("night is shut at 19:59", !isTimeWithinSameDayPart("19:59", night));
// 01:00 belongs to the following calendar day; the same-day half must not
// claim it, or a window would match twice and yesterday's would be ignored.
check("night's own day does not own 01:00", !isTimeWithinSameDayPart("01:00", night));

// ─── Next-day part ───────────────────────────────────────

check("night still serves at 00:00", isTimeWithinNextDayPart("00:00", night));
check("night still serves at 01:00", isTimeWithinNextDayPart("01:00", night));
check("night still serves at 02:00", isTimeWithinNextDayPart("02:00", night));
check("night is shut at 02:01", !isTimeWithinNextDayPart("02:01", night));
check("night does not leak into 19:00", !isTimeWithinNextDayPart("19:00", night));

check(
  "a window ending at midnight spills only to 00:00",
  isTimeWithinNextDayPart("00:00", untilMidnight) &&
    !isTimeWithinNextDayPart("00:01", untilMidnight)
);

check("an ordinary window never spills", !isTimeWithinNextDayPart("12:00", lunch));

// ─── The regression this file is named after ─────────────

// The previous implementation was `current >= open && current <= close`.
// Every one of these was false under it, at every hour of the night.
for (const time of ["20:00", "23:00", "00:30", "01:59"]) {
  const open =
    isTimeWithinSameDayPart(time, night) || isTimeWithinNextDayPart(time, night);
  check(`split shift is open at ${time}`, open);
}

// ─── Ordering ────────────────────────────────────────────

const sorted = sortRanges([night, lunch]);
check(
  "windows sort by opening time",
  sorted[0].openTime === "10:00" && sorted[1].openTime === "20:00",
  sorted.map((r) => r.openTime).join(", ")
);

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);

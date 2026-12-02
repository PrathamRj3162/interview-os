/**
 * Hard time limit for interviews. The timer shown in the room ends at `duration_min`; after a short grace period
 * (to finish the answer being given) the round closes: the server refuses new turns and code runs, and the room
 * ends itself and builds the report. Client-safe (no server imports).
 */
export const OVERTIME_GRACE_S = 120;

type Timed = { started_at: string; duration_min: number };

/** When the shown timer reaches zero (ms since epoch). */
export const interviewDeadline = (iv: Timed) => new Date(iv.started_at).getTime() + iv.duration_min * 60_000;

/** When the round closes for good: the deadline plus the grace period. */
export const interviewClosesAt = (iv: Timed) => interviewDeadline(iv) + OVERTIME_GRACE_S * 1000;

export const interviewTimedOut = (iv: Timed, now = Date.now()) => now > interviewClosesAt(iv);

export const TIME_UP_MESSAGE = "Time's up — this interview has ended. Open it to get your report.";

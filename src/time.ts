import { Timespan } from "@spacexr/quantia";
/** Supported input scale labels. This package performs no UTC/TDB conversion. */
export type JulianTimeScale = "UTC" | "TDB";
/** Julian day plus an explicit scale. UTC Date input is an approximation for dynamical models. */
export class JulianDate {
    /** Milliseconds in a fixed 86400-second day. */ public static readonly DayMs = 86400000;
    /** UTC Julian day at the Unix epoch, 1970-01-01T00:00:00Z. */ public static readonly J1970 = 2440587.5;
    /** Dynamical J2000 epoch, Julian day. */ public static readonly J2000 = 2451545;
    private constructor(
        /** Numeric Julian day in the explicitly labelled time scale. */
        public readonly value: number,
        /** Time scale of value; no conversion between UTC and TDB is inferred. */
        public readonly timeScale: JulianTimeScale,
    ) {
        if (!Number.isFinite(value)) throw new RangeError("Invalid Julian day");
        Object.freeze(this);
    }
    /** Convert a valid JavaScript UTC date to its approximate UTC Julian day. */
    public static fromUtcDate(date: Date): JulianDate {
        return new JulianDate(date.valueOf() / JulianDate.DayMs + JulianDate.J1970, "UTC");
    }
    /** Supply a Julian day in a known scale without silently applying a scale conversion. */
    public static fromJulianDay(value: number, timeScale: JulianTimeScale): JulianDate {
        if (timeScale !== "UTC" && timeScale !== "TDB") throw new TypeError("Unknown Julian time scale");
        return new JulianDate(value, timeScale);
    }
    /** Convert a numeric UTC Julian day into a JavaScript date. */
    public static utcJulianDayToDate(julian: number): Date {
        if (!Number.isFinite(julian)) throw new RangeError("Invalid Julian day");
        const date = new Date((julian - JulianDate.J1970) * JulianDate.DayMs);
        if (!Number.isFinite(date.valueOf())) throw new RangeError("Julian day is outside the JavaScript Date range");
        return date;
    }
    /** Convert to a UTC date, refusing to reinterpret a TDB value as UTC. */
    public toUtcDate(): Date {
        if (this.timeScale !== "UTC") throw new TypeError("A TDB-to-UTC conversion is not provided");
        return JulianDate.utcJulianDayToDate(this.value);
    }
    /** Signed number of fixed days from J2000 in the supplied scale. */ public get daysSinceJ2000(): number {
        return this.value - JulianDate.J2000;
    }
    /** Fixed-day offset from the numeric J2000 anchor, in seconds; no leap-second correction is applied. */ public durationSinceJ2000(): Timespan {
        return new Timespan(this.daysSinceJ2000 * 86400, Timespan.Units.s);
    }
}

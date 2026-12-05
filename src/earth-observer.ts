/** Moon horizon crossings for a selected civil day. Missing crossings use explicit flags. */
export interface IMoonTimes {
    /** First rising crossing in the UTC day, when detected. */ rise?: Date;
    /** First setting crossing in the UTC day, when detected. */ set?: Date;
    /** Crossings found, or the sampled side of the horizon when none are detected. */ status:
        "crosses" | "above" | "below";
}
import { JulianDate } from "./time";
export { JulianDate } from "./time";
import { Scalar, Angle, Length } from "@spacexr/quantia";

/**
 * Earth observer horizon coordinates. Azimuth and altitudeRadians are radians; azimuthRadians starts at south and increases toward west. The optional lunar distanceMetres is metres, not the metre convention of ephemeris position vectors.
 */
export class HorizonVector {
    /** Azimuth as a new Quantia angle, measured from south toward west. */ public get azimuth(): Angle {
        return new Angle(this.azimuthRadians, Angle.Units.r);
    }
    /** Altitude as a new Quantia angle. */ public get altitude(): Angle {
        return new Angle(this.altitudeRadians, Angle.Units.r);
    }
    /** Optional observer-to-body distance as a new Quantia length in metres. */ public get distance():
        Length | undefined {
        return this.distanceMetres === undefined ? undefined : new Length(this.distanceMetres, Length.Units.m);
    }
    /**
     * Optional lunar distanceMetres in metres.
     */
    public distanceMetres?: number;
    /**
     * Optional lunar parallactic angle in radians.
     */
    public parallacticAngleRadians?: number;

    /**
     * Store the documented HorizonVector values. Inputs use the units specified by the class contract.
     * @param azimuthRadians - Azimuth in radians measured from south toward west.
     * @param altitudeRadians - Altitude in radians above the local horizon.
     */
    public constructor(
        /**
         * Azimuth in radians measured from south toward west.
         */
        public azimuthRadians: number,
        /**
         * Altitude in radians above the local horizon.
         */

        public altitudeRadians: number,
    ) {}
}

/**
 * Equatorial direction in radians. Right ascension is an angle here, not hours; optional lunar distanceMetres is metres.
 */
export class EquatorialVector {
    /**
     * Optional lunar distanceMetres in metres.
     */
    public distanceMetres?: number;

    /**
     * Store the documented EquatorialVector values. Inputs use the units specified by the class contract.
     * @param rightAscensionRadians - Equatorial right ascension in radians, not hours.
     * @param declinationRadians - Equatorial declination in radians.
     */
    public constructor(
        /**
         * Equatorial right ascension in radians, not hours.
         */
        public rightAscensionRadians: number,
        /**
         * Equatorial declination in radians.
         */

        public declinationRadians: number,
    ) {}
}

/**
 * Approximate lunar illuminated fraction, phase cycle and bright-limb position angle. Fraction is 0..1; phase is 0..1; angle is radians.
 */
export class MoonState {
    /**
     * Store the documented MoonState values. Inputs use the units specified by the class contract.
     * @param fraction - Illuminated fraction of the lunar disc in 0..1.
     * @param phase - Lunar phase coordinate in 0..1, with zero at new moon.
     * @param angleRadians - Lunar bright-limb position angle in radians.
     */
    public constructor(
        /**
         * Illuminated fraction of the lunar disc in 0..1.
         */
        public fraction: number,
        /**
         * Lunar phase coordinate in 0..1, with zero at new moon.
         */

        public phase: number,
        /**
         * Lunar bright-limb position angle in radians.
         */

        public angleRadians: number,
    ) {}
}

/**
 * One Earth solar-altitudeRadians event definition. The threshold angle is degrees; riseName and setName name the output Date fields.
 */
export class SunTrajectoryConfig {
    /**
     * Store the documented SunTrajectoryConfig values. Inputs use the units specified by the class contract.
     * @param angleDegrees - Solar altitude threshold in degrees.
     * @param riseName - Identifier assigned to a rising crossing.
     * @param setName - Identifier assigned to a setting crossing.
     */
    public constructor(
        /**
         * Solar altitude threshold in degrees.
         */
        public readonly angleDegrees: number,
        /**
         * Identifier assigned to a rising crossing.
         */

        public readonly riseName: string,
        /**
         * Identifier assigned to a setting crossing.
         */

        public readonly setName: string,
    ) {
        if (!Number.isFinite(angleDegrees) || Math.abs(angleDegrees) > 90 || !riseName || !setName)
            throw new RangeError("Invalid solar trajectory");
        Object.freeze(this);
    }
}

/**
 * Earth-only low-precision Sun/Moon observer model derived from SunCalc.
 * Public geographic lat/lon inputs are degrees. Output azimuthRadians is radians measured from south toward west;
 * altitudeRadians and all internal angular helpers are radians. This is not a Mars refraction or horizon model.
 * Solar and lunar events carry explicit crossing status and optional times.
 */

export class CelestialTracker {
    private static readonly transitOffsetDays = 0.0009;
    private static julianCycle(d: number, lw: number): number {
        return Math.round(d - CelestialTracker.transitOffsetDays - lw / (2 * Math.PI));
    }
    /**
     * Fixed Earth obliquity used by this approximate observer model, in radians.
     */
    public static readonly EarthObliquity = Scalar.DEG2RAD * 23.4397;
    /**
     * Precomputed sine of the adopted Earth obliquity.
     */
    public static readonly EarthObliquity_Sin = Math.sin(CelestialTracker.EarthObliquity);
    /**
     * Precomputed cosine of the adopted Earth obliquity.
     */
    public static readonly EarthObliquity_Cos = Math.cos(CelestialTracker.EarthObliquity);

    /**
     * Configurable Earth solar-altitudeRadians thresholds and event names. The shared defaults are immutable; pass explicit trajectories to GetSunTimes for custom thresholds.
     */
    public static readonly SunTrajectories: readonly SunTrajectoryConfig[] = Object.freeze([
        new SunTrajectoryConfig(-0.833, "sunrise", "sunset"),
        new SunTrajectoryConfig(-0.3, "sunriseEnd", "sunsetStart"),
        new SunTrajectoryConfig(-6, "dawn", "dusk"),
        new SunTrajectoryConfig(-12, "nauticalDawn", "nauticalDusk"),
        new SunTrajectoryConfig(-18, "nightEnd", "night"),
        new SunTrajectoryConfig(6, "goldenHourEnd", "goldenHour"),
    ]);

    private static _ApproxTransit(Ht: number, lw: number, n: number): number {
        return CelestialTracker.transitOffsetDays + (Ht + lw) / (2 * Math.PI) + n;
    }
    private static _SolarTransitJ(ds: number, M: number, L: number): number {
        return JulianDate.J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    }

    private static _HourAngle(h: number, phi: number, d: number): number {
        return Math.acos(
            Math.max(-1, Math.min(1, (Math.sin(h) - Math.sin(phi) * Math.sin(d)) / (Math.cos(phi) * Math.cos(d)))),
        );
    }
    private static _ObserverAngle(height: number): number {
        return (-2.076 * Math.sqrt(height)) / 60;
    }

    // returns set time for the given sun altitudeRadians
    private static _GetSetJ(h: number, lw: number, phi: number, dec: number, n: number, M: number, L: number): number {
        const w = CelestialTracker._HourAngle(h, phi, dec),
            a = CelestialTracker._ApproxTransit(w, lw, n);
        return CelestialTracker._SolarTransitJ(a, M, L);
    }

    /**
     * Compute the Earth observer azimuthRadians from hour angle, geographic latitude and declinationRadians, all radians. Result is radians measured from south toward west.
     * @param H - Hour angle in radians.
     * @param phi - Geographic latitude in radians.
     * @param dec - Equatorial declination in radians.
     * @returns Result in the units stated in this method contract.
     */
    public static Azimuth(H: number, phi: number, dec: number): number {
        return Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi));
    }

    /**
     * Compute Earth observer altitudeRadians in radians from hour angle, geographic latitude and declinationRadians in radians.
     * @param H - Hour angle in radians.
     * @param phi - Geographic latitude in radians.
     * @param dec - Equatorial declination in radians.
     * @returns Result in the units stated in this method contract.
     */
    public static Altitude(H: number, phi: number, dec: number): number {
        return Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H));
    }

    /**
     * Approximate sidereal angle in radians. d is days from J2000; lw is west-positive longitude in radians.
     * @param d - Fixed days since the numeric J2000 anchor.
     * @param lw - West-positive geographic longitude in radians.
     * @returns Result in the units stated in this method contract.
     */
    public static SiderealTime(d: number, lw: number): number {
        return Scalar.DEG2RAD * (280.16 + 360.9856235 * d) - lw;
    }

    /**
     * Convert ecliptic longitude and latitude in radians to declinationRadians in radians using the adopted Earth obliquity.
     * @param l - Ecliptic longitude in radians.
     * @param b - Ecliptic latitude in radians.
     * @returns Result in the units stated in this method contract.
     */
    public static Declination(l: number, b: number): number {
        return Math.asin(
            Math.sin(b) * CelestialTracker.EarthObliquity_Cos +
                Math.sin(l) * CelestialTracker.EarthObliquity_Sin * Math.cos(b),
        );
    }

    /**
     * Convert ecliptic longitude and latitude in radians to right ascension in radians, not hours.
     * @param l - Ecliptic longitude in radians.
     * @param b - Ecliptic latitude in radians.
     * @returns Result in the units stated in this method contract.
     */
    public static RightAscension(l: number, b: number): number {
        return Math.atan2(
            Math.sin(l) * CelestialTracker.EarthObliquity_Cos - Math.tan(b) * CelestialTracker.EarthObliquity_Sin,
            Math.cos(l),
        );
    }

    /**
     * Approximate solar ecliptic longitude in radians from the solar mean anomaly in radians.
     * @param M - Mean anomaly in radians.
     * @returns Result in the units stated in this method contract.
     */
    public static EclipticLongitude(M: number): number {
        const C = Scalar.DEG2RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M));
        const P = Scalar.DEG2RAD * 102.9372;
        return M + C + P + Math.PI;
    }

    /**
     * Approximate solar mean anomaly in radians from fixed days since J2000.
     * @param d - Fixed days since the numeric J2000 anchor.
     * @returns Result in the units stated in this method contract.
     */
    public static SolarMeanAnomaly(d: number): number {
        return Scalar.DEG2RAD * (357.5291 + 0.98560028 * d);
    }

    /**
     * Approximate equatorial solar direction in radians for days since J2000.
     * @param d - Fixed days since the numeric J2000 anchor.
     * @returns Result in the units stated in this method contract.
     */
    public static SunCoords(d: number): EquatorialVector {
        const M = CelestialTracker.SolarMeanAnomaly(d);
        const L = CelestialTracker.EclipticLongitude(M);
        return new EquatorialVector(CelestialTracker.RightAscension(L, 0), CelestialTracker.Declination(L, 0));
    }

    // calculates sun times for a given date, latitude/longitude, and, optionally,
    // the observer height (in meters) relative to the horizon

    /**
     * Compute solar transits and per-threshold crossing records. Polar no-crossing events have an explicit status and no fabricated Date.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param lat - Geographic latitude in degrees, north positive, in -90..90.
     * @param lng - Geographic longitude in degrees, east positive, in -180..180.
     * @param height - Non-negative horizon height in metres for the numeric API, or a Length in EarthObserver.
     * @param trajectories - Solar-altitude thresholds and event names; defaults to the immutable Earth thresholds.
     * @returns Solar transits and explicit crossing statuses.
     */
    public static GetSunTimes(
        date: Date,
        lat: number,
        lng: number,
        height = 0,
        trajectories: readonly SunTrajectoryConfig[] = CelestialTracker.SunTrajectories,
    ): ISunTimes {
        validateObserver(date, lat, lng);
        if (!Number.isFinite(height) || height < 0) throw new RangeError("Observer height must be non-negative metres");

        const lw = Scalar.DEG2RAD * -lng;
        const phi = Scalar.DEG2RAD * lat;
        const dh = CelestialTracker._ObserverAngle(height);
        const d = JulianDate.fromUtcDate(date).daysSinceJ2000;
        const n = CelestialTracker.julianCycle(d, lw);
        const ds = CelestialTracker._ApproxTransit(0, lw, n);
        const M = CelestialTracker.SolarMeanAnomaly(ds);
        const L = CelestialTracker.EclipticLongitude(M);
        const dec = CelestialTracker.Declination(L, 0);
        const Jnoon = CelestialTracker._SolarTransitJ(ds, M, L);

        const result: ISunTimes = {
            solarNoon: JulianDate.utcJulianDayToDate(Jnoon),
            nadir: JulianDate.utcJulianDayToDate(Jnoon - 0.5),
            events: [],
        };

        const times = trajectories;
        for (const time of times)
            if (
                !Number.isFinite(time.angleDegrees) ||
                Math.abs(time.angleDegrees) > 90 ||
                !time.riseName ||
                !time.setName
            )
                throw new RangeError("Invalid solar trajectory");

        for (let i = 0, len = times.length; i < len; i += 1) {
            const time = times[i];
            const h0 = (time.angleDegrees + dh) * Scalar.DEG2RAD;

            const baseline = Math.sin(phi) * Math.sin(dec),
                amplitude = Math.abs(Math.cos(phi) * Math.cos(dec));
            const threshold = Math.sin(h0);
            const status: SunEventStatus =
                amplitude < 1e-12
                    ? baseline >= threshold
                        ? "above"
                        : "below"
                    : threshold > baseline + amplitude
                      ? "below"
                      : threshold < baseline - amplitude
                        ? "above"
                        : "crosses";
            const event: ISunEventTimes = {
                riseName: time.riseName,
                setName: time.setName,
                thresholdDegrees: time.angleDegrees,
                status,
            };
            if (status === "crosses") {
                const Jset = CelestialTracker._GetSetJ(h0, lw, phi, dec, n, M, L);
                const Jrise = Jnoon - (Jset - Jnoon);
                event.rise = JulianDate.utcJulianDayToDate(Jrise);
                event.set = JulianDate.utcJulianDayToDate(Jset);
            }
            result.events.push(event);
        }

        return result;
    }

    /**
     * Compute Earth solar direction. Geographic inputs are degrees; returned azimuthRadians and altitudeRadians are radians, with south-to-west azimuthRadians.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param lat - Geographic latitude in degrees, north positive, in -90..90.
     * @param lon - Geographic longitude in degrees, east positive, in -180..180.
     * @returns Result in the units stated in this method contract.
     */
    public static GetSunPosition(date: Date, lat: number, lon: number): HorizonVector {
        validateObserver(date, lat, lon);
        const lw = -lon * Scalar.DEG2RAD;
        const phi = lat * Scalar.DEG2RAD;
        const d = JulianDate.fromUtcDate(date).daysSinceJ2000;

        const c = CelestialTracker.SunCoords(d);
        const H = CelestialTracker.SiderealTime(d, lw) - c.rightAscensionRadians;

        return new HorizonVector(
            CelestialTracker.Azimuth(H, phi, c.declinationRadians),
            CelestialTracker.Altitude(H, phi, c.declinationRadians),
        );
    }

    // moon calculations, based on http://aa.quae.nl/en/reken/hemelpositie.html formulas
    private static _MoonCoords(d: number): EquatorialVector {
        // geocentric ecliptic coordinates of the moon
        const L = Scalar.DEG2RAD * (218.316 + 13.176396 * d); // ecliptic longitude
        const M = Scalar.DEG2RAD * (134.963 + 13.064993 * d); // mean anomaly
        const F = Scalar.DEG2RAD * (93.272 + 13.22935 * d); // mean distanceMetres

        const l = L + Scalar.DEG2RAD * 6.289 * Math.sin(M); // longitude
        const b = Scalar.DEG2RAD * 5.128 * Math.sin(F); // latitude
        const dt = (385001 - 20905 * Math.cos(M)) * 1000; // distanceMetres to the moon in metres

        const v = new EquatorialVector(CelestialTracker.RightAscension(l, b), CelestialTracker.Declination(l, b));
        v.distanceMetres = dt;
        return v;
    }

    private static _AstroRefraction(h: number): number {
        if (h < 0)
            // the following formula works for positive altitudes only.
            h = 0; // if h = -0.08901179 a div/0 would occur.

        // formula 16.4 of "Astronomical Algorithms" 2nd edition by Jean Meeus (Willmann-Bell, Richmond) 1998.
        // 1.02 / tan(h + 10.26 / (h + 5.10)) h in degrees, result in arc minutes -> converted to rad:
        return 0.0002967 / Math.tan(h + 0.00312536 / (h + 0.08901179));
    }

    /**
     * Compute Earth lunar direction with the empirical refraction model. Geographic inputs are degrees; output angles are radians and optional distanceMetres is metres.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param lat - Geographic latitude in degrees, north positive, in -90..90.
     * @param lon - Geographic longitude in degrees, east positive, in -180..180.
     * @returns Result in the units stated in this method contract.
     */
    public static GetMoonPosition(date: Date, lat: number, lon: number): HorizonVector {
        validateObserver(date, lat, lon);
        const lw = -lon * Scalar.DEG2RAD;
        const phi = lat * Scalar.DEG2RAD;
        const d = JulianDate.fromUtcDate(date).daysSinceJ2000;

        const c = CelestialTracker._MoonCoords(d);
        const H = CelestialTracker.SiderealTime(d, lw) - c.rightAscensionRadians;
        let h = CelestialTracker.Altitude(H, phi, c.declinationRadians);
        // formula 14.1 of "Astronomical Algorithms" 2nd edition by Jean Meeus (Willmann-Bell, Richmond) 1998.
        const pa = Math.atan2(
            Math.sin(H),
            Math.tan(phi) * Math.cos(c.declinationRadians) - Math.sin(c.declinationRadians) * Math.cos(H),
        );

        h = h + CelestialTracker._AstroRefraction(h); // altitudeRadians correction for refraction

        const v = new HorizonVector(CelestialTracker.Azimuth(H, phi, c.declinationRadians), h);
        v.distanceMetres = c.distanceMetres;
        v.parallacticAngleRadians = pa;
        return v;
    }

    // calculations for illumination parameters of the moon,
    // based on http://idlastro.gsfc.nasa.gov/ftp/pro/astro/mphase.pro formulas and
    // Chapter 48 of "Astronomical Algorithms" 2nd edition by Jean Meeus (Willmann-Bell, Richmond) 1998.
    /**
     * Compute a normalized lunar illuminated fraction in 0..1, phase in 0..1 and limb angle in radians from a valid UTC Date.
     */
    public static GetMoonIllumination = function (date: Date): MoonState {
        const d = JulianDate.fromUtcDate(date).daysSinceJ2000;
        const s = CelestialTracker.SunCoords(d);
        const m = CelestialTracker._MoonCoords(d);
        const sdist = 149598000000; // distanceMetres from Earth to Sun in metres
        const phi = Math.acos(
            Math.sin(s.declinationRadians) * Math.sin(m.declinationRadians) +
                Math.cos(s.declinationRadians) *
                    Math.cos(m.declinationRadians) *
                    Math.cos(s.rightAscensionRadians - m.rightAscensionRadians),
        );
        const inc = Math.atan2(sdist * Math.sin(phi), m.distanceMetres! - sdist * Math.cos(phi));
        const angle = Math.atan2(
            Math.cos(s.declinationRadians) * Math.sin(s.rightAscensionRadians - m.rightAscensionRadians),
            Math.sin(s.declinationRadians) * Math.cos(m.declinationRadians) -
                Math.cos(s.declinationRadians) *
                    Math.sin(m.declinationRadians) *
                    Math.cos(s.rightAscensionRadians - m.rightAscensionRadians),
        );

        return new MoonState((1 + Math.cos(inc)) / 2, 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI, angle);
    };

    private static _HoursLater(date: Date, h: number) {
        return new Date(date.valueOf() + (h * JulianDate.DayMs) / 24);
    }

    // calculations for moon rise/set times are based on http://www.stargazing.net/kepler/moonrise.html article

    /**
     * Find lunar horizon crossings in the UTC day using five-minute brackets and bisection. No-crossing status describes the sampled side of the horizon; grazing tangencies can be missed.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param lat - Geographic latitude in degrees, north positive, in -90..90.
     * @param lng - Geographic longitude in degrees, east positive, in -180..180.
     * @returns UTC crossing times and a sampled horizon status.
     */
    public static GetMoonTimes(date: Date, lat: number, lng: number): IMoonTimes {
        validateObserver(date, lat, lng);
        const start = new Date(date);
        start.setUTCHours(0, 0, 0, 0);
        const horizon = 0.133 * Scalar.DEG2RAD;
        const height = (hour: number) =>
            CelestialTracker.GetMoonPosition(CelestialTracker._HoursLater(start, hour), lat, lng).altitudeRadians -
            horizon;
        const result: IMoonTimes = { status: "above" };
        let previousHour = 0,
            previous = height(0),
            crossings = 0;
        for (let step = 1; step <= 288; step++) {
            const hour = step / 12,
                current = height(hour);
            if ((previous < 0 && current >= 0) || (previous >= 0 && current < 0)) {
                let lo = previousHour,
                    hi = hour;
                for (let i = 0; i < 24; i++) {
                    const mid = (lo + hi) / 2;
                    if (height(mid) >= 0 === previous >= 0) lo = mid;
                    else hi = mid;
                }
                const crossing = CelestialTracker._HoursLater(start, (lo + hi) / 2);
                if (previous < 0) result.rise ??= crossing;
                else result.set ??= crossing;
                crossings++;
            }
            previousHour = hour;
            previous = current;
        }
        result.status = crossings ? "crosses" : height(12) >= 0 ? "above" : "below";
        return result;
    }
}

/** Result of a solar-altitude crossing calculation. */
export type SunEventStatus = "crosses" | "above" | "below";
/** One named solar trajectory with optional crossings and an explicit polar status. */
export interface ISunEventTimes {
    /** Name assigned to the rising crossing. */ riseName: string;
    /** Name assigned to the setting crossing. */ setName: string;
    /** Requested solar altitude threshold in degrees, before horizon-height correction. */ thresholdDegrees: number;
    /** Relationship to the threshold in the daily approximate solar model. */ status: SunEventStatus;
    /** Rising time, present only for a crossing. */ rise?: Date;
    /** Setting time, present only for a crossing. */ set?: Date;
}
/** Approximate solar transit and altitude events for a UTC date. */
export interface ISunTimes {
    /** Upper transit time. */ solarNoon: Date;
    /** Lower transit time. */ nadir: Date;
    /** Per-threshold crossing records; no Invalid Date sentinels are used. */ events: ISunEventTimes[];
}
function validateObserver(date: Date, latitude: number, longitude: number): void {
    if (
        !Number.isFinite(date.valueOf()) ||
        !Number.isFinite(latitude) ||
        Math.abs(latitude) > 90 ||
        !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180
    )
        throw new RangeError("Invalid UTC date or geographic coordinates");
}

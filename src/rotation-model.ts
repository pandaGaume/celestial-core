import { Angle, Timespan, AngularVelocity } from "quantia";
import { Scalar } from "quantia";

/**
 * Parameters describing the orientation and spin of a body's rotation axis,
 * following the IAU WGCCRE convention: the pole direction is given as a
 * right-ascension / declination pair in the ICRS equatorial J2000 frame, and
 * the prime meridian is described by an offset W0 plus an angular rate Wdot.
 * Optional ...DotT terms model a small linear drift per Julian century.
 */
export interface IRotationModelParameters {
    /** Pole right ascension at J2000 (deg). */
    alpha0: number;
    /** Pole declination at J2000 (deg). */
    delta0: number;
    /** Prime-meridian angle at J2000 (deg). */
    W0: number;
    /** Prime-meridian angular speed (deg / day). Negative = retrograde. */
    Wdot: number;
    /** Linear drift of alpha0 per Julian century (deg). */
    alpha0DotT?: number;
    /** Linear drift of delta0 per Julian century (deg). */
    delta0DotT?: number;
}

/**
 * Immutable pole direction and prime-meridian rotation model.
 * Pole coordinates use equatorial J2000 degrees. W0 is the prime-meridian angle
 * at J2000, and Wdot is its signed rate in degrees per fixed 86400-second day.
 * Linear pole drifts are degrees per Julian century. Obliquity and sidereal
 * period are derived Quantia values; a stationary axis has no finite period.
 */
export class RotationModel {
    /**
     * Degree unit used by the derived obliquity getter.
     */
    public static readonly defaultAngleUnit = Angle.Units.d;
    /**
     * Second unit used by the derived rotation period.
     */
    public static readonly defaultPeriodUnit = Timespan.Units.s;

    /** J2000 obliquity of the ecliptic relative to the ICRS equator (deg). */
    public static readonly EclipticObliquityJ2000 = 23.4392911;

    /**
     * Pole right ascension in equatorial J2000 degrees.
     */
    public readonly alpha0: number;
    /**
     * Pole right ascension drift, degrees per Julian century.
     */
    public readonly alpha0DotT: number;
    /**
     * Pole declination in equatorial J2000 degrees.
     */
    public readonly delta0: number;
    /**
     * Pole declination drift, degrees per Julian century.
     */
    public readonly delta0DotT: number;
    /**
     * Prime-meridian angle at J2000, degrees.
     */
    public readonly W0: number;
    /**
     * Signed prime-meridian angular rate, degrees per fixed day.
     */
    public readonly Wdot: number;

    /**
     * Store the documented RotationModel values. Inputs use the units specified by the class contract.
     * @param params - Input interpreted according to the method and class unit conventions.
     */
    public constructor(params: IRotationModelParameters) {
        for (const value of [
            params.alpha0,
            params.delta0,
            params.W0,
            params.Wdot,
            params.alpha0DotT ?? 0,
            params.delta0DotT ?? 0,
        ])
            if (!Number.isFinite(value)) throw new RangeError("Rotational elements must be finite");
        if (Math.abs(params.delta0) > 90) throw new RangeError("Pole declination must be in -90..90 degrees");
        this.alpha0 = params.alpha0;
        this.delta0 = params.delta0;
        this.W0 = params.W0;
        this.Wdot = params.Wdot;
        this.alpha0DotT = params.alpha0DotT ?? 0;
        this.delta0DotT = params.delta0DotT ?? 0;
        Object.freeze(this);
    }

    /**
     * Angle between this spin axis and the ecliptic J2000 north pole.
     * Derived from (alpha0, delta0) , returned as a positive angle.
     */
    public get obliquity(): Angle {
        const eps = RotationModel.EclipticObliquityJ2000 * Scalar.DEG2RAD;
        const alpha = this.alpha0 * Scalar.DEG2RAD;
        const delta = this.delta0 * Scalar.DEG2RAD;
        // Spin-axis unit vector in ecliptic J2000 (z component only is needed).
        const yEq = Math.cos(delta) * Math.sin(alpha);
        const zEq = Math.sin(delta);
        const zEcl = -yEq * Math.sin(eps) + zEq * Math.cos(eps);
        const clamped = Math.max(-1, Math.min(1, zEcl));
        return new Angle(Math.acos(clamped) * Scalar.RAD2DEG, RotationModel.defaultAngleUnit);
    }

    /**
     * Sidereal rotation period derived from |Wdot|, in seconds.
     * Retrograde spins (negative Wdot) still yield a positive period.
     */
    public get period(): Timespan {
        if (this.Wdot === 0) throw new RangeError("A stationary body has no finite rotation period");
        const secondsPerRotation = (360 / Math.abs(this.Wdot)) * 86400;
        return new Timespan(secondsPerRotation, RotationModel.defaultPeriodUnit);
    }

    /** Signed mean angular velocity stored in degrees per second. Wdot is converted from degrees per day. */
    public get meanAngularSpeed(): AngularVelocity {
        return new AngularVelocity(this.Wdot / 86400, AngularVelocity.Units.degps);
    }
}

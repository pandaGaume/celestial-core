import { Angle, Timespan, AngularVelocity } from "@spacexr/quantia";
import { Scalar } from "@spacexr/quantia";

/**
 * Parameters describing the orientation and spin of a body's rotation axis,
 * following the IAU WGCCRE convention: the pole direction is given as a
 * right-ascension / declination pair in the ICRS equatorial J2000 frame, and
 * the prime meridian is described by an offset W0 plus an angular rate Wdot.
 * Optional ...DotT terms model a small linear drift per Julian century, and optional
 * periodic terms model the precession and the libration that a linear drift cannot follow.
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
    /** Periodic corrections of the pole and of the prime meridian. None by default. */
    periodicTerms?: readonly IRotationPeriodicTerm[];
}

/**
 * One periodic correction of a rotation model, in the form of the NASA NAIF planetary constants kernels.
 * Its argument is an angle that grows at a constant rate: argument = phase + rate * T,
 * with T in Julian centuries of 36525 days from J2000.
 * The pole right ascension receives alpha * sin(argument), the pole declination receives
 * delta * cos(argument), and the prime-meridian angle receives W * sin(argument).
 */
export interface IRotationPeriodicTerm {
    /** Argument at J2000 (deg). */
    phase: number;
    /** Rate of the argument (deg per Julian century). */
    rate: number;
    /** Amplitude on the pole right ascension, multiplied by the sine of the argument (deg). Zero by default. */
    alpha?: number;
    /** Amplitude on the pole declination, multiplied by the cosine of the argument (deg). Zero by default. */
    delta?: number;
    /** Amplitude on the prime-meridian angle, multiplied by the sine of the argument (deg). Zero by default. */
    W?: number;
}

/** Orientation of a body at a date: where its pole points and how far it has turned. */
export interface IRotationOrientation {
    /** Right ascension of the pole in the equatorial J2000 frame (deg). */
    readonly poleRightAscensionDegrees: number;
    /** Declination of the pole in the equatorial J2000 frame (deg). */
    readonly poleDeclinationDegrees: number;
    /** Prime-meridian angle W, measured along the equator of the body from its node on the J2000 equator (deg, not wrapped). */
    readonly primeMeridianDegrees: number;
}

/**
 * Immutable pole direction and prime-meridian rotation model.
 * Pole coordinates use equatorial J2000 degrees. W0 is the prime-meridian angle
 * at J2000, and Wdot is its signed rate in degrees per fixed 86400-second day.
 * Linear pole drifts are degrees per Julian century. Periodic terms add sines and cosines
 * of angles that grow with time; orientationAt evaluates the whole model at a date.
 * Obliquity and sidereal period are derived Quantia values; a stationary axis has no finite period.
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
     * Periodic corrections, frozen, with every amplitude present. Empty when the model is linear.
     */
    public readonly periodicTerms: readonly Readonly<Required<IRotationPeriodicTerm>>[];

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
        this.periodicTerms = Object.freeze(
            (params.periodicTerms ?? []).map((term) => {
                const copy = {
                    phase: term.phase,
                    rate: term.rate,
                    alpha: term.alpha ?? 0,
                    delta: term.delta ?? 0,
                    W: term.W ?? 0,
                };
                if (!Object.values(copy).every(Number.isFinite))
                    throw new RangeError("Periodic rotation terms must be finite");
                return Object.freeze(copy);
            }),
        );
        this.alpha0 = params.alpha0;
        this.delta0 = params.delta0;
        this.W0 = params.W0;
        this.Wdot = params.Wdot;
        this.alpha0DotT = params.alpha0DotT ?? 0;
        this.delta0DotT = params.delta0DotT ?? 0;
        Object.freeze(this);
    }

    /**
     * Evaluate the pole and the prime meridian at a date: the constant terms, the linear drifts
     * and the periodic terms. The prime-meridian angle is not wrapped.
     * @param daysSinceJ2000 - Days of 86400 seconds from J2000 (JD 2451545.0), in the TDB scale of the model.
     * @returns Pole right ascension, pole declination and prime-meridian angle, in degrees.
     * @throws RangeError when the date is not finite.
     */
    public orientationAt(daysSinceJ2000: number): IRotationOrientation {
        if (!Number.isFinite(daysSinceJ2000)) throw new RangeError("Rotation date must be finite");
        const centuries = daysSinceJ2000 / 36525;
        let alpha = this.alpha0 + this.alpha0DotT * centuries,
            delta = this.delta0 + this.delta0DotT * centuries,
            w = this.W0 + this.Wdot * daysSinceJ2000;
        for (const term of this.periodicTerms) {
            const argument = (term.phase + term.rate * centuries) * Scalar.DEG2RAD,
                sine = Math.sin(argument);
            alpha += term.alpha * sine;
            delta += term.delta * Math.cos(argument);
            w += term.W * sine;
        }
        return { poleRightAscensionDegrees: alpha, poleDeclinationDegrees: delta, primeMeridianDegrees: w };
    }

    /**
     * Angle between this spin axis at J2000 and the ecliptic J2000 north pole.
     * Derived from the pole at J2000, periodic terms included, and returned as a positive angle.
     */
    public get obliquity(): Angle {
        const eps = RotationModel.EclipticObliquityJ2000 * Scalar.DEG2RAD;
        const pole = this.orientationAt(0);
        const alpha = pole.poleRightAscensionDegrees * Scalar.DEG2RAD;
        const delta = pole.poleDeclinationDegrees * Scalar.DEG2RAD;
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

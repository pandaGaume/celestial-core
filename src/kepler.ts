import { Angle, AngularVelocity, Length, Timespan } from "@spacexr/quantia";
import type { ICelestialBody } from "./types";

/** Solve M = E - e*sin(E) for an elliptic orbit; radians in and out, principal branch -pi..pi. */
export function solveKeplerRadians(
    meanAnomaly: number,
    eccentricity: number,
    tolerance = 1e-12,
    maxIterations = 80,
): number {
    if (!Number.isFinite(meanAnomaly) || !Number.isFinite(eccentricity) || eccentricity < 0 || eccentricity >= 1)
        throw new RangeError("Expected a finite anomaly and 0 <= eccentricity < 1");
    if (!Number.isFinite(tolerance) || tolerance <= 0 || !Number.isInteger(maxIterations) || maxIterations < 1)
        throw new RangeError("Invalid solver controls");
    const tau = 2 * Math.PI;
    const m = ((((meanAnomaly + Math.PI) % tau) + tau) % tau) - Math.PI;
    if (m === 0 || eccentricity === 0) return m;
    let low = -Math.PI,
        high = Math.PI,
        E = eccentricity < 0.8 ? m : Math.sign(m) * Math.PI;
    for (let i = 0; i < maxIterations; i++) {
        const f = E - eccentricity * Math.sin(E) - m;
        if (Math.abs(f) <= tolerance) return E;
        if (f > 0) high = E;
        else low = E;
        const candidate = E - f / (1 - eccentricity * Math.cos(E));
        E = candidate > low && candidate < high ? candidate : (low + high) / 2;
    }
    throw new RangeError("Kepler solver did not converge within the requested iteration limit");
}
/** Quantia boundary for the same solver; the returned angle is radians. */
export function solveKepler(meanAnomaly: Angle, eccentricity: number): Angle {
    return new Angle(solveKeplerRadians(meanAnomaly.getValue(Angle.Units.r), eccentricity), Angle.Units.r);
}

/** Explicit-unit parameters for an elliptic two-body orbit. No gravitational integration is performed. */
export interface IKeplerOrbitParams {
    /** Positive semi-major axis with a length unit. */ semiMajorAxis: Length;
    /** Dimensionless elliptic eccentricity in 0..1, excluding 1. */ eccentricity?: number;
    /** Positive sidereal period with a time unit. */ period: Timespan;
    /** Plane inclination; defaults to zero radians. */ inclination?: Angle;
    /** Ascending node angle; defaults to zero radians. */ ascendingNodeLongitude?: Angle;
    /** Argument of periapsis; defaults to zero radians. */ periapsisAngle?: Angle;
    /** Julian day label for periapsis; the application must retain the time scale. */ periapsisTime?: number;
    /** Optional orbiting catalogue descriptor. */ body?: ICelestialBody;
    /** Optional central catalogue descriptor. */ focus?: ICelestialBody;
}
/** Unit-safe elliptic geometry using the shared Kepler solver. Inputs are copied to prevent external mutation. */
export class KeplerOrbit {
    private readonly axis: Length;
    private readonly duration: Timespan;
    private readonly planeInclination: Angle;
    private readonly ascending: Angle;
    private readonly periapsisDirection: Angle;
    /** Dimensionless eccentricity. */ public readonly eccentricity: number;
    /** Periapsis Julian-day label; no time-scale conversion is inferred. */ public readonly periapsisTime: number;
    /** Optional orbiting body. */ public readonly body?: ICelestialBody;
    /** Optional central body. */ public readonly focus?: ICelestialBody;
    /** Validate and copy all quantities; numeric distances without units are not accepted. */
    public constructor(params: IKeplerOrbitParams) {
        this.axis = params.semiMajorAxis.clone();
        this.duration = params.period.clone();
        this.eccentricity = params.eccentricity ?? 0;
        if (this.axis.getValue(Length.Units.m) <= 0 || this.duration.getValue(Timespan.Units.s) <= 0)
            throw new RangeError("Axis and period must be positive");
        solveKeplerRadians(0, this.eccentricity);
        this.planeInclination = (params.inclination ?? new Angle(0, Angle.Units.r)).clone();
        this.ascending = (params.ascendingNodeLongitude ?? new Angle(0, Angle.Units.r)).clone();
        this.periapsisDirection = (params.periapsisAngle ?? new Angle(0, Angle.Units.r)).clone();
        for (const angle of [this.planeInclination, this.ascending, this.periapsisDirection])
            angle.getValue(Angle.Units.r);
        this.periapsisTime = params.periapsisTime ?? 2451545;
        if (!Number.isFinite(this.periapsisTime)) throw new RangeError("Invalid periapsis epoch");
        this.body = params.body;
        this.focus = params.focus;
    }
    /** Independent copy of the semi-major axis. */ public get semiMajorAxis(): Length {
        return this.axis.clone();
    }
    /** Semi-minor axis in the input length unit. */ public get semiMinorAxis(): Length {
        return new Length(this.axis.value * Math.sqrt(1 - this.eccentricity ** 2), this.axis.unit);
    }
    /** Minimum distance from the focus. */ public get periapsis(): Length {
        return new Length(this.axis.value * (1 - this.eccentricity), this.axis.unit);
    }
    /** Maximum distance from the focus. */ public get apoapsis(): Length {
        return new Length(this.axis.value * (1 + this.eccentricity), this.axis.unit);
    }
    /** Independent copy of the orbit inclination. */ public get inclination(): Angle {
        return this.planeInclination.clone();
    }
    /** Independent copy of the ascending-node longitude. */ public get ascendingNodeLongitude(): Angle {
        return this.ascending.clone();
    }
    /** Independent copy of the periapsis argument. */ public get periapsisAngle(): Angle {
        return this.periapsisDirection.clone();
    }
    /** Independent copy of the sidereal period. */ public get period(): Timespan {
        return this.duration.clone();
    }
    /** Mean angular rate, in radians per second, not linear speed. */ public get meanAngularSpeed(): AngularVelocity {
        return new AngularVelocity(
            (2 * Math.PI) / this.duration.getValue(Timespan.Units.s),
            AngularVelocity.Units.radps,
        );
    }
    /** Solve the eccentric anomaly from an explicit Quantia mean angle; the result is radians. */
    public getEccentricAnomaly(meanAnomaly: Angle): Angle {
        return solveKepler(meanAnomaly, this.eccentricity);
    }
}

import { Angle, Length } from "@spacexr/quantia";
import { blackbodyBandIrradiances } from "./blackbody";
import { eclipticToBodyFixed } from "./body-frame";
import { computeBodiesEphemeris, type IEphemerisOptions } from "./ephemeris";
import { apparentAngularRadius } from "./solar-geometry";
import { SolarSystemBodies } from "./solar-system";
import { createSpectralBands, type ISpectralBand } from "./spectral-bands";
import { JulianDate, type JulianTimeScale } from "./time";
import type { IVector3 } from "./types";

/** Controls of the illumination evaluator. The ephemeris options apply unchanged. */
export interface IStellarIlluminationOptions extends IEphemerisOptions {
    /** Catalogue name of the star. Defaults to the coordinate origin of the ephemeris. The entry must carry star values. */
    starName?: string;
    /** Bands at which the irradiance is sampled. Defaults to createSpectralBands(), 24 bands over 380 to 780 nm. */
    bands?: readonly ISpectralBand[];
}

/**
 * What a body receives from its star at a date. Geometric and approximate, like the ephemeris:
 * no light-time, no aberration, no eclipse by another body. The distance is centre to centre,
 * so the radius of the body is neglected in the irradiance.
 */
export class StellarIllumination {
    /** Body-fixed frame of directionBodyFixed: Z on the spin axis, X on the prime meridian, Y at 90 degrees east. */
    public readonly bodyFrame = "body-fixed-iau";
    /** Unit of spectralIrradiance: watts per square metre, per nanometre of wavelength. */
    public readonly spectralIrradianceUnit = "W/m2/nm";

    /**
     * Store one evaluated state. Arrays and vectors are frozen; the instance is frozen.
     * @param bodyName - Catalogue name of the lit body.
     * @param starName - Catalogue name of the star.
     * @param julianDate - Numeric Julian day of the evaluation.
     * @param timeScale - Scale of julianDate; UTC is an approximation of the dynamical date.
     * @param extrapolated - True outside the 1800 to 2050 fit interval of the ephemeris.
     * @param distanceMetres - Distance between the two centres, metres.
     * @param directionEclipticJ2000 - Unit vector from the body toward the star, ecliptic J2000.
     * @param directionBodyFixed - The same unit vector in the body-fixed frame.
     * @param angularRadiusRadians - Apparent angular radius of the star, radians.
     * @param bands - Bands at which the irradiance is sampled.
     * @param spectralIrradiance - Irradiance at each band centre, W per m^2 per nm.
     */
    public constructor(
        /** Catalogue name of the lit body. */
        public readonly bodyName: string,
        /** Catalogue name of the star. */
        public readonly starName: string,
        /** Numeric Julian day of the evaluation. */
        public readonly julianDate: number,
        /** Scale of julianDate; a UTC value is an approximation of the dynamical date. */
        public readonly timeScale: JulianTimeScale,
        /** True outside the 1800 to 2050 fit interval of the ephemeris. */
        public readonly extrapolated: boolean,
        /** Distance between the centre of the body and the centre of the star, metres. */
        public readonly distanceMetres: number,
        /** Unit vector from the centre of the body toward the star, in ecliptic J2000. Dimensionless. */
        public readonly directionEclipticJ2000: IVector3,
        /** The same unit vector in the body-fixed frame (see bodyFrame). Dimensionless. */
        public readonly directionBodyFixed: IVector3,
        /** Apparent angular radius of the star seen from the centre of the body, radians. */
        public readonly angularRadiusRadians: number,
        /** Bands at which the irradiance is sampled. */
        public readonly bands: readonly ISpectralBand[],
        /**
         * Spectral irradiance at each band centre, on a surface that faces the star, above any atmosphere.
         * One value per band, in the order of bands, in watts per square metre per nanometre.
         */
        public readonly spectralIrradiance: readonly number[],
    ) {
        Object.freeze(directionEclipticJ2000);
        Object.freeze(directionBodyFixed);
        Object.freeze(spectralIrradiance);
        Object.freeze(this);
    }
    /** Distance between the two centres as a new Quantia length in metres. */
    public get distance(): Length {
        return new Length(this.distanceMetres, Length.Units.m);
    }
    /** Apparent angular radius of the star as a new Quantia angle in radians. */
    public get angularRadius(): Angle {
        return new Angle(this.angularRadiusRadians, Angle.Units.r);
    }
    /**
     * Latitude of the direction to the star in the body-fixed frame, radians, north positive.
     * On an ellipsoid of revolution, the star is at the zenith at this geodetic latitude.
     */
    public get subStellarLatitudeRadians(): number {
        return Math.asin(Math.max(-1, Math.min(1, this.directionBodyFixed.z)));
    }
    /** Longitude of the direction to the star in the body-fixed frame, radians in -pi..pi, east positive. */
    public get subStellarLongitudeRadians(): number {
        return Math.atan2(this.directionBodyFixed.y, this.directionBodyFixed.x);
    }
    /** True when julianDate is a UTC day number used in place of dynamical time. */
    public get usedUtcApproximation(): boolean {
        return this.timeScale === "UTC";
    }
}

/**
 * Evaluate what a body receives from its star at a date: the irradiance per band at the
 * distance of the body, the direction of the star in the body-fixed frame, and the
 * apparent radius of the star. Positions and orientation come from the catalogue ephemeris
 * and rotation models. The star emits as a black body with its catalogue temperature and radius.
 * The star is the entry named by starName, or the coordinate origin of the ephemeris by default;
 * no body is selected by a hard-coded name.
 * Only the lit body, the star and the bodies they orbit are evaluated, each once, as in computeBodiesEphemeris;
 * the rotation model of the lit body is evaluated once for its state and its body-fixed axes.
 * Entries of the catalogue outside them are not read, so an error in one of them is not reported.
 * @param bodyName - Catalogue name of the lit body.
 * @param instant - Date of evaluation; a Date is a UTC approximation of the dynamical date.
 * @param options - Catalogue, origin, star, bands and extrapolation controls.
 * @returns The illumination, or undefined when the body or the star has no resolved position and orientation.
 * @throws TypeError when the star entry carries no star values.
 * @throws RangeError when the body is the star itself, or for the date errors of the ephemeris.
 */
export function computeStellarIllumination(
    bodyName: string,
    instant: Date | JulianDate,
    options: IStellarIlluminationOptions = {},
): StellarIllumination | undefined {
    const jd = instant instanceof JulianDate ? instant : JulianDate.fromUtcDate(instant);
    const catalogue = options.catalogue ?? SolarSystemBodies;
    // The default star is the coordinate origin, named as the ephemeris names it.
    const starName = options.starName ?? options.originName ?? "Sun";
    const [bodyState, starState] = computeBodiesEphemeris([bodyName, starName], jd, options);
    if (!bodyState) return undefined;
    if (starName === bodyName) throw new RangeError("A star does not illuminate itself: " + bodyName);
    const star = Object.hasOwn(catalogue, starName) ? catalogue[starName].star : undefined;
    if (!star) throw new TypeError("Catalogue entry carries no star values: " + starName);
    if (!starState) return undefined;
    const dx = starState.position.x - bodyState.position.x,
        dy = starState.position.y - bodyState.position.y,
        dz = starState.position.z - bodyState.position.z;
    const distanceMetres = Math.hypot(dx, dy, dz);
    const distance = new Length(distanceMetres, Length.Units.m);
    const angularRadius = apparentAngularRadius(star.radius, distance).getValue(Angle.Units.r);
    const direction = { x: dx / distanceMetres, y: dy / distanceMetres, z: dz / distanceMetres };
    const bands = options.bands ?? createSpectralBands();
    return new StellarIllumination(
        bodyName,
        starName,
        jd.value,
        jd.timeScale,
        bodyState.extrapolated,
        distanceMetres,
        direction,
        eclipticToBodyFixed(direction, bodyState.bodyFixedAxes),
        angularRadius,
        bands,
        blackbodyBandIrradiances(bands, star.effectiveTemperature, star.radius, distance),
    );
}

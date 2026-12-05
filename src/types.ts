import type { Ellipsoid } from "@spacexr/geodesy";
import type { Acceleration, Length, Unit } from "@spacexr/quantia";
import type { IAtmosphereDescriptor } from "./atmosphere";
import type { RotationModel } from "./rotation-model";
import type { IStarDescriptor } from "./star";

/** Numeric categories used for celestial catalogue interchange for catalogue interchange. */
export enum CelestialNodeType {
    /**
     * Catalogue category hubble radius.
     */
    HUBBLE_RADIUS = 0,
    /**
     * Catalogue category super cluster.
     */

    SUPER_CLUSTER = 1,
    /**
     * Catalogue category cluster.
     */

    CLUSTER = 2,
    /**
     * Catalogue category group.
     */

    GROUP = 3,
    /**
     * Catalogue category galaxy.
     */

    GALAXY = 4,
    /**
     * Catalogue category system.
     */

    SYSTEM = 5,
    /**
     * Catalogue category star.
     */

    STAR = 6,
    /**
     * Catalogue category planet.
     */

    PLANET = 7,
    /**
     * Catalogue category moon.
     */

    MOON = 8,
    /**
     * Catalogue category asteroide.
     */

    ASTEROID = 9,
    /**
     * Catalogue category comet.
     */

    COMET = 10,
    /**
     * Catalogue category artificial.
     */

    ARTIFICIAL = 11,
    /**
     * Catalogue category void.
     */

    VOID = 12,
    /**
     * Catalogue category black hole.
     */

    BLACK_HOLE = 13,
    /**
     * Catalogue category ring.
     */

    RING = 14,
}
/** Renderer-independent vector. Units and frame are specified by the containing API. */
export interface IVector3 {
    /** X component. */ x: number;
    /** Y component. */ y: number;
    /** Z component. */ z: number;
}
/**
 * Pole of the reference plane of a satellite orbit, fixed in the equatorial J2000 frame (ICRF).
 * The inclination of the orbit is counted from this pole. The node, the periapsis and the mean longitude
 * are counted in the reference plane, in the direct sense about this pole, from the ascending node of the
 * reference plane on the J2000 equator: the direction of right ascension rightAscension + 90 degrees.
 * This is the convention of the JPL table "Planetary Satellite Mean Elements".
 */
export interface IOrbitReferencePole {
    /** Right ascension of the pole, degrees, equatorial J2000. */ readonly rightAscension: number;
    /** Declination of the pole, degrees, equatorial J2000. */ readonly declination: number;
}
/** Linearized orbital elements at J2000. Angles are degrees, rates are per Julian century. */
export interface IRawOrbitalElements {
    /**
     * Pole of the reference plane, for a satellite whose elements are not counted from the equator of its
     * parent at the date: a Laplace plane, or an equator counted from the opposite pole. Absent for the
     * ecliptic elements of a primary and for elements counted from the parent equator.
     */
    referencePole?: IOrbitReferencePole;
    /** Semi-major axis, interpreted by the normalized lengthUnit. */ a: number;
    /** Change in a per Julian century, in that same length unit. */ aDot: number;
    /** Eccentricity, dimensionless. */ e: number;
    /** Eccentricity change per Julian century. */ eDot: number;
    /** Inclination in degrees. */ I: number;
    /** Inclination change in degrees per Julian century. */ IDot: number;
    /** Mean longitude in degrees. */ L: number;
    /** Mean longitude change in degrees per Julian century. */ LDot: number;
    /** Longitude of periapsis in degrees. */ varpi: number;
    /** Periapsis longitude change in degrees per Julian century. */ varpiDot: number;
    /** Ascending node longitude in degrees. */ Omega: number;
    /** Node longitude change in degrees per Julian century. */ OmegaDot: number;
}
/** Orbital elements with an explicit distance unit, eliminating implicit distance-unit assumptions. */
export interface IOrbitalElements extends Readonly<IRawOrbitalElements> {
    /** Quantia unit in which a and aDot are expressed. */ readonly lengthUnit: Unit;
    /** Semi-major axis at the epoch, as an immutable Quantia value. */ readonly semiMajorAxis: Length;
    /** Centre described by these elements; an Earth barycentre fit is not a geocentric state. */ readonly referenceCentre:
        "body-centre" | "earth-moon-barycentre";
    /**
     * Plane in which the angular elements are defined: the ecliptic of J2000, the equator of the parent at
     * the date (pole of its rotation model), or the fixed plane whose pole is referencePole.
     */
    readonly referencePlane: "ecliptic-j2000" | "parent-equatorial" | "reference-pole";
}
/** Raw table before quantities and frame metadata are attached. */
export interface IRawCelestialBody {
    /** Stable catalogue name. */ readonly name: string;
    /** Category. */ readonly celestialType: CelestialNodeType;
    /** Reference surface with axes in metres. */ readonly ellipsoid: Ellipsoid;
    /** mean-radius scalar in kilometres. */ readonly meanRadiusKm: number;
    /** gravity scalar in metres per second squared. */ readonly surfaceGravity: number;
    /** Parent catalogue name, for satellites. */ readonly parent?: string;
    /** Raw orbit; AU for primaries, km for satellites in the table only. */ readonly orbit?: IRawOrbitalElements;
    /** Pole and rotation model. */ readonly rotationModel?: RotationModel;
    /** Star values (temperature, radius, luminosity), present when the entry is a star. */ readonly star?: IStarDescriptor;
    /** Declared atmosphere in altitude slices. Absent means not declared, which differs from a body declared without air. */
    readonly atmosphere?: IAtmosphereDescriptor;
}
/** A celestial catalogue entry, independent of a rendering engine. It says what a body and its air are, never how they act on light. */
export interface ICelestialBodyDescriptor extends Omit<IRawCelestialBody, "orbit" | "meanRadiusKm" | "surfaceGravity"> {
    /** Optional normalized orbit. */ readonly orbit?: IOrbitalElements;
    /** Mean radius with an explicit Quantia unit. */ readonly meanRadius: Length;
    /** Surface gravity with an explicit Quantia unit. */ readonly gravity: Acceleration;
    /** Positional model used by the evaluator, or unavailable. */ readonly positionModel:
        "origin" | "kepler" | "earth-from-barycentre" | "meeus-moon" | "unavailable";
}
/** Arbitrary catalogue, allowing custom systems and insertion order. */
export type CelestialCatalogue = Readonly<Record<string, ICelestialBodyDescriptor>>;
/** Minimal body contract accepted by orbit models. */
export type ICelestialBody = ICelestialBodyDescriptor;

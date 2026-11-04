import type { Ellipsoid } from "@spacexr/geodesy";
import type { Acceleration, Length, Unit } from "quantia";
import type { RotationModel } from "./rotation-model";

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
/** Linearized orbital elements at J2000. Angles are degrees, rates are per Julian century. */
export interface IRawOrbitalElements {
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
    /** Plane in which the angular elements are defined. */
    readonly referencePlane: "ecliptic-j2000" | "parent-equatorial";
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
}
/** A celestial catalogue entry, independent of a rendering engine or an atmosphere model. */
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

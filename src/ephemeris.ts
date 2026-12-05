import { Length, Quantity, Scalar } from "@spacexr/quantia";
import { bodyFixedAxesFromOrientation, type IBodyFixedAxes } from "./body-frame";
import type { IRotationOrientation, RotationModel } from "./rotation-model";
import type { IVector3, IOrbitalElements, CelestialCatalogue, CelestialNodeType } from "./types";
import { SolarSystemBodies } from "./solar-system";
import { JulianDate, type JulianTimeScale } from "./time";
import { solveKeplerRadians } from "./kepler";

/** Geometric, approximate origin-centred state. No light-time, aberration, precession or atmospheric correction. */
export interface IBodyEphemeris {
    /** Catalogue name. */ name: string;
    /** Body category. */ celestialType: CelestialNodeType;
    /** Ecliptic J2000 position in metres relative to originName (Sun by default). */ position: IVector3;
    /** Dimensionless unit spin-axis vector in the same frame. */ spinAxis: IVector3;
    /** Prime meridian angle in radians, wrapped to 0..2*pi. */ primeMeridianRadians: number;
    /**
     * Whole orientation of the body: the unit axes of its body-fixed frame, in the same frame as position.
     * Z is spinAxis, X crosses the equator at the prime meridian, Y is 90 degrees east of X.
     * It comes from the same evaluation of the rotation model as spinAxis and primeMeridianRadians,
     * periodic terms included.
     */
    bodyFixedAxes: IBodyFixedAxes;
    /** Numeric input Julian day. */ julianDate: number;
    /** Input scale; UTC is used as an approximation, never silently converted to TDB. */ timeScale: JulianTimeScale;
    /** True when a UTC day number substitutes for dynamical time in this approximate model. */ usedUtcApproximation: boolean;
    /** True when evaluation is outside the published 1800-2050 fit interval. */ extrapolated: boolean;
    /** Explicit coordinate-frame identifier. */ frame: "heliocentric-ecliptic-j2000" | "origin-centred-ecliptic-j2000";
    /** Body name defining the coordinate origin; Sun by default. */ originName: string;
    /** Explicit position unit, also when vectors are uploaded to a GPU. */ lengthUnit: "m";
}
/** Evaluator controls for a custom catalogue and deliberately requested extrapolation. */
export interface IEphemerisOptions {
    /** Coordinate origin name. Every origin-model entry must match it; orbital coefficients must be relative to this origin. */ originName?: string;
    /** Override the default solar-system catalogue. Parent order is arbitrary. */ catalogue?: CelestialCatalogue;
    /** Permit extrapolation outside 1800-2050. False by default; this does not improve model accuracy. */ allowExtrapolation?: boolean;
}
// JPL DE440 gravitational parameters, km^3/s^2. Only their dimensionless ratio is used.
// https://ssd.jpl.nasa.gov/astro_par.html
const LUNAR_MASS_FRACTION = 4902.800118 / (398600.435507 + 4902.800118);
const J2000_OBLIQUITY_RAD = 23.4392911 * Scalar.DEG2RAD;
function vector(x: number, y: number, z: number): IVector3 {
    return { x, y, z };
}
function wrapAngle(rad: number): number {
    const twoPi = 2 * Math.PI;
    return ((rad % twoPi) + twoPi) % twoPi;
}

function computeKeplerianPosition(el: IOrbitalElements, T: number): IVector3 {
    for (const key of [
        "a",
        "aDot",
        "e",
        "eDot",
        "I",
        "IDot",
        "L",
        "LDot",
        "varpi",
        "varpiDot",
        "Omega",
        "OmegaDot",
    ] as const) {
        if (!Number.isFinite(el[key])) throw new RangeError("Orbital coefficients must be finite: " + key);
    }
    if (Math.abs(el.semiMajorAxis.getValue(el.lengthUnit) - el.a) > 1e-12 * Math.max(1, Math.abs(el.a)))
        throw new TypeError("Semi-major-axis quantity and coefficient disagree");
    const a = Quantity.Convert(el.a + el.aDot * T, el.lengthUnit, Length.Units.m);
    if (a <= 0) throw new RangeError("Computed semi-major axis must be positive");
    const e = el.e + el.eDot * T;
    const I = (el.I + el.IDot * T) * Scalar.DEG2RAD;
    const L = (el.L + el.LDot * T) * Scalar.DEG2RAD;
    const varpi = (el.varpi + el.varpiDot * T) * Scalar.DEG2RAD;
    const Omega = (el.Omega + el.OmegaDot * T) * Scalar.DEG2RAD;
    const omega = varpi - Omega;

    let M = L - varpi;
    M = (((M % (2 * Math.PI)) + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    const E = solveKeplerRadians(M, e);

    const xp = a * (Math.cos(E) - e);
    const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);

    const cw = Math.cos(omega);
    const sw = Math.sin(omega);
    const cO = Math.cos(Omega);
    const sO = Math.sin(Omega);
    const cI = Math.cos(I);
    const sI = Math.sin(I);

    const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
    const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
    const z = sw * sI * xp + cw * sI * yp;

    return vector(x, y, z);
}

function computeMoonGeocentric(d: number): IVector3 {
    const L = Scalar.DEG2RAD * (218.316 + 13.176396 * d);
    const M = Scalar.DEG2RAD * (134.963 + 13.064993 * d);
    const F = Scalar.DEG2RAD * (93.272 + 13.22935 * d);

    const lambda = L + Scalar.DEG2RAD * 6.289 * Math.sin(M);
    const beta = Scalar.DEG2RAD * 5.128 * Math.sin(F);
    const dist = (385001 - 20905 * Math.cos(M)) * 1000;

    const cb = Math.cos(beta);
    return vector(dist * cb * Math.cos(lambda), dist * cb * Math.sin(lambda), dist * Math.sin(beta));
}

/**
 * Rotate a position from the frame of a reference plane into ecliptic J2000.
 * The frame has its Z axis on the pole of the plane and its X axis on the ascending node of the plane on the
 * J2000 equator, at right ascension alpha + 90 degrees.
 * @param pos - Components in the frame of the reference plane.
 * @param poleRightAscensionDegrees - Right ascension of the pole, degrees, equatorial J2000.
 * @param poleDeclinationDegrees - Declination of the pole, degrees, equatorial J2000.
 */
function rotatePoleFrameToEcliptic(
    pos: IVector3,
    poleRightAscensionDegrees: number,
    poleDeclinationDegrees: number,
): IVector3 {
    if (!Number.isFinite(poleRightAscensionDegrees) || !Number.isFinite(poleDeclinationDegrees))
        throw new RangeError("The pole of an orbit reference plane must be finite");
    const alpha = poleRightAscensionDegrees * Scalar.DEG2RAD;
    const delta = poleDeclinationDegrees * Scalar.DEG2RAD;

    const halfPi = Math.PI / 2;
    const c1 = Math.cos(halfPi - delta);
    const s1 = Math.sin(halfPi - delta);
    const c2 = Math.cos(alpha + halfPi);
    const s2 = Math.sin(alpha + halfPi);
    const ce = Math.cos(J2000_OBLIQUITY_RAD);
    const se = Math.sin(J2000_OBLIQUITY_RAD);

    // Rx(pi/2 - delta) , tilts the reference plane up by (pi/2 - delta) around X.
    const x1 = pos.x;
    const y1 = pos.y * c1 - pos.z * s1;
    const z1 = pos.y * s1 + pos.z * c1;

    // Rz(alpha + pi/2) , swings the ascending node to the ICRS node.
    const x2 = x1 * c2 - y1 * s2;
    const y2 = x1 * s2 + y1 * c2;
    const z2 = z1;

    // Rx(-epsilon_J2000) , ICRS equatorial -> ecliptic J2000.
    return vector(x2, y2 * ce + z2 * se, -y2 * se + z2 * ce);
}

/** First Julian day of the interval of the catalogue models, 1800-01-01 UTC. */
const MODEL_START_JULIAN_DAY = JulianDate.fromUtcDate(new Date(Date.UTC(1800, 0, 1))).value;
/** First Julian day after the interval of the catalogue models, 2051-01-01 UTC. */
const MODEL_END_JULIAN_DAY = JulianDate.fromUtcDate(new Date(Date.UTC(2051, 0, 1))).value;

/** Work shared by every body evaluated at one date and in one catalogue. */
interface IEphemerisEvaluation {
    /** Catalogue the evaluation reads. */
    readonly catalogue: CelestialCatalogue;
    /**
     * State of one body, or undefined when the name is unknown, when the body has no resolved position
     * or when it has no rotation model. A name asked twice returns the same object.
     */
    stateOf(name: string): IBodyEphemeris | undefined;
}

/**
 * Prepare the evaluation of bodies at one date. Nothing is computed for a body until it is asked for,
 * and nothing is computed twice: the position of a body serves every body that orbits it, its orientation
 * serves its spin axis, its prime meridian, its body-fixed axes and the orbits counted from its equator,
 * and the lunar series serves both the Earth and the Moon.
 * @throws RangeError for invalid dates or disallowed extrapolation.
 * @throws TypeError for an empty origin name.
 */
function createEphemerisEvaluation(instant: Date | JulianDate, options: IEphemerisOptions): IEphemerisEvaluation {
    const jd = instant instanceof JulianDate ? instant : JulianDate.fromUtcDate(instant);
    const extrapolated = jd.value < MODEL_START_JULIAN_DAY || jd.value >= MODEL_END_JULIAN_DAY;
    if (!options.allowExtrapolation && extrapolated)
        throw new RangeError("Catalogue models are restricted to 1800-2050; request extrapolation explicitly");
    const catalogue = options.catalogue ?? SolarSystemBodies;
    const originName = options.originName ?? "Sun";
    if (!originName.trim()) throw new TypeError("A coordinate origin name is required");
    const d = jd.daysSinceJ2000,
        T = d / 36525;
    const positions = new Map<string, IVector3 | undefined>(),
        visiting = new Set<string>(),
        orientations = new Map<RotationModel, IRotationOrientation>(),
        states = new Map<string, IBodyEphemeris | undefined>();
    let lunarOffset: IVector3 | undefined;
    function moonGeocentric(): IVector3 {
        lunarOffset ??= computeMoonGeocentric(d);
        return lunarOffset;
    }
    function orientationOf(rotation: RotationModel): IRotationOrientation {
        let orientation = orientations.get(rotation);
        if (!orientation) {
            orientation = rotation.orientationAt(d);
            orientations.set(rotation, orientation);
        }
        return orientation;
    }
    function resolve(name: string): IVector3 | undefined {
        if (positions.has(name)) return positions.get(name);
        if (visiting.has(name)) throw new TypeError("Cyclic parent relationship: " + name);
        const body = Object.hasOwn(catalogue, name) ? catalogue[name] : undefined;
        if (!body) return undefined;
        if (body.name !== name) throw new TypeError("Catalogue key must match body name: " + name);
        if (body.positionModel === "unavailable") {
            positions.set(name, undefined);
            return undefined;
        }
        visiting.add(name);
        let pos: IVector3 | undefined;
        if (body.positionModel === "origin" && !body.parent) {
            if (body.name !== originName) throw new TypeError("Origin-model body must match originName");
            pos = vector(0, 0, 0);
        } else if (!body.parent && body.orbit && body.orbit.referencePlane === "ecliptic-j2000") {
            pos = computeKeplerianPosition(body.orbit, T);
            if (body.orbit.referenceCentre === "earth-moon-barycentre") {
                if (body.positionModel !== "earth-from-barycentre")
                    throw new TypeError("Barycentre elements require an explicit Earth-centre model");
                const moon = moonGeocentric();
                pos = vector(
                    pos.x - LUNAR_MASS_FRACTION * moon.x,
                    pos.y - LUNAR_MASS_FRACTION * moon.y,
                    pos.z - LUNAR_MASS_FRACTION * moon.z,
                );
            }
        } else if (body.parent) {
            const parent = Object.hasOwn(catalogue, body.parent) ? catalogue[body.parent] : undefined;
            const parentPos = resolve(body.parent);
            if (parent && parentPos) {
                let offset: IVector3 | undefined;
                if (body.positionModel === "meeus-moon") offset = moonGeocentric();
                else if (body.orbit && body.orbit.referencePlane === "reference-pole") {
                    if (!body.orbit.referencePole)
                        throw new TypeError("A reference-pole orbit requires its referencePole: " + name);
                    offset = rotatePoleFrameToEcliptic(
                        computeKeplerianPosition(body.orbit, T),
                        body.orbit.referencePole.rightAscension,
                        body.orbit.referencePole.declination,
                    );
                } else if (body.orbit && body.orbit.referencePlane === "parent-equatorial" && parent.rotationModel) {
                    // The orbit is counted from the equator of the parent at the date.
                    const equator = orientationOf(parent.rotationModel);
                    offset = rotatePoleFrameToEcliptic(
                        computeKeplerianPosition(body.orbit, T),
                        equator.poleRightAscensionDegrees,
                        equator.poleDeclinationDegrees,
                    );
                }
                if (offset) pos = vector(parentPos.x + offset.x, parentPos.y + offset.y, parentPos.z + offset.z);
            }
        }
        visiting.delete(name);
        positions.set(name, pos);
        return pos;
    }
    function stateOf(name: string): IBodyEphemeris | undefined {
        if (states.has(name)) return states.get(name);
        const position = resolve(name);
        const body = Object.hasOwn(catalogue, name) ? catalogue[name] : undefined;
        let state: IBodyEphemeris | undefined;
        if (body && body.rotationModel && position) {
            const orientation = orientationOf(body.rotationModel);
            const bodyFixedAxes = bodyFixedAxesFromOrientation(orientation);
            state = {
                name,
                celestialType: body.celestialType,
                position,
                spinAxis: vector(bodyFixedAxes.z.x, bodyFixedAxes.z.y, bodyFixedAxes.z.z),
                primeMeridianRadians: wrapAngle(orientation.primeMeridianDegrees * Scalar.DEG2RAD),
                bodyFixedAxes,
                julianDate: jd.value,
                timeScale: jd.timeScale,
                usedUtcApproximation: jd.timeScale === "UTC",
                extrapolated,
                frame: originName === "Sun" ? "heliocentric-ecliptic-j2000" : "origin-centred-ecliptic-j2000",
                originName,
                lengthUnit: "m",
            };
        }
        states.set(name, state);
        return state;
    }
    return { catalogue, stateOf };
}

/**
 * Evaluate resolvable bodies in catalogue insertion order, with metres in all position vectors.
 * Uses linear JPL planet fits and coarse satellite theories, not integrated ephemerides.
 * Date inputs carry UTC and are an explicit dynamical-time approximation. Supply a TDB JulianDate
 * when available. Earth-centre states use a mass-weighted lunar offset from Earth-Moon-barycentre elements.
 * Bodies missing a position model or tilt are omitted, never assigned a fictitious zero position.
 * @throws RangeError for invalid dates, disallowed extrapolation or solver failure.
 * @throws TypeError for catalogue key/name mismatches or cyclic parent relationships.
 */
export function computeSolarSystemEphemeris(
    instant: Date | JulianDate,
    options: IEphemerisOptions = {},
): IBodyEphemeris[] {
    const evaluation = createEphemerisEvaluation(instant, options);
    const result: IBodyEphemeris[] = [];
    for (const name of Object.keys(evaluation.catalogue)) {
        const state = evaluation.stateOf(name);
        if (state) result.push(state);
    }
    return result;
}

/**
 * Evaluate a list of named bodies at one date: for each, its position relative to the coordinate origin
 * (heliocentric by default, ecliptic J2000, metres) and its whole orientation (spin axis, prime meridian
 * and body-fixed axes), from the same models as computeSolarSystemEphemeris.
 * Only the bodies of the list and the bodies they orbit are evaluated, and each of them once: two moons
 * of one planet share the position of the planet, the Earth and the Moon share the lunar series, and
 * the rotation model of a body is evaluated once for its axis, its prime meridian, its axes and the
 * orbits counted from its equator. Entries of the catalogue outside the list are not read, so an error
 * in one of them is not reported.
 * @param names - Catalogue names, in any order. A name may be repeated.
 * @param instant - Date of evaluation; a Date is a UTC approximation of the dynamical date.
 * @param options - Catalogue, origin and extrapolation controls.
 * @returns One entry per name, in the order of names. An entry is undefined when the name is unknown,
 * or when the body has no resolved position or no rotation model. A repeated name returns the same object.
 * @throws RangeError for invalid dates, disallowed extrapolation or solver failure.
 * @throws TypeError for catalogue key/name mismatches or cyclic parent relationships among the bodies read.
 */
export function computeBodiesEphemeris(
    names: readonly string[],
    instant: Date | JulianDate,
    options: IEphemerisOptions = {},
): (IBodyEphemeris | undefined)[] {
    const evaluation = createEphemerisEvaluation(instant, options);
    return names.map((name) => evaluation.stateOf(name));
}

/**
 * Evaluate one named body; an unknown or unresolved name returns undefined.
 * Only this body and the bodies it orbits are evaluated. For several bodies at one date,
 * computeBodiesEphemeris shares the work between them.
 */
export function computeBodyEphemeris(
    name: string,
    instant: Date | JulianDate,
    options: IEphemerisOptions = {},
): IBodyEphemeris | undefined {
    return createEphemerisEvaluation(instant, options).stateOf(name);
}

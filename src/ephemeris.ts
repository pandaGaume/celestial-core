import { Length, Quantity, Scalar } from "quantia";
import type { RotationModel } from "./rotation-model";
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

function computeTiltAxis(tilt: RotationModel, T: number): IVector3 {
    const alpha = (tilt.alpha0 + tilt.alpha0DotT * T) * Scalar.DEG2RAD;
    const delta = (tilt.delta0 + tilt.delta0DotT * T) * Scalar.DEG2RAD;
    const xEq = Math.cos(delta) * Math.cos(alpha);
    const yEq = Math.cos(delta) * Math.sin(alpha);
    const zEq = Math.sin(delta);
    const ce = Math.cos(J2000_OBLIQUITY_RAD);
    const se = Math.sin(J2000_OBLIQUITY_RAD);
    return vector(xEq, yEq * ce + zEq * se, -yEq * se + zEq * ce);
}

function computeRotationAngle(tilt: RotationModel, d: number): number {
    return wrapAngle((tilt.W0 + tilt.Wdot * d) * Scalar.DEG2RAD);
}

function rotateParentEquatorialToEcliptic(pos: IVector3, tilt: RotationModel, T: number): IVector3 {
    const alpha = (tilt.alpha0 + tilt.alpha0DotT * T) * Scalar.DEG2RAD;
    const delta = (tilt.delta0 + tilt.delta0DotT * T) * Scalar.DEG2RAD;

    const halfPi = Math.PI / 2;
    const c1 = Math.cos(halfPi - delta);
    const s1 = Math.sin(halfPi - delta);
    const c2 = Math.cos(alpha + halfPi);
    const s2 = Math.sin(alpha + halfPi);
    const ce = Math.cos(J2000_OBLIQUITY_RAD);
    const se = Math.sin(J2000_OBLIQUITY_RAD);

    // Rx(pi/2 - delta) , tilts the parent equator up by (pi/2 - delta) around X.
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
    const jd = instant instanceof JulianDate ? instant : JulianDate.fromUtcDate(instant);
    const start = JulianDate.fromUtcDate(new Date(Date.UTC(1800, 0, 1))).value;
    const end = JulianDate.fromUtcDate(new Date(Date.UTC(2051, 0, 1))).value;
    if (!options.allowExtrapolation && (jd.value < start || jd.value >= end))
        throw new RangeError("Catalogue models are restricted to 1800-2050; request extrapolation explicitly");
    const catalogue = options.catalogue ?? SolarSystemBodies;
    const originName = options.originName ?? "Sun";
    if (!originName.trim()) throw new TypeError("A coordinate origin name is required");
    const d = jd.daysSinceJ2000,
        T = d / 36525;
    const positions = new Map<string, IVector3 | undefined>(),
        visiting = new Set<string>();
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
                const lunarOffset = computeMoonGeocentric(d);
                pos = vector(
                    pos.x - LUNAR_MASS_FRACTION * lunarOffset.x,
                    pos.y - LUNAR_MASS_FRACTION * lunarOffset.y,
                    pos.z - LUNAR_MASS_FRACTION * lunarOffset.z,
                );
            }
        } else if (body.parent) {
            const parent = Object.hasOwn(catalogue, body.parent) ? catalogue[body.parent] : undefined;
            const parentPos = resolve(body.parent);
            if (parent && parentPos) {
                let offset: IVector3 | undefined;
                if (body.positionModel === "meeus-moon") offset = computeMoonGeocentric(d);
                else if (body.orbit && body.orbit.referencePlane === "parent-equatorial" && parent.rotationModel)
                    offset = rotateParentEquatorialToEcliptic(
                        computeKeplerianPosition(body.orbit, T),
                        parent.rotationModel,
                        T,
                    );
                if (offset) pos = vector(parentPos.x + offset.x, parentPos.y + offset.y, parentPos.z + offset.z);
            }
        }
        visiting.delete(name);
        positions.set(name, pos);
        return pos;
    }
    const result: IBodyEphemeris[] = [];
    for (const [name, body] of Object.entries(catalogue)) {
        const pos = resolve(name);
        if (!body.rotationModel || !pos) continue;
        result.push({
            name,
            celestialType: body.celestialType,
            position: pos,
            spinAxis: computeTiltAxis(body.rotationModel, T),
            primeMeridianRadians: computeRotationAngle(body.rotationModel, d),
            julianDate: jd.value,
            timeScale: jd.timeScale,
            usedUtcApproximation: jd.timeScale === "UTC",
            extrapolated: jd.value < start || jd.value >= end,
            frame: originName === "Sun" ? "heliocentric-ecliptic-j2000" : "origin-centred-ecliptic-j2000",
            originName,
            lengthUnit: "m",
        });
    }
    return result;
}
/** Evaluate one named body; an unknown or unresolved name returns undefined. */
export function computeBodyEphemeris(
    name: string,
    instant: Date | JulianDate,
    options: IEphemerisOptions = {},
): IBodyEphemeris | undefined {
    return computeSolarSystemEphemeris(instant, options).find((body) => body.name === name);
}

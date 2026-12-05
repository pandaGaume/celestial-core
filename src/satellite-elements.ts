import type { IOrbitReferencePole, IRawOrbitalElements } from "./types";

/** Days in a Julian century, the time unit of the element rates. */
const DAYS_PER_JULIAN_CENTURY = 36525;
/** Degrees per Julian century of an angle that turns once in one Julian year. */
const DEGREES_PER_CENTURY_FOR_ONE_TURN_PER_YEAR = 36000;

/**
 * One row of the NASA JPL table "Planetary Satellite Mean Elements", https://ssd.jpl.nasa.gov/sats/elem/,
 * with the values as the table prints them. Every row used by the catalogue has the epoch 2000-01-01.5 TDB.
 * The table measures the node "from the node of the reference plane on the ICRF equator" and warns that
 * "These mean orbital parameters are not intended for ephemeris computation".
 */
export interface IJplMeanElementsRow {
    /** Semi-major axis, km. */ readonly a: number;
    /** Eccentricity, dimensionless. */ readonly e: number;
    /** Argument of periapsis, degrees. */ readonly w: number;
    /** Mean anomaly, degrees. */ readonly M: number;
    /** Inclination to the reference plane, degrees. */ readonly i: number;
    /** Longitude of the ascending node, degrees. */ readonly node: number;
    /** Period of the precession of the argument of periapsis, years. Zero when the table prints zero. */
    readonly Papsis: number;
    /** Period of the precession of the node, years. Zero when the table prints zero. */
    readonly Pnode: number;
}

/**
 * What a row of the table does not say, or says in a way that another NASA source corrects.
 * Each use in the catalogue names the source of the value it passes.
 */
export interface ISatelliteOrbitChoices {
    /** Pole of the reference plane of the row. Absent: the equator of the parent at the date. */
    readonly referencePole?: IOrbitReferencePole;
    /**
     * Sidereal mean motion, degrees per day. The column P of the table is not used: it has four or five digits
     * for some rows and holds the period of the mean anomaly for others.
     */
    readonly meanMotion: number;
    /**
     * Sense of the precession of the periapsis, which the table does not print: +1 when the argument of
     * periapsis grows, -1 when it decreases. Absent: the precession is left out and the argument stays fixed.
     */
    readonly periapsisSense?: 1 | -1;
    /** Rate of the longitude of periapsis, degrees per Julian century, in place of the period of the row. */
    readonly periapsisRate?: number;
    /** Longitude of the node at J2000, degrees, in place of the node of the row. */
    readonly node?: number;
    /** Rate of the node, degrees per Julian century, in place of the period of the row. */
    readonly nodeRate?: number;
    /** Mean longitude at J2000, degrees, in place of the sum node + w + M of the row. */
    readonly meanLongitude?: number;
}

function wrapDegrees(angle: number): number {
    return ((angle % 360) + 360) % 360;
}

/**
 * Turn a row of the JPL table into the linear elements of the catalogue.
 * - The longitude of periapsis is node + w of the row, and the mean longitude is node + w + M.
 * - The node turns once per Pnode: backwards for a direct orbit, forwards for a retrograde one (i above 90).
 * - The argument of periapsis turns once per Papsis, in the sense given by the caller.
 * - The mean longitude grows at the sidereal mean motion. For a retrograde orbit the longitude is still
 *   counted in the direct sense about the pole, so the node rate is added twice: the body moves at
 *   meanMotion against a node that itself moves.
 * @param row - Values of the table.
 * @param choices - Values taken elsewhere, each sourced by the caller.
 * @returns Elements in km and degrees, with rates per Julian century.
 */
export function satelliteOrbit(row: IJplMeanElementsRow, choices: ISatelliteOrbitChoices): IRawOrbitalElements {
    const retrograde = row.i > 90;
    const nodeTurn =
        row.Pnode > 0 ? ((retrograde ? 1 : -1) * DEGREES_PER_CENTURY_FOR_ONE_TURN_PER_YEAR) / row.Pnode : 0;
    const OmegaDot = choices.nodeRate ?? nodeTurn;
    const apsisTurn =
        choices.periapsisSense && row.Papsis > 0
            ? (choices.periapsisSense * DEGREES_PER_CENTURY_FOR_ONE_TURN_PER_YEAR) / row.Papsis
            : 0;
    const orbit: IRawOrbitalElements = {
        a: row.a,
        aDot: 0,
        e: row.e,
        eDot: 0,
        I: row.i,
        IDot: 0,
        L: choices.meanLongitude ?? wrapDegrees(row.node + row.w + row.M),
        LDot: choices.meanMotion * DAYS_PER_JULIAN_CENTURY + (retrograde ? 2 * OmegaDot : 0),
        varpi: wrapDegrees(row.node + row.w),
        varpiDot: choices.periapsisRate ?? OmegaDot + apsisTurn,
        Omega: choices.node ?? row.node,
        OmegaDot,
    };
    if (choices.referencePole) orbit.referencePole = Object.freeze({ ...choices.referencePole });
    return orbit;
}

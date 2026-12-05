import { Ellipsoid } from "@spacexr/geodesy";

import { RotationModel } from "./rotation-model";
import { KernelRotationTerms } from "./rotation-terms";
import { satelliteOrbit } from "./satellite-elements";
import { Mars2000 } from "./reference-ellipsoids";
import { AirlessAtmosphere, EarthStandardAtmosphere, MarsMeanAtmosphere } from "./body-atmospheres";
import { NominalSun } from "./star";
import type { IRawCelestialBody, ICelestialBodyDescriptor, CelestialCatalogue } from "./types";
import { Length, Acceleration } from "@spacexr/quantia";
import { CelestialNodeType } from "./types";

/**
 * Migrated source numbers; normalized exports below attach quantities and frame metadata.
 * The orbits of the planets are Table 1 of the NASA JPL page "Approximate Positions of the Planets",
 * https://ssd.jpl.nasa.gov/planets/approx_pos.html, valid from 1800 to 2050: checked value by value on
 * 5 December 2026. The row of the Earth is that of the Earth-Moon barycentre.
 * The rotation models (pole, prime meridian and their periodic terms) are those of the NASA NAIF planetary
 * constants kernel pck00011.tpc of 27 December 2022,
 * https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc.
 * Mars, Phobos and Deimos follow the previous kernel, pck00010.tpc: see the comment on Mars.
 *
 * The orbits of the satellites come from the NASA JPL table "Planetary Satellite Mean Elements",
 * https://ssd.jpl.nasa.gov/sats/elem/, read on 5 December 2026. Each moon quotes its row in the call to
 * satelliteOrbit: a (km), e, w, M, i, node (degrees), Papsis and Pnode (years), at the epoch 2000-01-01.5 TDB.
 * The comment above the call names the ephemeris of the row, its reference plane and the pole of that plane.
 * Three things do not come from the row, for every moon:
 * - the mean motion is the prime-meridian rate of the kernel, because every moon of the catalogue rotates
 *   synchronously (NASA fact sheets of Mars and of the Jovian, Saturnian, Uranian and Neptunian satellites),
 *   while the column P of the table has four digits for some rows and holds the period of the mean anomaly
 *   for the rows of Jupiter;
 * - the sense of the precession of the periapsis, which the table does not print, was checked against
 *   positions of the NASA Horizons system between 1950 and 2026, and the precession is left out where those
 *   positions do not settle it;
 * - any value of the row that Horizons contradicts is replaced by a value of the kernel, and the comment says so.
 *
 * The radii were read on 5 December 2026; the comment above each ellipsoid gives the values of the sources.
 * The ellipsoid is the shape BODYnnn_RADII of the kernel that gives the rotation when that shape is a sphere or
 * has two equal equatorial radii. When the kernel gives three different radii, which an ellipsoid of revolution
 * cannot hold, the ellipsoid is a sphere of the mean radius. The Earth keeps WGS84.
 * The mean radius is the volumetric mean radius of the NASA fact sheets,
 * https://nssdc.gsfc.nasa.gov/planetary/factsheet/, for the Sun and the planets, and the mean radius of the
 * NASA JPL table "Planetary Satellite Physical Parameters", https://ssd.jpl.nasa.gov/sats/phys_par/, for the
 * moons; that table takes it from the 2015 report of the IAU working group, like pck00011.tpc.
 * Ceres and Vesta have no rotation model, so no kernel: their sphere has half the diameter given by the NASA JPL
 * Small-Body Database, https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html.
 *
 * The surface gravity is GM / R^2, R being the mean radius, with four significant digits: the attraction at the
 * mean radius, without the effect of the rotation. It is the "Surface gravity (mean)" of the NASA fact sheets.
 * GM, read on 5 December 2026, comes from the same source as the mean radius, except for the Moon, whose fact
 * sheet prints three digits only and whose GM is that of the JPL table. The comment above each value gives GM.
 */
const rawBodies: Record<string, IRawCelestialBody> = {
    Sun: {
        name: "Sun",
        celestialType: CelestialNodeType.STAR,
        // Sphere BODY10_RADII of pck00011.tpc, 695700 km, the volumetric mean radius of the NASA Sun Fact Sheet.
        ellipsoid: Ellipsoid.sphere("Sun", 695700000),
        meanRadiusKm: 695700,
        // Gravity: GM 132712000000 km^3/s^2 of the NASA Sun Fact Sheet, over the mean radius squared.
        surfaceGravity: 274.2,
        rotationModel: new RotationModel({ alpha0: 286.13, delta0: 63.87, W0: 84.176, Wdot: 14.1844 }),
        star: NominalSun,
    },
    Mercury: {
        name: "Mercury",
        celestialType: CelestialNodeType.PLANET,
        // Ellipsoid BODY199_RADII of pck00011.tpc: 2440.53 km equatorial, 2438.26 km polar
        // (2440.5 and 2438.3 km in the NASA Mercury Fact Sheet). Mean radius: volumetric mean radius of the fact sheet.
        ellipsoid: Ellipsoid.fromAxes("Mercury", 2440530, 2438260),
        meanRadiusKm: 2439.7,
        // Gravity: GM 22032 km^3/s^2 of the NASA Mercury Fact Sheet, over the mean radius squared.
        surfaceGravity: 3.702,
        orbit: {
            a: 0.38709927,
            aDot: 0.00000037,
            e: 0.20563593,
            eDot: 0.00001906,
            I: 7.00497902,
            IDot: -0.00594749,
            L: 252.2503235,
            LDot: 149472.67411175,
            varpi: 77.45779628,
            varpiDot: 0.16047689,
            Omega: 48.33076593,
            OmegaDot: -0.12534081,
        },
        rotationModel: new RotationModel({
            alpha0: 281.0103,
            alpha0DotT: -0.0328,
            delta0: 61.4155,
            delta0DotT: -0.0049,
            W0: 329.5988,
            Wdot: 6.1385108,
            periodicTerms: KernelRotationTerms.Mercury,
        }),
    },
    Venus: {
        name: "Venus",
        celestialType: CelestialNodeType.PLANET,
        // Sphere BODY299_RADII of pck00011.tpc, 6051.8 km, the volumetric mean radius of the NASA Venus Fact Sheet.
        ellipsoid: Ellipsoid.sphere("Venus", 6051800),
        meanRadiusKm: 6051.8,
        // Gravity: GM 324860 km^3/s^2 of the NASA Venus Fact Sheet, over the mean radius squared.
        surfaceGravity: 8.87,
        orbit: {
            a: 0.72333566,
            aDot: 0.0000039,
            e: 0.00677672,
            eDot: -0.00004107,
            I: 3.39467605,
            IDot: -0.0007889,
            L: 181.9790995,
            LDot: 58517.81538729,
            varpi: 131.60246718,
            varpiDot: 0.00268329,
            Omega: 76.67984255,
            OmegaDot: -0.27769418,
        },
        rotationModel: new RotationModel({ alpha0: 272.76, delta0: 67.16, W0: 160.2, Wdot: -1.4813688 }),
    },
    Earth: {
        name: "Earth",
        celestialType: CelestialNodeType.PLANET,
        // WGS84, whose radii the NASA Earth Fact Sheet gives: 6378.137 km equatorial, 6356.752 km polar.
        // pck00011.tpc gives the IAU values 6378.1366 and 6356.7519 km instead.
        // Mean radius: volumetric mean radius of the fact sheet.
        ellipsoid: Ellipsoid.WGS84,
        meanRadiusKm: 6371,
        // Gravity: GM 398600 km^3/s^2 of the NASA Earth Fact Sheet, over the mean radius squared.
        surfaceGravity: 9.82,
        orbit: {
            a: 1.00000261,
            aDot: 0.00000562,
            e: 0.01671123,
            eDot: -0.00004392,
            I: -0.00001531,
            IDot: -0.01294668,
            L: 100.46457166,
            LDot: 35999.37244981,
            varpi: 102.93768193,
            varpiDot: 0.32327364,
            Omega: 0,
            OmegaDot: 0,
        },
        rotationModel: new RotationModel({
            alpha0: 0,
            alpha0DotT: -0.641,
            delta0: 90,
            delta0DotT: -0.557,
            W0: 190.147,
            Wdot: 360.9856235,
        }),
        atmosphere: EarthStandardAtmosphere,
    },
    Moon: {
        name: "Moon",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY301_RADII of pck00011.tpc, 1737.4 km, the mean radius of the JPL satellite physical parameters.
        // The NASA Moon Fact Sheet gives the same mean radius, and 1738.1 km equatorial, 1736.0 km polar.
        ellipsoid: Ellipsoid.sphere("Moon", 1737400),
        meanRadiusKm: 1737.4,
        // Gravity: GM 4902.8 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 1.624,
        parent: "Earth",
        rotationModel: new RotationModel({
            alpha0: 269.9949,
            alpha0DotT: 0.0031,
            delta0: 66.5392,
            delta0DotT: 0.013,
            W0: 38.3213,
            Wdot: 13.17635815,
            periodicTerms: KernelRotationTerms.Moon,
        }),
        atmosphere: AirlessAtmosphere,
    },
    Mars: {
        name: "Mars",
        celestialType: CelestialNodeType.PLANET,
        // Ellipsoid Mars2000, BODY499_RADII of pck00010.tpc.
        // Mean radius: volumetric mean radius of the NASA Mars Fact Sheet.
        ellipsoid: Mars2000,
        meanRadiusKm: 3389.5,
        // Gravity: GM 42828 km^3/s^2 of the NASA Mars Fact Sheet, over the mean radius squared.
        surfaceGravity: 3.728,
        orbit: {
            a: 1.52371034,
            aDot: 0.00001847,
            e: 0.0933941,
            eDot: 0.00007882,
            I: 1.84969142,
            IDot: -0.00813131,
            L: -4.55343205,
            LDot: 19140.30268499,
            varpi: -23.94362959,
            varpiDot: 0.44441088,
            Omega: 49.55953891,
            OmegaDot: -0.29257343,
        },
        // Pole and prime meridian of Mars, Phobos and Deimos: NASA NAIF planetary constants kernel pck00010.tpc,
        // https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00010.tpc. It carries the elements of
        // the 2009 report of the IAU Working Group on Cartographic Coordinates and Rotational Elements.
        // The NASA Mars Fact Sheet gives the same pole, rounded: 317.681 - 0.106 T and 52.887 - 0.061 T.
        // The newer kernel pck00011.tpc describes the Mars system by longer series, with an argument that is
        // quadratic in time for Phobos, which the rotation model does not express. For Mars the two kernels
        // agree within 0.004 degrees between 1800 and 2050, the interval of this catalogue, so the simpler
        // elements are kept. The constant terms of the newer series alone (317.269, 54.432) are not the pole.
        rotationModel: new RotationModel({
            alpha0: 317.68143,
            alpha0DotT: -0.1061,
            delta0: 52.8865,
            delta0DotT: -0.0609,
            W0: 176.63,
            Wdot: 350.89198226,
        }),
        atmosphere: MarsMeanAtmosphere,
    },
    Phobos: {
        name: "Phobos",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00010.tpc, 13.0, 11.4 and 9.1 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Phobos", 11080),
        meanRadiusKm: 11.08,
        // Gravity: GM 0.0007087 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.005773,
        parent: "Mars",
        // JPL mean elements, row Phobos: ephemeris MAR099, Laplace plane, pole R.A. 317.7, Dec. 52.9, P 0.3187 d.
        // The periods of the row have two digits, so three rates come from the kernel pck00010.tpc. The node
        // follows the angle M1 (-15916.2801 degrees per century). The mean motion is the prime-meridian rate.
        // The periapsis moves at the mean motion minus the rate of the angle M2 (1128.40967 degrees per day),
        // which runs as the mean anomaly of Phobos: 192.93 degrees at J2000, against M = 189.7 in the row.
        orbit: satelliteOrbit(
            { a: 9375, e: 0.015, w: 216.3, M: 189.7, i: 1.1, node: 169.2, Papsis: 1.1, Pnode: 2.3 },
            {
                referencePole: { rightAscension: 317.7, declination: 52.9 },
                meanMotion: 1128.844585,
                nodeRate: -15916.2801,
                periapsisRate: (1128.844585 - 1128.40967) * 36525,
            },
        ),
        // Same kernel as Mars, periodic terms included.
        rotationModel: new RotationModel({
            alpha0: 317.68,
            alpha0DotT: -0.108,
            delta0: 52.9,
            delta0DotT: -0.061,
            W0: 35.06,
            Wdot: 1128.844585,
            periodicTerms: KernelRotationTerms.Phobos,
        }),
    },
    Deimos: {
        name: "Deimos",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00010.tpc, 7.8, 6.0 and 5.1 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Deimos", 6200),
        meanRadiusKm: 6.2,
        // Gravity: GM 0.0000962 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.002503,
        parent: "Mars",
        // JPL mean elements, row Deimos: ephemeris MAR099, Laplace plane, pole R.A. 316.6, Dec. 53.5, P 1.2625 d.
        // The node follows the kernel angle M3 (-662.965275 degrees per century, 54.3 years), which the Horizons
        // positions fit better than the 56.2 years of the row. The row gives a zero eccentricity: no periapsis.
        orbit: satelliteOrbit(
            { a: 23457, e: 0, w: 0, M: 205, i: 1.8, node: 54.3, Papsis: 0, Pnode: 56.2 },
            {
                referencePole: { rightAscension: 316.6, declination: 53.5 },
                meanMotion: 285.161897,
                nodeRate: -662.965275,
            },
        ),
        // Same kernel as Mars, periodic terms included.
        rotationModel: new RotationModel({
            alpha0: 316.65,
            alpha0DotT: -0.108,
            delta0: 53.52,
            delta0DotT: -0.061,
            W0: 79.41,
            Wdot: 285.161897,
            periodicTerms: KernelRotationTerms.Deimos,
        }),
    },
    Jupiter: {
        name: "Jupiter",
        celestialType: CelestialNodeType.PLANET,
        // Ellipsoid BODY599_RADII of pck00011.tpc at the 1 bar level: 71492 km equatorial, 66854 km polar,
        // as in the NASA Jupiter Fact Sheet. Mean radius: volumetric mean radius of the fact sheet.
        ellipsoid: Ellipsoid.fromAxes("Jupiter", 71492000, 66854000),
        meanRadiusKm: 69911,
        // Gravity: GM 126687000 km^3/s^2 of the NASA Jupiter Fact Sheet, over the mean radius squared.
        surfaceGravity: 25.92,
        orbit: {
            a: 5.202887,
            aDot: -0.00011607,
            e: 0.04838624,
            eDot: -0.00013253,
            I: 1.30439695,
            IDot: -0.00183714,
            L: 34.39644051,
            LDot: 3034.74612775,
            varpi: 14.72847983,
            varpiDot: 0.21252668,
            Omega: 100.47390909,
            OmegaDot: 0.20469106,
        },
        rotationModel: new RotationModel({
            alpha0: 268.056595,
            alpha0DotT: -0.006499,
            delta0: 64.495303,
            delta0DotT: 0.002413,
            W0: 284.95,
            Wdot: 870.536,
            periodicTerms: KernelRotationTerms.Jupiter,
        }),
    },
    Io: {
        name: "Io",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 1829.4, 1819.4 and 1815.7 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Io", 1821490),
        meanRadiusKm: 1821.49,
        // Gravity: GM 5959.91547 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 1.796,
        parent: "Jupiter",
        // JPL mean elements, row Io: ephemeris JUP365, Laplace plane, pole R.A. 268.1, Dec. 64.5, P 1.762732 d
        // (the period of the mean anomaly). The periapsis moves backwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 421800, e: 0.004, w: 49.1, M: 330.9, i: 0, node: 0, Papsis: 1.333, Pnode: 0 },
            {
                referencePole: { rightAscension: 268.1, declination: 64.5 },
                meanMotion: 203.4889538,
                periapsisSense: -1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 268.05,
            alpha0DotT: -0.009,
            delta0: 64.5,
            delta0DotT: 0.003,
            W0: 200.39,
            Wdot: 203.4889538,
            periodicTerms: KernelRotationTerms.Io,
        }),
    },
    Europa: {
        name: "Europa",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 1562.6, 1560.3 and 1559.5 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Europa", 1560800),
        meanRadiusKm: 1560.8,
        // Gravity: GM 3202.7121 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 1.315,
        parent: "Jupiter",
        // JPL mean elements, row Europa: ephemeris JUP365, Laplace plane, pole R.A. 268.1, Dec. 64.5,
        // P 3.525463 d (the period of the mean anomaly). The periapsis moves backwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 671100, e: 0.009, w: 45.0, M: 345.4, i: 0.5, node: 184.0, Papsis: 1.394, Pnode: 30.202 },
            {
                referencePole: { rightAscension: 268.1, declination: 64.5 },
                meanMotion: 101.3747235,
                periapsisSense: -1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 268.08,
            alpha0DotT: -0.009,
            delta0: 64.51,
            delta0DotT: 0.003,
            W0: 36.022,
            Wdot: 101.3747235,
            periodicTerms: KernelRotationTerms.Europa,
        }),
    },
    Ganymede: {
        name: "Ganymede",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY503_RADII of pck00011.tpc, 2631.2 km, the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Ganymede", 2631200),
        meanRadiusKm: 2631.2,
        // Gravity: GM 9887.83275 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 1.428,
        parent: "Jupiter",
        // JPL mean elements, row Ganymede: ephemeris JUP365, Laplace plane, pole R.A. 268.2, Dec. 64.6,
        // P 7.155588 d (the period of the mean anomaly). The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 1070400, e: 0.001, w: 198.3, M: 324.8, i: 0.2, node: 58.5, Papsis: 68.301, Pnode: 137.812 },
            {
                referencePole: { rightAscension: 268.2, declination: 64.6 },
                meanMotion: 50.3176081,
                periapsisSense: 1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 268.2,
            alpha0DotT: -0.009,
            delta0: 64.57,
            delta0DotT: 0.003,
            W0: 44.064,
            Wdot: 50.3176081,
            periodicTerms: KernelRotationTerms.Ganymede,
        }),
    },
    Callisto: {
        name: "Callisto",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY504_RADII of pck00011.tpc, 2410.3 km, the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Callisto", 2410300),
        meanRadiusKm: 2410.3,
        // Gravity: GM 7179.2834 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 1.236,
        parent: "Jupiter",
        // JPL mean elements, row Callisto: ephemeris JUP365, Laplace plane, pole R.A. 268.7, Dec. 64.8,
        // P 16.690440 d (the period of the mean anomaly). The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 1882700, e: 0.007, w: 43.8, M: 87.4, i: 0.3, node: 309.1, Papsis: 277.921, Pnode: 577.264 },
            {
                referencePole: { rightAscension: 268.7, declination: 64.8 },
                meanMotion: 21.5710715,
                periapsisSense: 1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 268.72,
            alpha0DotT: -0.009,
            delta0: 64.83,
            delta0DotT: 0.003,
            W0: 259.51,
            Wdot: 21.5710715,
            periodicTerms: KernelRotationTerms.Callisto,
        }),
    },
    Saturn: {
        name: "Saturn",
        celestialType: CelestialNodeType.PLANET,
        // Ellipsoid BODY699_RADII of pck00011.tpc at the 1 bar level: 60268 km equatorial, 54364 km polar,
        // as in the NASA Saturn Fact Sheet. Mean radius: volumetric mean radius of the fact sheet.
        ellipsoid: Ellipsoid.fromAxes("Saturn", 60268000, 54364000),
        meanRadiusKm: 58232,
        // Gravity: GM 37931000 km^3/s^2 of the NASA Saturn Fact Sheet, over the mean radius squared.
        surfaceGravity: 11.19,
        orbit: {
            a: 9.53667594,
            aDot: -0.0012506,
            e: 0.05386179,
            eDot: -0.00050991,
            I: 2.48599187,
            IDot: 0.00193609,
            L: 49.95424423,
            LDot: 1222.49362201,
            varpi: 92.59887831,
            varpiDot: -0.41897216,
            Omega: 113.66242448,
            OmegaDot: -0.28867794,
        },
        rotationModel: new RotationModel({
            alpha0: 40.589,
            alpha0DotT: -0.036,
            delta0: 83.537,
            delta0DotT: -0.004,
            W0: 38.9,
            Wdot: 810.7939024,
        }),
    },
    Mimas: {
        name: "Mimas",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 207.8, 196.7 and 190.6 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Mimas", 198200),
        meanRadiusKm: 198.2,
        // Gravity: GM 2.50349 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.06373,
        parent: "Saturn",
        // JPL mean elements, row Mimas: ephemeris SAT441, Laplace plane, pole R.A. 40.6, Dec. 83.5, P 0.942422 d.
        // The node of the row, 66.2 degrees, is contradicted by Horizons (173.2 at J2000): the catalogue takes
        // the kernel angle S3, 177.40 degrees, which the pole of Mimas follows in pck00011.tpc.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 186000, e: 0.02, w: 160.4, M: 275.3, i: 1.6, node: 66.2, Papsis: 0.493, Pnode: 0.986 },
            {
                referencePole: { rightAscension: 40.6, declination: 83.5 },
                meanMotion: 381.994555,
                periapsisSense: 1,
                node: 177.4,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 40.66,
            alpha0DotT: -0.036,
            delta0: 83.52,
            delta0DotT: -0.004,
            W0: 333.46,
            Wdot: 381.994555,
            periodicTerms: KernelRotationTerms.Mimas,
        }),
    },
    Enceladus: {
        name: "Enceladus",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 256.6, 251.4 and 248.3 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Enceladus", 252100),
        meanRadiusKm: 252.1,
        // Gravity: GM 7.21037 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.1135,
        parent: "Saturn",
        // JPL mean elements, row Enceladus: ephemeris SAT441, Laplace plane, pole R.A. 40.6, Dec. 83.5,
        // P 1.370218 d. The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 238400, e: 0.005, w: 119.5, M: 57.0, i: 0, node: 0, Papsis: 2.916, Pnode: 0 },
            {
                referencePole: { rightAscension: 40.6, declination: 83.5 },
                meanMotion: 262.7318996,
                periapsisSense: 1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 40.66,
            alpha0DotT: -0.036,
            delta0: 83.52,
            delta0DotT: -0.004,
            W0: 6.32,
            Wdot: 262.7318996,
        }),
    },
    Tethys: {
        name: "Tethys",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 538.4, 528.3 and 526.3 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Tethys", 531100),
        meanRadiusKm: 531.1,
        // Gravity: GM 41.21353 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.1461,
        parent: "Saturn",
        // JPL mean elements, row Tethys: ephemeris SAT441, Laplace plane, pole R.A. 40.6, Dec. 83.5, P 1.887802 d.
        // The mean longitude of the row (node + w + M = 248.3 degrees) is contradicted by Horizons (187.0 at
        // J2000). A synchronous moon keeps its prime meridian towards its planet, so the catalogue takes the
        // direction opposite the kernel prime meridian at J2000 (W0 = 8.95 degrees), which lies at 189.01
        // degrees in the plane of the row. The precession of the periapsis is left out: the row gives it the
        // period 0.005 year, which is the orbital period itself.
        orbit: satelliteOrbit(
            { a: 295000, e: 0.001, w: 335.3, M: 0, i: 1.1, node: 273.0, Papsis: 0.005, Pnode: 4.982 },
            {
                referencePole: { rightAscension: 40.6, declination: 83.5 },
                meanMotion: 190.6979085,
                meanLongitude: 189.01,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 40.66,
            alpha0DotT: -0.036,
            delta0: 83.52,
            delta0DotT: -0.004,
            W0: 8.95,
            Wdot: 190.6979085,
            periodicTerms: KernelRotationTerms.Tethys,
        }),
    },
    Dione: {
        name: "Dione",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 563.4, 561.3 and 559.6 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Dione", 561400),
        meanRadiusKm: 561.4,
        // Gravity: GM 73.11607 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.232,
        parent: "Saturn",
        // JPL mean elements, row Dione: ephemeris SAT441, Laplace plane, pole R.A. 40.6, Dec. 83.5, P 2.736916 d.
        // The mean longitude of the row (w + M = 328.0 degrees) is contradicted by Horizons (176.7 at J2000):
        // as for Tethys, the catalogue takes the direction opposite the kernel prime meridian at J2000
        // (W0 = 357.6 degrees), which lies at 177.66 degrees in the plane of the row.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 377700, e: 0.002, w: 116.0, M: 212.0, i: 0, node: 0, Papsis: 11.698, Pnode: 0 },
            {
                referencePole: { rightAscension: 40.6, declination: 83.5 },
                meanMotion: 131.5349316,
                periapsisSense: 1,
                meanLongitude: 177.66,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 40.66,
            alpha0DotT: -0.036,
            delta0: 83.52,
            delta0DotT: -0.004,
            W0: 357.6,
            Wdot: 131.5349316,
        }),
    },
    Rhea: {
        name: "Rhea",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 765.0, 763.1 and 762.4 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Rhea", 763500),
        meanRadiusKm: 763.5,
        // Gravity: GM 153.94175 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.2641,
        parent: "Saturn",
        // JPL mean elements, row Rhea: ephemeris SAT441, Laplace plane, pole R.A. 40.6, Dec. 83.5, P 4.517503 d.
        // Horizons contradicts two values of the row. The node, 133.7 degrees, against 344.1 at J2000: the
        // catalogue takes the kernel angle S6, 345.2 degrees, which the pole of Rhea follows in pck00011.tpc.
        // The mean longitude, node + w + M = 209.5 degrees, against 52.1: as for Tethys, the catalogue takes the
        // direction opposite the kernel prime meridian at J2000 (W0 = 235.16 degrees), which lies at 54.94
        // degrees in the plane of the row. The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 527200, e: 0.001, w: 44.3, M: 31.5, i: 0.3, node: 133.7, Papsis: 33.939, Pnode: 35.775 },
            {
                referencePole: { rightAscension: 40.6, declination: 83.5 },
                meanMotion: 79.6900478,
                periapsisSense: 1,
                node: 345.2,
                meanLongitude: 54.94,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 40.38,
            alpha0DotT: -0.036,
            delta0: 83.55,
            delta0DotT: -0.004,
            W0: 235.16,
            Wdot: 79.6900478,
            periodicTerms: KernelRotationTerms.Rhea,
        }),
    },
    Titan: {
        name: "Titan",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 2575.15, 2574.78 and 2574.47 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Titan", 2574760),
        meanRadiusKm: 2574.76,
        // Gravity: GM 8978.1371 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 1.354,
        parent: "Saturn",
        // JPL mean elements, row Titan: ephemeris SAT441, Laplace plane, pole R.A. 36.4, Dec. 84.0, P 15.945448 d.
        // The mean longitude of the row (node + w + M = 168.6 degrees) is contradicted by Horizons (12.6 at
        // J2000): as for Tethys, the catalogue takes the direction opposite the kernel prime meridian at J2000
        // (W0 = 186.5855 degrees), which lies at 9.65 degrees in the plane of the row.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 1221900, e: 0.029, w: 78.3, M: 11.7, i: 0.3, node: 78.6, Papsis: 346.68, Pnode: 687.37 },
            {
                referencePole: { rightAscension: 36.4, declination: 84.0 },
                meanMotion: 22.5769768,
                periapsisSense: 1,
                meanLongitude: 9.65,
            },
        ),
        rotationModel: new RotationModel({ alpha0: 39.4827, delta0: 83.4279, W0: 186.5855, Wdot: 22.5769768 }),
    },
    Iapetus: {
        name: "Iapetus",
        celestialType: CelestialNodeType.MOON,
        // Ellipsoid BODY608_RADII of pck00011.tpc: 745.7 km equatorial, 712.1 km polar.
        // Mean radius: the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.fromAxes("Iapetus", 745700, 712100),
        meanRadiusKm: 734.3,
        // Gravity: GM 120.51511 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.2235,
        parent: "Saturn",
        // JPL mean elements, row Iapetus: ephemeris SAT441, Laplace plane, pole R.A. 288.7, Dec. 78.9,
        // P 79.331002 d. The mean longitude of the row (node + w + M = 55.8 degrees) is contradicted by Horizons
        // (198.8 at J2000): as for Tethys, the catalogue takes the direction opposite the kernel prime meridian
        // at J2000 (W0 = 355.2 degrees), which lies at 204.19 degrees in the plane of the row.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 3561700, e: 0.028, w: 254.5, M: 74.8, i: 7.6, node: 86.5, Papsis: 1662.9, Pnode: 3130.302 },
            {
                referencePole: { rightAscension: 288.7, declination: 78.9 },
                meanMotion: 4.5379572,
                periapsisSense: 1,
                meanLongitude: 204.19,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 318.16,
            alpha0DotT: -3.949,
            delta0: 75.03,
            delta0DotT: -1.143,
            W0: 355.2,
            Wdot: 4.5379572,
        }),
    },
    Uranus: {
        name: "Uranus",
        celestialType: CelestialNodeType.PLANET,
        // Ellipsoid BODY799_RADII of pck00011.tpc at the 1 bar level: 25559 km equatorial, 24973 km polar,
        // as in the NASA Uranus Fact Sheet. Mean radius: volumetric mean radius of the fact sheet.
        ellipsoid: Ellipsoid.fromAxes("Uranus", 25559000, 24973000),
        meanRadiusKm: 25362,
        // Gravity: GM 5794000 km^3/s^2 of the NASA Uranus Fact Sheet, over the mean radius squared.
        surfaceGravity: 9.008,
        orbit: {
            a: 19.18916464,
            aDot: -0.00196176,
            e: 0.04725744,
            eDot: -0.00004397,
            I: 0.77263783,
            IDot: -0.00242939,
            L: 313.23810451,
            LDot: 428.48202785,
            varpi: 170.9542763,
            varpiDot: 0.40805281,
            Omega: 74.01692503,
            OmegaDot: 0.04240589,
        },
        rotationModel: new RotationModel({ alpha0: 257.311, delta0: -15.175, W0: 203.81, Wdot: -501.1600928 }),
    },
    Miranda: {
        name: "Miranda",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 240.4, 234.2 and 232.9 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Miranda", 235800),
        meanRadiusKm: 235.8,
        // Gravity: GM 4.3 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.07734,
        parent: "Uranus",
        // The moons of Uranus revolve the way the planet spins, which is retrograde about its IAU north pole
        // (negative prime-meridian rates in the NASA kernel pck00011.tpc, synchronous rotation in the NASA
        // Uranian Satellite Fact Sheet). The rows of the JPL table are "with respect to the planet's equatorial
        // plane" and count the inclination from the pole about which the moons revolve in the direct sense
        // (4.4 degrees for Miranda, not 175.6). That pole is the opposite of the IAU north pole of the kernel
        // (257.311, -15.175): right ascension 77.311, declination 15.175. Horizons confirms this reading.
        // JPL mean elements, row Miranda: ephemeris URA182, equatorial, P 1.413479 d.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 129846, e: 0.001, w: 154.8, M: 73.0, i: 4.4, node: 100.9, Papsis: 8.939, Pnode: 17.787 },
            {
                referencePole: { rightAscension: 77.311, declination: 15.175 },
                meanMotion: 254.6906892,
                periapsisSense: 1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 257.43,
            delta0: -15.08,
            W0: 30.7,
            Wdot: -254.6906892,
            periodicTerms: KernelRotationTerms.Miranda,
        }),
    },
    Ariel: {
        name: "Ariel",
        celestialType: CelestialNodeType.MOON,
        // Three radii in pck00011.tpc, 581.1, 577.9 and 577.7 km: an ellipsoid of revolution cannot hold them.
        // The ellipsoid is a sphere of the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Ariel", 578900),
        meanRadiusKm: 578.9,
        // Gravity: GM 83.5 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.2492,
        parent: "Uranus",
        // JPL mean elements, row Ariel: ephemeris URA182, equatorial (pole as for Miranda), P 2.520379 d.
        // The precession of the periapsis is left out: with an eccentricity of 0.001, Horizons does not settle
        // its sense.
        orbit: satelliteOrbit(
            { a: 190929, e: 0.001, w: 9.6, M: 193.5, i: 0, node: 0, Papsis: 28.901, Pnode: 0 },
            { referencePole: { rightAscension: 77.311, declination: 15.175 }, meanMotion: 142.8356681 },
        ),
        rotationModel: new RotationModel({
            alpha0: 257.43,
            delta0: -15.1,
            W0: 156.22,
            Wdot: -142.8356681,
            periodicTerms: KernelRotationTerms.Ariel,
        }),
    },
    Umbriel: {
        name: "Umbriel",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY702_RADII of pck00011.tpc, 584.7 km, the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Umbriel", 584700),
        meanRadiusKm: 584.7,
        // Gravity: GM 85.1 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.2489,
        parent: "Uranus",
        // JPL mean elements, row Umbriel: ephemeris URA182, equatorial (pole as for Miranda), P 4.144177 d.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 265986, e: 0.004, w: 183.4, M: 253.0, i: 0.1, node: 174.8, Papsis: 64.126, Pnode: 129.945 },
            {
                referencePole: { rightAscension: 77.311, declination: 15.175 },
                meanMotion: 86.8688923,
                periapsisSense: 1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 257.43,
            delta0: -15.1,
            W0: 108.05,
            Wdot: -86.8688923,
            periodicTerms: KernelRotationTerms.Umbriel,
        }),
    },
    Titania: {
        name: "Titania",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY703_RADII of pck00011.tpc, 788.9 km, the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Titania", 788900),
        meanRadiusKm: 788.9,
        // Gravity: GM 226.9 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.3646,
        parent: "Uranus",
        // JPL mean elements, row Titania: ephemeris URA182, equatorial (pole as for Miranda), P 8.705869 d.
        // The periapsis moves forwards: checked against Horizons.
        orbit: satelliteOrbit(
            { a: 436298, e: 0.002, w: 184.0, M: 68.1, i: 0.1, node: 29.5, Papsis: 579.928, Pnode: 1644.649 },
            {
                referencePole: { rightAscension: 77.311, declination: 15.175 },
                meanMotion: 41.3514316,
                periapsisSense: 1,
            },
        ),
        rotationModel: new RotationModel({
            alpha0: 257.43,
            delta0: -15.1,
            W0: 77.74,
            Wdot: -41.3514316,
            periodicTerms: KernelRotationTerms.Titania,
        }),
    },
    Oberon: {
        name: "Oberon",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY704_RADII of pck00011.tpc, 761.4 km, the mean radius of the JPL satellite physical parameters.
        ellipsoid: Ellipsoid.sphere("Oberon", 761400),
        meanRadiusKm: 761.4,
        // Gravity: GM 205.3 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.3541,
        parent: "Uranus",
        // JPL mean elements, row Oberon: ephemeris URA182, equatorial (pole as for Miranda), P 13.463237 d.
        // The precession of the periapsis is left out: with an eccentricity of 0.002, Horizons does not settle
        // its sense.
        orbit: satelliteOrbit(
            { a: 583511, e: 0.002, w: 132.2, M: 143.6, i: 0.1, node: 76.8, Papsis: 158.604, Pnode: 192.798 },
            { referencePole: { rightAscension: 77.311, declination: 15.175 }, meanMotion: 26.7394932 },
        ),
        rotationModel: new RotationModel({
            alpha0: 257.43,
            delta0: -15.1,
            W0: 6.77,
            Wdot: -26.7394932,
            periodicTerms: KernelRotationTerms.Oberon,
        }),
    },
    Neptune: {
        name: "Neptune",
        celestialType: CelestialNodeType.PLANET,
        // Ellipsoid BODY899_RADII of pck00011.tpc at the 1 bar level: 24764 km equatorial, 24341 km polar,
        // as in the NASA Neptune Fact Sheet. Mean radius: volumetric mean radius of the fact sheet.
        ellipsoid: Ellipsoid.fromAxes("Neptune", 24764000, 24341000),
        meanRadiusKm: 24622,
        // Gravity: GM 6835100 km^3/s^2 of the NASA Neptune Fact Sheet, over the mean radius squared.
        surfaceGravity: 11.27,
        orbit: {
            a: 30.06992276,
            aDot: 0.00026291,
            e: 0.00859048,
            eDot: 0.00005105,
            I: 1.77004347,
            IDot: 0.00035372,
            L: -55.12002969,
            LDot: 218.45945325,
            varpi: 44.96476227,
            varpiDot: -0.32241464,
            Omega: 131.78422574,
            OmegaDot: -0.00508664,
        },
        rotationModel: new RotationModel({
            alpha0: 299.36,
            delta0: 43.46,
            W0: 249.978,
            Wdot: 541.1397757,
            periodicTerms: KernelRotationTerms.Neptune,
        }),
    },
    Triton: {
        name: "Triton",
        celestialType: CelestialNodeType.MOON,
        // Sphere BODY801_RADII of pck00011.tpc, 1352.6 km, the mean radius of the JPL satellite physical parameters.
        // The NASA Neptunian Satellite Fact Sheet gives 1353.4 km.
        ellipsoid: Ellipsoid.sphere("Triton", 1352600),
        meanRadiusKm: 1352.6,
        // Gravity: GM 1428.49546 km^3/s^2 of the JPL satellite physical parameters, over the mean radius squared.
        surfaceGravity: 0.7808,
        parent: "Neptune",
        // JPL mean elements, row Triton: ephemeris NEP098, "with respect to the planet's equatorial plane",
        // P 5.8792 d. The orbit is retrograde (marked R in the NASA Neptunian Satellite Fact Sheet, which gives
        // the period 5.876854 d). No reference pole is given: the plane is the equator of Neptune at the date.
        // The node follows the kernel angle N7 of pck00011.tpc (52.316 degrees per century, 688 years), which
        // the pole of Triton follows too. The row gives Pnode 299.4 years, which Horizons contradicts: its
        // node moves by 39.8 degrees between 1950 and 2026, a turn in 687 years. The row gives a zero
        // eccentricity: no periapsis.
        orbit: satelliteOrbit(
            { a: 354800, e: 0, w: 0, M: 63.0, i: 157.3, node: 177.7, Papsis: 675.2, Pnode: 299.4 },
            { meanMotion: 61.2572637, nodeRate: 52.316 },
        ),
        rotationModel: new RotationModel({
            alpha0: 299.36,
            delta0: 41.17,
            W0: 296.53,
            Wdot: -61.2572637,
            periodicTerms: KernelRotationTerms.Triton,
        }),
    },
    Ceres: {
        name: "Ceres",
        celestialType: CelestialNodeType.ASTEROID,
        // No rotation model, so no kernel shape. The JPL Small-Body Database gives three different extents, 964.4,
        // 964.2 and 891.8 km (Nature 537, 2016): the ellipsoid is a sphere of half its diameter, 939.4 km.
        ellipsoid: Ellipsoid.sphere("Ceres", 469700),
        meanRadiusKm: 469.7,
        // Gravity: GM 62.6284 km^3/s^2 of the JPL Small-Body Database, over the mean radius squared.
        surfaceGravity: 0.2839,
    },
    Vesta: {
        name: "Vesta",
        celestialType: CelestialNodeType.ASTEROID,
        // No rotation model, so no kernel shape. The JPL Small-Body Database gives three different extents, 569.24,
        // 554.48 and 452.66 km (Park et al. 2025): the ellipsoid is a sphere of half its diameter, 522.77 km.
        ellipsoid: Ellipsoid.sphere("Vesta", 261385),
        meanRadiusKm: 261.385,
        // Gravity: GM 17.2882844 km^3/s^2 of the JPL Small-Body Database, over the mean radius squared.
        surfaceGravity: 0.253,
    },
};

/** Freeze a quantity without erasing its nominal TypeScript type. */
function freezeQuantity<T>(value: T): T {
    Object.freeze(value);
    return value;
}

/** Immutable catalogue of 31 bodies, with explicit Quantia quantities and orbital distance units. Earth-centre states use a mass-weighted lunar correction; Ceres and Vesta remain unresolved. The Sun carries star values; the Earth, Mars and the Moon carry a declared atmosphere. */
export const SolarSystemBodies: CelestialCatalogue = Object.freeze(
    Object.fromEntries(
        Object.entries(rawBodies).map(([key, body]) => {
            const unit = body.parent ? Length.Units.Km : Length.Units.Au;
            const { meanRadiusKm, surfaceGravity, ...descriptor } = body;
            const entry: ICelestialBodyDescriptor = {
                ...descriptor,
                meanRadius: freezeQuantity(new Length(meanRadiusKm, Length.Units.Km)),
                gravity: freezeQuantity(new Acceleration(surfaceGravity, Acceleration.Units.mps2)),
                orbit: body.orbit
                    ? Object.freeze({
                          ...body.orbit,
                          lengthUnit: unit,
                          referenceCentre: key === "Earth" ? "earth-moon-barycentre" : "body-centre",
                          semiMajorAxis: freezeQuantity(new Length(body.orbit.a, unit)),
                          referencePlane: body.orbit.referencePole
                              ? ("reference-pole" as const)
                              : body.parent
                                ? ("parent-equatorial" as const)
                                : ("ecliptic-j2000" as const),
                      })
                    : undefined,
                positionModel:
                    key === "Sun"
                        ? "origin"
                        : key === "Earth"
                          ? "earth-from-barycentre"
                          : key === "Moon"
                            ? "meeus-moon"
                            : body.orbit
                              ? "kepler"
                              : "unavailable",
            };
            return [key, Object.freeze(entry)];
        }),
    ),
);

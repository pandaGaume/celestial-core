import { describe, expect, it } from "vitest";
import { Angle } from "@spacexr/quantia";
import {
    JulianDate,
    RotationModel,
    SolarSystemBodies,
    computeBodyEphemeris,
    computeBodyFixedAxes,
    computeSolarSystemEphemeris,
    computeStellarIllumination,
    eclipticToBodyFixed,
    type IVector3,
} from "../src";

const DEG = Math.PI / 180;
const sin = (degrees: number) => Math.sin(degrees * DEG);
const cos = (degrees: number) => Math.cos(degrees * DEG);
const tdb = (centuries: number) => JulianDate.fromJulianDay(2451545 + centuries * 36525, "TDB");
const separationDegrees = (a: IVector3, b: IVector3) => Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) / DEG;

/** Unit vector in ecliptic J2000 of a direction given by its right ascension and declination in degrees. */
function equatorialToEcliptic(rightAscension: number, declination: number): IVector3 {
    const x = cos(declination) * cos(rightAscension),
        y = cos(declination) * sin(rightAscension),
        z = sin(declination),
        epsilon = RotationModel.EclipticObliquityJ2000;
    return { x, y: y * cos(epsilon) + z * sin(epsilon), z: -y * sin(epsilon) + z * cos(epsilon) };
}

/** Normal of the orbit of a catalogue body at J2000, from its inclination and ascending node. */
function orbitNormal(name: string): IVector3 {
    const orbit = SolarSystemBodies[name].orbit!;
    return { x: sin(orbit.I) * sin(orbit.Omega), y: -sin(orbit.I) * cos(orbit.Omega), z: cos(orbit.I) };
}

/**
 * Pole and prime meridian of Mars in the newer NASA NAIF kernel pck00011.tpc (27 December 2022),
 * https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc, which carries the 2015 report of the
 * IAU working group. T is in Julian centuries of TDB from J2000; the angles are in degrees.
 * Right ascension and prime meridian use sines, declination uses cosines.
 */
const marsNewerKernel = {
    rightAscension: (T: number) =>
        317.269202 -
        0.10927547 * T +
        0.000068 * sin(198.991226 + 19139.4819985 * T) +
        0.000238 * sin(226.292679 + 38280.8511281 * T) +
        0.000052 * sin(249.663391 + 57420.7251593 * T) +
        0.000009 * sin(266.18351 + 76560.636795 * T) +
        0.419057 * sin(79.398797 + 0.5042615 * T),
    declination: (T: number) =>
        54.432516 -
        0.05827105 * T +
        0.000051 * cos(122.433576 + 19139.9407476 * T) +
        0.000141 * cos(43.058401 + 38280.8753272 * T) +
        0.000031 * cos(57.663379 + 57420.7517205 * T) +
        0.000005 * cos(79.476401 + 76560.6495004 * T) +
        1.591274 * cos(166.325722 + 0.5042615 * T),
    primeMeridian: (T: number) =>
        176.049863 +
        350.891982443297 * 36525 * T +
        0.000145 * sin(129.071773 + 19140.0328244 * T) +
        0.000157 * sin(36.352167 + 38281.0473591 * T) +
        0.00004 * sin(56.668646 + 57420.929536 * T) +
        0.000001 * sin(67.364003 + 76560.2552215 * T) +
        0.000001 * sin(104.79268 + 95700.4387578 * T) +
        0.584542 * sin(95.391654 + 0.5042615 * T),
};

describe("rotation axis of Mars", () => {
    it("carries the pole of the NASA Mars Fact Sheet", () => {
        // NASA Mars Fact Sheet, updated 19 May 2025: right ascension 317.681 - 0.106 T, declination 52.887 - 0.061 T.
        // https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html
        const model = SolarSystemBodies.Mars.rotationModel!;
        expect(Math.abs(model.alpha0 - 317.681)).toBeLessThan(0.001);
        expect(Math.abs(model.delta0 - 52.887)).toBeLessThan(0.001);
        expect(Math.abs(model.alpha0DotT - -0.106)).toBeLessThan(0.001);
        expect(Math.abs(model.delta0DotT - -0.061)).toBeLessThan(0.001);
    });
    it("tilts the spin axis by 25.19 degrees from the normal of the orbit", () => {
        // NASA Mars Fact Sheet: obliquity to orbit 25.19 degrees. The same check gives 23.44 degrees for the Earth.
        const mars = computeBodyEphemeris("Mars", tdb(0))!;
        expect(Math.abs(separationDegrees(mars.spinAxis, orbitNormal("Mars")) - 25.19)).toBeLessThan(0.005);
        const earth = computeBodyEphemeris("Earth", tdb(0))!;
        expect(Math.abs(separationDegrees(earth.spinAxis, orbitNormal("Earth")) - 23.44)).toBeLessThan(0.005);
    });
    it("puts the Sun overhead up to 25.19 degrees of latitude during a Martian year", () => {
        let north = -Infinity,
            south = Infinity;
        // One sidereal orbit of Mars lasts 686.98 days (NASA Mars Fact Sheet).
        for (let day = 0; day <= 687; day++) {
            const latitude = computeStellarIllumination("Mars", tdb(day / 36525))!.subStellarLatitudeRadians / DEG;
            north = Math.max(north, latitude);
            south = Math.min(south, latitude);
        }
        expect(Math.abs(north - 25.19)).toBeLessThan(0.02);
        expect(Math.abs(south + 25.19)).toBeLessThan(0.02);
    });
    it("agrees with the newer NASA kernel between 1800 and 2050", () => {
        // From 1805 to 2050, every five years.
        for (let step = -39; step <= 10; step++) {
            const T = step * 0.05;
            const mars = computeBodyEphemeris("Mars", tdb(T))!;
            const pole = equatorialToEcliptic(marsNewerKernel.rightAscension(T), marsNewerKernel.declination(T));
            expect(separationDegrees(mars.spinAxis, pole)).toBeLessThan(0.004);
            const meridian = mars.primeMeridianRadians / DEG - marsNewerKernel.primeMeridian(T);
            expect(Math.abs(((((meridian + 180) % 360) + 360) % 360) - 180)).toBeLessThan(0.02);
        }
        // The constant terms of the series alone are not the pole: they are 1.56 degrees away from it.
        const constantTerms = equatorialToEcliptic(317.269202, 54.432516);
        expect(separationDegrees(computeBodyEphemeris("Mars", tdb(0))!.spinAxis, constantTerms)).toBeGreaterThan(1.5);
    });
    it("lets the pole of Phobos circle the pole of Mars at the inclination of its orbit", () => {
        // NASA NAIF kernel pck00010.tpc: the pole of Phobos moves by 1.79 sin M1 in right ascension and
        // -1.08 cos M1 in declination around 317.68 and 52.90 degrees, next to the pole of Mars.
        for (const T of [-1.5, -0.4, 0, 0.27, 0.5]) {
            const separation = separationDegrees(
                computeBodyEphemeris("Phobos", tdb(T))!.spinAxis,
                computeBodyEphemeris("Mars", tdb(T))!.spinAxis,
            );
            expect(Math.abs(separation - SolarSystemBodies.Phobos.orbit!.I)).toBeLessThan(0.05);
        }
    });
});

describe("rotation model with periodic terms", () => {
    const model = new RotationModel({
        alpha0: 10,
        alpha0DotT: 6,
        delta0: 20,
        delta0DotT: -12,
        W0: 30,
        Wdot: 2,
        periodicTerms: [
            { phase: 30, rate: 3600, alpha: 2, delta: 3, W: 5 },
            { phase: 0, rate: 0 },
        ],
    });
    it("adds sines to the right ascension and the prime meridian, and cosines to the declination", () => {
        const start = model.orientationAt(0);
        expect(start.poleRightAscensionDegrees).toBeCloseTo(10 + 2 * 0.5, 12);
        expect(start.poleDeclinationDegrees).toBeCloseTo(20 + 3 * Math.sqrt(3) * 0.5, 12);
        expect(start.primeMeridianDegrees).toBeCloseTo(30 + 5 * 0.5, 12);
        // One sixtieth of a Julian century later the argument has grown by 60 degrees, to 90 degrees.
        const days = 36525 / 60,
            later = model.orientationAt(days);
        expect(later.poleRightAscensionDegrees).toBeCloseTo(10 + 6 / 60 + 2, 10);
        expect(later.poleDeclinationDegrees).toBeCloseTo(20 - 12 / 60, 10);
        expect(later.primeMeridianDegrees).toBeCloseTo(30 + 2 * days + 5, 9);
    });
    it("stores frozen copies of the terms and rejects values that are not finite", () => {
        expect(model.periodicTerms).toHaveLength(2);
        expect(model.periodicTerms[1]).toEqual({ phase: 0, rate: 0, alpha: 0, delta: 0, W: 0 });
        expect(Object.isFrozen(model.periodicTerms)).toBe(true);
        expect(Object.isFrozen(model.periodicTerms[0])).toBe(true);
        expect(new RotationModel({ alpha0: 0, delta0: 90, W0: 0, Wdot: 1 }).periodicTerms).toHaveLength(0);
        const base = { alpha0: 0, delta0: 90, W0: 0, Wdot: 1 };
        expect(() => new RotationModel({ ...base, periodicTerms: [{ phase: NaN, rate: 0 }] })).toThrow(RangeError);
        expect(() => new RotationModel({ ...base, periodicTerms: [{ phase: 0, rate: 0, W: Infinity }] })).toThrow(
            RangeError,
        );
        expect(() => model.orientationAt(NaN)).toThrow(RangeError);
    });
    it("derives the obliquity from the pole at J2000, periodic terms included", () => {
        // The constant terms of the Moon are the pole of the ecliptic; the periodic terms tilt the axis.
        expect(SolarSystemBodies.Moon.rotationModel!.obliquity.getValue(Angle.Units.d)).toBeCloseTo(1.57, 2);
        expect(SolarSystemBodies.Earth.rotationModel!.obliquity.getValue(Angle.Units.d)).toBeCloseTo(
            RotationModel.EclipticObliquityJ2000,
            10,
        );
    });
});

/**
 * Pole right ascension, pole declination and prime-meridian angle (wrapped to 0..360) in degrees, at
 * 0, 9862.5 and -36525 days from J2000. They were computed from the text of the NASA NAIF kernels with the
 * formula of the kernels, independently of the catalogue: pck00011.tpc for every body, pck00010.tpc for
 * Mars, Phobos and Deimos, without the quadratic prime-meridian terms of the Moon, Phobos and Deimos.
 */
const kernelOrientations: Record<string, readonly (readonly [number, number, number])[]> = {
    Sun: [
        [286.13, 63.87, 84.176],
        [286.13, 63.87, 297.821],
        [286.13, 63.87, 38.966],
    ],
    Mercury: [
        [281.0103, 61.4155, 329.599949],
        [281.001443326, 61.414176899, 30.654405],
        [281.0431, 61.4204, 40.502792],
    ],
    Venus: [
        [272.76, 67.16, 160.2],
        [272.76, 67.16, 310.20021],
        [272.76, 67.16, 267.19542],
    ],
    Earth: [
        [0, 90, 190.147],
        [-0.173083162, 89.849598563, 10.858769],
        [0.641, 90.557, 190.248663],
    ],
    Moon: [
        [266.857733445, 65.641102748, 41.195264],
        [272.56171751, 67.767249595, 27.789742],
        [273.755792389, 66.284743496, 88.385079],
    ],
    Mars: [
        [317.68143, 52.8865, 176.63],
        [317.652780821, 52.870055749, 168.805039],
        [317.78753, 52.9474, 206.977953],
    ],
    Phobos: [
        [318.005894403, 53.961949635, 34.976002],
        [317.285170594, 53.940753493, 264.290939],
        [316.155431801, 53.403887081, 148.027005],
    ],
    Deimos: [
        [319.044565, 52.460466385, 77.449949],
        [314.196110358, 54.538298556, 170.60797],
        [316.572715348, 51.804443949, 61.472122],
    ],
    Jupiter: [
        [268.057204043, 64.495809953, 284.95],
        [268.057644557, 64.496658434, 306.25],
        [268.064162736, 64.494479249, 237.55],
    ],
    Io: [
        [267.956994934, 64.520579581, 200.474122],
        [268.073013526, 64.473060998, 110.174046],
        [268.123736675, 64.476506702, 326.294185],
    ],
    Europa: [
        [268.039806524, 64.961246022, 36.058733],
        [267.309643279, 64.827648504, 124.925771],
        [267.082703268, 64.276923551, 285.154128],
    ],
    Ganymede: [
        [268.506836873, 64.436151399, 43.786992],
        [268.058893835, 64.361098901, 221.599193],
        [268.001017296, 64.389161587, 353.616252],
    ],
    Callisto: [
        [268.219592373, 64.682095279, 259.961721],
        [268.179026614, 64.758029598, 244.689238],
        [268.921267128, 64.607837286, 55.950044],
    ],
    Saturn: [
        [40.589, 83.537, 38.9],
        [40.579279261, 83.535919918, 173.76242],
        [40.625, 83.541, 111.61484],
    ],
    Mimas: [
        [41.275122119, 85.048424972, 3.749588],
        [49.396429515, 82.349715849, 301.281231],
        [32.516499686, 82.303696589, 142.874543],
    ],
    Enceladus: [
        [40.66, 83.52, 6.32],
        [40.650279261, 83.518919918, 279.679805],
        [40.696, 83.524, 243.68711],
    ],
    Tethys: [
        [32.294194599, 82.975, 15.727402],
        [45.645963154, 84.451844215, 124.33459],
        [35.280227313, 82.621414235, 53.601821],
    ],
    Dione: [
        [40.66, 83.52, 357.6],
        [40.650279261, 83.518919918, 180.862905],
        [40.696, 83.524, 244.22331],
    ],
    Rhea: [
        [39.58811815, 83.211611814, 235.946773],
        [43.297456679, 83.433690443, 295.348135],
        [37.378233416, 83.484221223, 159.182273],
    ],
    Titan: [
        [39.4827, 83.4279, 186.5855],
        [39.4827, 83.4279, 12.01919],
        [39.4827, 83.4279, 322.50788],
    ],
    Iapetus: [
        [318.16, 75.03, 355.2],
        [317.093688912, 74.72136653, 110.802885],
        [322.109, 76.173, 206.31327],
    ],
    Uranus: [
        [257.311, -15.175, 203.81],
        [257.311, -15.175, 312.39476],
        [257.311, -15.175, 156.19952],
    ],
    Miranda: [
        [261.756477854, -15.962100289, 32.587004],
        [253.049253592, -14.642040525, 222.486182],
        [255.029597069, -11.545816122, 208.034753],
    ],
    Ariel: [
        [257.189607411, -14.943385475, 156.11921],
        [257.157463413, -15.004302633, 119.376638],
        [257.409518174, -14.820699217, 108.968576],
    ],
    Umbriel: [
        [257.266132533, -14.974924228, 108.065235],
        [257.225847054, -15.053133813, 163.526139],
        [257.570190267, -14.951091076, 314.422939],
    ],
    Titania: [
        [257.334724277, -14.83554249, 77.713717],
        [257.245467234, -14.884000914, 129.194939],
        [257.670816424, -14.943993656, 238.845622],
    ],
    Oberon: [
        [257.272865522, -15.130145578, 6.730716],
        [257.564443842, -15.186745913, 168.551926],
        [257.541044858, -14.984808683, 346.786891],
    ],
    Neptune: [
        [299.333738959, 42.950359022, 249.996008],
        [299.505256075, 42.96110108, 240.916237],
        [298.790360455, 43.163595161, 200.061167],
    ],
    Triton: [
        [298.450983409, 20.30236126, 297.017804],
        [304.391616125, 20.671952837, 224.051161],
        [278.132178755, 27.78905972, 330.653898],
    ],
};

/** Orbit normal of a satellite at a date, from two positions relative to its parent. */
function satelliteGeometry(name: string, days: number) {
    const at = (d: number) =>
        new Map(
            computeSolarSystemEphemeris(JulianDate.fromJulianDay(2451545 + d, "TDB")).map((body) => [body.name, body]),
        );
    const body = SolarSystemBodies[name],
        first = at(days),
        second = at(days + 0.01);
    const relative = (epoch: typeof first) => {
        const self = epoch.get(name)!.position,
            parent = epoch.get(body.parent!)!.position;
        return { x: self.x - parent.x, y: self.y - parent.y, z: self.z - parent.z };
    };
    const r0 = relative(first),
        r1 = relative(second);
    const h = { x: r0.y * r1.z - r0.z * r1.y, y: r0.z * r1.x - r0.x * r1.z, z: r0.x * r1.y - r0.y * r1.x },
        length = Math.hypot(h.x, h.y, h.z);
    /** A negative prime-meridian rate means the body turns backwards around its pole. */
    const spinVector = (of: string) => {
        const axis = first.get(of)!.spinAxis,
            sign = Math.sign(SolarSystemBodies[of].rotationModel!.Wdot);
        return { x: axis.x * sign, y: axis.y * sign, z: axis.z * sign };
    };
    return {
        orbitNormal: { x: h.x / length, y: h.y / length, z: h.z / length },
        spinAxis: first.get(name)!.spinAxis,
        spinVector: spinVector(name),
        parentSpinAxis: first.get(body.parent!)!.spinAxis,
        parentSpinVector: spinVector(body.parent!),
        towardParent: { x: -r0.x, y: -r0.y, z: -r0.z },
    };
}

describe("catalogue rotation models against the NASA kernels", () => {
    it("declares a rotation model for the 29 bodies of the kernels and no other", () => {
        expect(
            Object.values(SolarSystemBodies)
                .filter((body) => body.rotationModel)
                .map((body) => body.name)
                .sort(),
        ).toEqual(Object.keys(kernelOrientations).sort());
    });
    it.each(Object.keys(kernelOrientations))("reproduces the pole and the prime meridian of %s", (name) => {
        const model = SolarSystemBodies[name].rotationModel!;
        [0, 9862.5, -36525].forEach((days, i) => {
            const [rightAscension, declination, primeMeridian] = kernelOrientations[name][i];
            const orientation = model.orientationAt(days);
            expect(Math.abs(orientation.poleRightAscensionDegrees - rightAscension)).toBeLessThan(1e-8);
            expect(Math.abs(orientation.poleDeclinationDegrees - declination)).toBeLessThan(1e-8);
            const difference = orientation.primeMeridianDegrees - primeMeridian;
            expect(Math.abs(((((difference + 180) % 360) + 360) % 360) - 180)).toBeLessThan(2e-6);
        });
    });
    it("tilts the axis of the Moon as the NASA Moon Fact Sheet says", () => {
        // NASA Moon Fact Sheet, updated 11 January 2024: obliquity to orbit 6.68 degrees, inclination of the
        // orbit to the ecliptic 5.145 degrees. The axis is therefore 6.68 - 5.145 = 1.535 degrees from the pole
        // of the ecliptic. The short lunar position series makes the orbit normal wobble by a few tenths.
        // https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html
        const eclipticPole = { x: 0, y: 0, z: 1 };
        for (const days of [-70000, -36525, -10000, 0, 1700, 3400, 5100, 6800, 9862.5, 18000]) {
            const moon = satelliteGeometry("Moon", days);
            expect(Math.abs(separationDegrees(moon.spinAxis, eclipticPole) - 1.535)).toBeLessThan(0.05);
            expect(Math.abs(separationDegrees(moon.spinVector, moon.orbitNormal) - 6.68)).toBeLessThan(0.35);
        }
    });
    it("keeps the same face of the Moon toward the Earth", () => {
        for (const days of [-36525, 0, 1700, 5100, 9862.5]) {
            const moon = satelliteGeometry("Moon", days);
            const axes = computeBodyFixedAxes(
                SolarSystemBodies.Moon.rotationModel!,
                JulianDate.fromJulianDay(2451545 + days, "TDB"),
            );
            const earth = eclipticToBodyFixed(moon.towardParent, axes);
            const distance = Math.hypot(earth.x, earth.y, earth.z);
            // The Earth stays near the prime meridian and the equator of the Moon; libration moves it by a few degrees.
            expect(Math.abs(Math.atan2(earth.y, earth.x)) / DEG).toBeLessThan(9);
            expect(Math.abs(Math.asin(earth.z / distance)) / DEG).toBeLessThan(8);
        }
    });
    it("makes Triton revolve backwards, with its spin axis on its orbit normal", () => {
        // NASA Neptunian Satellite Fact Sheet: retrograde orbit, synchronous rotation.
        for (const days of [-70000, -36525, 0, 9862.5, 18000]) {
            const triton = satelliteGeometry("Triton", days);
            expect(separationDegrees(triton.orbitNormal, triton.parentSpinAxis)).toBeCloseTo(
                SolarSystemBodies.Triton.orbit!.I,
                2,
            );
            expect(separationDegrees(triton.spinVector, triton.orbitNormal)).toBeLessThan(1);
        }
    });
    it("makes the moons of Uranus revolve and spin the way Uranus spins", () => {
        // NASA kernel pck00011.tpc: negative prime-meridian rates for Uranus and for its five moons.
        // NASA Uranian Satellite Fact Sheet: synchronous rotation, no retrograde mark.
        // The orbits are counted from the pole about which Uranus spins, the opposite of its IAU north pole:
        // their inclination is the small angle of the JPL table (4.4 degrees for Miranda).
        for (const name of ["Miranda", "Ariel", "Umbriel", "Titania", "Oberon"]) {
            const moon = satelliteGeometry(name, 0),
                inclination = SolarSystemBodies[name].orbit!.I;
            expect(SolarSystemBodies[name].rotationModel!.Wdot).toBeLessThan(0);
            expect(Math.abs(separationDegrees(moon.orbitNormal, moon.parentSpinVector) - inclination)).toBeLessThan(
                0.01,
            );
            expect(separationDegrees(moon.spinVector, moon.orbitNormal)).toBeLessThan(1);
        }
    });
});

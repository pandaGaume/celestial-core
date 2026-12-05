import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Length } from "@spacexr/quantia";
import {
    JulianDate,
    RotationModel,
    SolarSystemBodies,
    computeBodyEphemeris,
    computeBodyFixedAxes,
    computeSolarSystemEphemeris,
    eclipticToBodyFixed,
    type CelestialCatalogue,
    type IOrbitalElements,
    type IVector3,
} from "../src";
import { satelliteOrbit } from "../src/satellite-elements";

const DEG = Math.PI / 180;
const J2000 = 2451545;
const dot = (a: IVector3, b: IVector3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: IVector3, b: IVector3): IVector3 => ({
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
});
const unit = (a: IVector3): IVector3 => {
    const length = Math.hypot(a.x, a.y, a.z);
    return { x: a.x / length, y: a.y / length, z: a.z / length };
};
const separationDegrees = (a: IVector3, b: IVector3) =>
    Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) / DEG;

/** Rotate equatorial J2000 components into ecliptic J2000. */
function equatorialToEcliptic(v: IVector3): IVector3 {
    const epsilon = RotationModel.EclipticObliquityJ2000 * DEG;
    return {
        x: v.x,
        y: v.y * Math.cos(epsilon) + v.z * Math.sin(epsilon),
        z: -v.y * Math.sin(epsilon) + v.z * Math.cos(epsilon),
    };
}

/**
 * Axes of the frame of a reference plane, in ecliptic J2000: the pole, the ascending node of the plane on the
 * J2000 equator (right ascension of the pole plus 90 degrees), and the axis 90 degrees further in the plane.
 */
function referenceFrame(rightAscension: number, declination: number) {
    const ra = rightAscension * DEG,
        dec = declination * DEG;
    const pole = equatorialToEcliptic({
        x: Math.cos(dec) * Math.cos(ra),
        y: Math.cos(dec) * Math.sin(ra),
        z: Math.sin(dec),
    });
    const node = equatorialToEcliptic({ x: -Math.sin(ra), y: Math.cos(ra), z: 0 });
    return { pole, node, quarter: cross(pole, node) };
}

/** Position of a satellite relative to its parent, metres, ecliptic J2000. */
function relativePosition(name: string, julianDay: number, catalogue: CelestialCatalogue = SolarSystemBodies) {
    const all = new Map(
        computeSolarSystemEphemeris(JulianDate.fromJulianDay(julianDay, "TDB"), { catalogue }).map((body) => [
            body.name,
            body,
        ]),
    );
    const self = all.get(name)!.position,
        parent = all.get(catalogue[name].parent!)!.position;
    return { x: self.x - parent.x, y: self.y - parent.y, z: self.z - parent.z };
}

/** Orbit normal, spin vector and place of the planet in the sky of a satellite, at a date. */
function satelliteGeometry(name: string, julianDay: number) {
    const position = relativePosition(name, julianDay),
        orbitNormal = unit(cross(position, relativePosition(name, julianDay + 0.01)));
    const rotation = SolarSystemBodies[name].rotationModel!,
        axes = computeBodyFixedAxes(rotation, JulianDate.fromJulianDay(julianDay, "TDB")),
        // A negative prime-meridian rate means the body turns backwards around its pole.
        sense = Math.sign(rotation.Wdot);
    const planet = eclipticToBodyFixed({ x: -position.x, y: -position.y, z: -position.z }, axes);
    return {
        position,
        orbitNormal,
        spinVector: { x: axes.z.x * sense, y: axes.z.y * sense, z: axes.z.z * sense },
        /** Longitude of the planet in the body-fixed frame of the satellite, degrees east of the prime meridian. */
        planetLongitude: Math.atan2(planet.y, planet.x) / DEG,
    };
}

/** The moons that carry orbital elements: every moon of the catalogue but the Moon, which has its own series. */
const moons = Object.values(SolarSystemBodies)
    .filter((body) => body.parent && body.orbit)
    .map((body) => body.name);

describe("row of the JPL table turned into linear elements", () => {
    const row = { a: 1000, e: 0.01, w: 40, M: 300, i: 2, node: 350, Papsis: 4, Pnode: 8 };
    it("sums the angles of the row and turns its periods into rates per Julian century", () => {
        const orbit = satelliteOrbit(row, { meanMotion: 10, periapsisSense: 1 });
        expect(orbit.a).toBe(1000);
        expect(orbit.e).toBe(0.01);
        expect(orbit.I).toBe(2);
        expect(orbit.Omega).toBe(350);
        expect(orbit.varpi).toBeCloseTo(30, 12);
        expect(orbit.L).toBeCloseTo(330, 12);
        // A direct orbit: the node goes backwards, one turn in 8 years.
        expect(orbit.OmegaDot).toBe(-4500);
        // The argument of periapsis gains one turn in 4 years, on top of the node.
        expect(orbit.varpiDot).toBe(-4500 + 9000);
        expect(orbit.LDot).toBe(365250);
        expect(orbit.aDot + orbit.eDot + orbit.IDot).toBe(0);
        expect(orbit.referencePole).toBeUndefined();
    });
    it("takes the sense of the periapsis from the caller, or leaves the precession out", () => {
        expect(satelliteOrbit(row, { meanMotion: 10, periapsisSense: -1 }).varpiDot).toBe(-4500 - 9000);
        // Left out: the argument of periapsis stays fixed, so the periapsis follows the node.
        expect(satelliteOrbit(row, { meanMotion: 10 }).varpiDot).toBe(-4500);
        expect(satelliteOrbit({ ...row, Papsis: 0 }, { meanMotion: 10, periapsisSense: 1 }).varpiDot).toBe(-4500);
        expect(satelliteOrbit({ ...row, Pnode: 0 }, { meanMotion: 10 }).OmegaDot).toBe(0);
    });
    it("turns the node forwards for a retrograde orbit and counts it twice in the mean longitude", () => {
        const orbit = satelliteOrbit({ ...row, i: 157 }, { meanMotion: 10 });
        expect(orbit.OmegaDot).toBe(4500);
        expect(orbit.LDot).toBe(365250 + 9000);
    });
    it("lets a sourced value replace a value of the row", () => {
        const orbit = satelliteOrbit(row, {
            meanMotion: 10,
            node: 100,
            nodeRate: -5000,
            periapsisRate: 700,
            meanLongitude: 12,
            referencePole: { rightAscension: 40, declination: 80 },
        });
        expect(orbit.Omega).toBe(100);
        expect(orbit.OmegaDot).toBe(-5000);
        expect(orbit.varpiDot).toBe(700);
        expect(orbit.L).toBe(12);
        // The longitude of periapsis stays the sum of the row.
        expect(orbit.varpi).toBeCloseTo(30, 12);
        expect(orbit.referencePole).toEqual({ rightAscension: 40, declination: 80 });
        expect(Object.isFrozen(orbit.referencePole)).toBe(true);
    });
});

describe("orbit counted from a reference plane given by its pole", () => {
    const pole = { rightAscension: 40.6, declination: 83.5 };
    const frame = referenceFrame(pole.rightAscension, pole.declination);
    /** A circular test orbit around Mars, with chosen inclination, node and mean longitude, all fixed in time. */
    function probe(I: number, Omega: number, L: number, overrides: Partial<IOrbitalElements> = {}): CelestialCatalogue {
        const orbit: IOrbitalElements = {
            ...SolarSystemBodies.Phobos.orbit!,
            e: 0,
            I,
            Omega,
            OmegaDot: 0,
            varpi: 0,
            varpiDot: 0,
            L,
            LDot: 0,
            referencePlane: "reference-pole",
            referencePole: pole,
            ...overrides,
        };
        return {
            Sun: SolarSystemBodies.Sun,
            Mars: SolarSystemBodies.Mars,
            Probe: { ...SolarSystemBodies.Phobos, name: "Probe", orbit },
        };
    }
    const direction = (catalogue: CelestialCatalogue) => unit(relativePosition("Probe", J2000 + 1234.5, catalogue));
    it("counts longitudes from the node of the plane on the J2000 equator, about the pole", () => {
        expect(separationDegrees(direction(probe(0, 0, 0)), frame.node)).toBeLessThan(1e-5);
        expect(separationDegrees(direction(probe(0, 0, 90)), frame.quarter)).toBeLessThan(1e-5);
        // With the node at longitude zero and an inclination of 90 degrees, a quarter of a turn leads to the pole.
        expect(separationDegrees(direction(probe(90, 0, 90)), frame.pole)).toBeLessThan(1e-5);
        // The orbit normal is tilted by the inclination, away from the node: sin i sin node, -sin i cos node, cos i.
        const tilted = probe(30, 70, 0),
            normal = unit(cross(direction(tilted), direction(probe(30, 70, 90))));
        expect(dot(normal, frame.pole)).toBeCloseTo(Math.cos(30 * DEG), 9);
        expect(dot(normal, frame.node)).toBeCloseTo(Math.sin(30 * DEG) * Math.sin(70 * DEG), 9);
        expect(dot(normal, frame.quarter)).toBeCloseTo(-Math.sin(30 * DEG) * Math.cos(70 * DEG), 9);
    });
    it("matches the parent equator when the pole is the pole of the parent at the date", () => {
        const mars = SolarSystemBodies.Mars.rotationModel!.orientationAt(1234.5);
        const fixed = probe(20, 50, 130, {
            referencePole: {
                rightAscension: mars.poleRightAscensionDegrees,
                declination: mars.poleDeclinationDegrees,
            },
        });
        const equatorial = probe(20, 50, 130, { referencePlane: "parent-equatorial", referencePole: undefined });
        expect(separationDegrees(direction(fixed), direction(equatorial))).toBeLessThan(1e-5);
    });
    it("refuses a missing pole and a pole that is not finite", () => {
        const jd = JulianDate.fromJulianDay(J2000, "TDB");
        expect(() =>
            computeBodyEphemeris("Probe", jd, { catalogue: probe(0, 0, 0, { referencePole: undefined }) }),
        ).toThrow(TypeError);
        expect(() =>
            computeBodyEphemeris("Probe", jd, {
                catalogue: probe(0, 0, 0, { referencePole: { rightAscension: Number.NaN, declination: 10 } }),
            }),
        ).toThrow(RangeError);
    });
});

describe("catalogue satellite orbits from the JPL table of mean elements", () => {
    it("gives elements in kilometres to the 19 moons other than the Moon", () => {
        expect(moons).toHaveLength(19);
        for (const name of moons) {
            const body = SolarSystemBodies[name];
            expect(body.positionModel).toBe("kepler");
            expect(body.orbit!.lengthUnit).toBe(Length.Units.Km);
            expect(body.orbit!.semiMajorAxis.getValue(Length.Units.Km)).toBe(body.orbit!.a);
        }
        expect(SolarSystemBodies.Moon.orbit).toBeUndefined();
    });
    it("defines the reference plane by its pole, and by the equator of Neptune for Triton", () => {
        for (const name of moons) {
            const orbit = SolarSystemBodies[name].orbit!;
            if (name === "Triton") {
                // The row of Triton is "with respect to the planet's equatorial plane".
                expect(orbit.referencePlane).toBe("parent-equatorial");
                expect(orbit.referencePole).toBeUndefined();
            } else {
                expect(orbit.referencePlane).toBe("reference-pole");
                expect(Object.isFrozen(orbit.referencePole)).toBe(true);
            }
        }
        // Laplace planes of the table: next to the equator of the planet for the inner moons, away from it
        // for Iapetus (the table gives a tilt of 14.8 degrees).
        const saturn = SolarSystemBodies.Saturn.rotationModel!;
        const poleOf = (name: string) => {
            const pole = SolarSystemBodies[name].orbit!.referencePole!;
            return referenceFrame(pole.rightAscension, pole.declination).pole;
        };
        const saturnPole = referenceFrame(saturn.alpha0, saturn.delta0).pole;
        expect(separationDegrees(poleOf("Rhea"), saturnPole)).toBeLessThan(0.05);
        expect(Math.abs(separationDegrees(poleOf("Titan"), saturnPole) - 0.6)).toBeLessThan(0.1);
        expect(Math.abs(separationDegrees(poleOf("Iapetus"), saturnPole) - 14.8)).toBeLessThan(0.1);
    });
    it("counts the moons of Uranus from the pole opposite the IAU north pole", () => {
        const uranus = SolarSystemBodies.Uranus.rotationModel!;
        for (const name of ["Miranda", "Ariel", "Umbriel", "Titania", "Oberon"]) {
            const orbit = SolarSystemBodies[name].orbit!;
            expect(orbit.referencePole!.rightAscension).toBeCloseTo(uranus.alpha0 - 180, 12);
            expect(orbit.referencePole!.declination).toBeCloseTo(-uranus.delta0, 12);
            // Direct orbits about that pole: the table gives 4.4 degrees for Miranda, not 175.6.
            expect(orbit.I).toBeLessThan(5);
        }
    });
    it("moves each moon at the rate of its synchronous rotation", () => {
        for (const name of moons) {
            const body = SolarSystemBodies[name],
                orbit = body.orbit!;
            // A retrograde orbit counts its node rate twice in the mean longitude: see satelliteOrbit.
            const meanMotion = (orbit.LDot - (orbit.I > 90 ? 2 * orbit.OmegaDot : 0)) / 36525;
            expect(meanMotion).toBeCloseTo(Math.abs(body.rotationModel!.Wdot), 9);
        }
    });
    it("turns the node backwards for the direct orbits and forwards for Triton", () => {
        for (const name of moons) {
            const orbit = SolarSystemBodies[name].orbit!;
            if (orbit.I > 90) expect(orbit.OmegaDot).toBeGreaterThan(0);
            else expect(orbit.OmegaDot).toBeLessThanOrEqual(0);
        }
        expect(SolarSystemBodies.Triton.orbit!.I).toBe(157.3);
    });
    it("places five moons of Saturn opposite their kernel prime meridian at J2000", () => {
        // For these rows the mean longitude of the table is contradicted by Horizons. A synchronous moon keeps
        // its prime meridian towards the planet, so the mean longitude is the longitude, in the reference plane,
        // of the direction opposite the prime meridian given by the constant terms of the kernel.
        for (const name of ["Tethys", "Dione", "Rhea", "Titan", "Iapetus"]) {
            const body = SolarSystemBodies[name],
                rotation = body.rotationModel!,
                pole = body.orbit!.referencePole!;
            const constantTerms = new RotationModel({
                alpha0: rotation.alpha0,
                delta0: rotation.delta0,
                W0: rotation.W0,
                Wdot: rotation.Wdot,
            });
            const axes = computeBodyFixedAxes(constantTerms, JulianDate.fromJulianDay(J2000, "TDB")),
                away = { x: -axes.x.x, y: -axes.x.y, z: -axes.x.z },
                frame = referenceFrame(pole.rightAscension, pole.declination);
            const longitude = (Math.atan2(dot(away, frame.quarter), dot(away, frame.node)) / DEG + 360) % 360;
            expect(Math.abs(longitude - body.orbit!.L)).toBeLessThan(0.01);
        }
    });
});

interface ISatelliteReference {
    name: string;
    centre: string;
    command: number;
    centreCode: number;
    ephemeris: string;
    states: { julianDate: number; kilometres: number[] }[];
}
const horizons = JSON.parse(readFileSync(new URL("./fixtures/horizons-satellites.json", import.meta.url), "utf8")) as {
    sourceTemplate: string;
    timeScale: string;
    bodies: ISatelliteReference[];
};

/**
 * Largest gap allowed between the catalogue and Horizons, on 1 January 1950, 1 January 2000 at noon and
 * 1 January 2026: direction of the moon seen from the planet (degrees), distance (fraction), and height of the
 * Horizons position above the modelled orbit plane (degrees).
 */
interface IHorizonsTolerance {
    direction: number;
    distance: number;
    plane: number;
}
const usualTolerance: IHorizonsTolerance = { direction: 3.2, distance: 0.005, plane: 0.4 };
const widerTolerances: Record<string, IHorizonsTolerance> = {
    // The mean longitude of Mimas swings by 45 degrees in 71 years (term S5 of the kernel); a precessing ellipse
    // does not follow it.
    Mimas: { direction: 55, distance: 0.025, plane: 0.4 },
    // The row puts Enceladus 6 degrees behind Horizons, and Triton 4 degrees ahead.
    Enceladus: { direction: 6, distance: 0.005, plane: 0.4 },
    Triton: { direction: 5.5, distance: 0.005, plane: 0.4 },
    // The periapsis of the row is 51 degrees from that of Horizons, with an eccentricity of 0.029.
    Titan: { direction: 5.5, distance: 0.03, plane: 0.4 },
    // The node of the row is 12 degrees from that of Horizons, with an inclination of 7.6 degrees.
    Iapetus: { direction: 5, distance: 0.01, plane: 1.6 },
};

describe("catalogue satellite positions against NASA Horizons", () => {
    it("holds a reference for each moon that carries elements", () => {
        expect(horizons.bodies.map((body) => body.name).sort()).toEqual([...moons].sort());
        expect(horizons.sourceTemplate.startsWith("https://ssd.jpl.nasa.gov/api/horizons.api")).toBe(true);
        expect(horizons.timeScale).toBe("TDB");
        for (const body of horizons.bodies) expect(body.centre).toBe(SolarSystemBodies[body.name].parent);
    });
    it.each(horizons.bodies)("follows $name around $centre", (body) => {
        const tolerance = widerTolerances[body.name] ?? usualTolerance;
        expect(body.states).toHaveLength(3);
        for (const state of body.states) {
            const model = relativePosition(body.name, state.julianDate),
                reference = {
                    x: state.kilometres[0] * 1000,
                    y: state.kilometres[1] * 1000,
                    z: state.kilometres[2] * 1000,
                };
            const modelDistance = Math.hypot(model.x, model.y, model.z),
                referenceDistance = Math.hypot(reference.x, reference.y, reference.z);
            expect(separationDegrees(model, reference)).toBeLessThan(tolerance.direction);
            expect(Math.abs(modelDistance / referenceDistance - 1)).toBeLessThan(tolerance.distance);
            const { orbitNormal } = satelliteGeometry(body.name, state.julianDate);
            expect(Math.abs(90 - separationDegrees(orbitNormal, reference))).toBeLessThan(tolerance.plane);
        }
    });
});

describe("spin axis of each moon against its orbit", () => {
    // From 1808 to 2049, inside the interval of the catalogue.
    const days = [-70000, -55000, -36525, -18262.5, -7000, 0, 2500, 5000, 9496.5, 14000, 18000];
    it.each(moons)("keeps the spin axis of %s next to the normal of its orbit", (name) => {
        // The kernel makes the pole of each moon follow the precession of its orbit; the table gives the orbit.
        // The two NASA sources agree within one degree, except for Iapetus, whose node in the table is
        // 12 degrees from that of Horizons.
        const limits: Record<string, number> = { Iapetus: 1.8 };
        for (const day of days) {
            const moon = satelliteGeometry(name, J2000 + day);
            expect(separationDegrees(moon.spinVector, moon.orbitNormal)).toBeLessThan(limits[name] ?? 1);
        }
    });
    it.each(moons)("keeps the prime meridian of %s towards its planet", (name) => {
        // Synchronous rotation: the planet stays near longitude zero in the sky of the moon. The eccentricity
        // moves it by up to 2e (3.3 degrees for Titan). Three moons are further off: Mimas because of its
        // swing of 45 degrees, Enceladus because the row and the kernel differ by 10 degrees in longitude,
        // Iapetus because the row and the kernel differ on its orbit plane.
        const limits: Record<string, number> = { Mimas: 60, Enceladus: 11, Iapetus: 5 };
        for (const day of days)
            expect(Math.abs(satelliteGeometry(name, J2000 + day).planetLongitude)).toBeLessThan(limits[name] ?? 3);
    });
});

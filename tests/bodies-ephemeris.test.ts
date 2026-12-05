import { afterEach, describe, expect, it, vi } from "vitest";
import {
    SolarSystemBodies,
    computeBodiesEphemeris,
    computeBodyEphemeris,
    computeBodyFixedAxes,
    computeSolarSystemEphemeris,
    JulianDate,
    RotationModel,
    type CelestialCatalogue,
    type IOrbitalElements,
} from "../src";

const j2000 = JulianDate.fromJulianDay(2451545, "TDB");

/**
 * A copy of an orbit that counts the readings of its eccentricity. The position of a body reads it a fixed
 * number of times per evaluation, so the count tells how many times the position was computed.
 */
function countingOrbit(orbit: IOrbitalElements): { orbit: IOrbitalElements; reads: () => number } {
    let reads = 0;
    const counted = Object.create(orbit, {
        e: {
            get: () => {
                reads++;
                return orbit.e;
            },
            enumerable: true,
        },
    }) as IOrbitalElements;
    return { orbit: counted, reads: () => reads };
}

/** The solar-system catalogue with counting orbits on Mars and Jupiter. */
function countingCatalogue() {
    const mars = countingOrbit(SolarSystemBodies.Mars.orbit!),
        jupiter = countingOrbit(SolarSystemBodies.Jupiter.orbit!);
    const catalogue: CelestialCatalogue = {
        ...SolarSystemBodies,
        Mars: { ...SolarSystemBodies.Mars, orbit: mars.orbit },
        Jupiter: { ...SolarSystemBodies.Jupiter, orbit: jupiter.orbit },
    };
    return { catalogue, marsReads: mars.reads, jupiterReads: jupiter.reads };
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("ephemeris of a list of bodies", () => {
    it("returns the states of the whole evaluation, in the order of the list", () => {
        const names = ["Triton", "Earth", "Phobos", "Moon", "Sun", "Titan", "Deimos", "Mars"];
        const instants = [
            JulianDate.fromJulianDay(2433282.5, "TDB"),
            j2000,
            JulianDate.fromJulianDay(2461041.5, "TDB"),
            new Date("2026-12-05T12:00:00Z"),
        ];
        for (const instant of instants) {
            const whole = new Map(computeSolarSystemEphemeris(instant).map((state) => [state.name, state]));
            const some = computeBodiesEphemeris(names, instant);
            expect(some.map((state) => state?.name)).toEqual(names);
            for (const state of some) expect(state).toEqual(whole.get(state!.name));
        }
    });
    it("gives heliocentric metres and the labels of the evaluation", () => {
        const [earth, sun] = computeBodiesEphemeris(["Earth", "Sun"], new Date("2026-06-21T00:00:00Z"));
        expect(sun!.position).toEqual({ x: 0, y: 0, z: 0 });
        const distance = Math.hypot(earth!.position.x, earth!.position.y, earth!.position.z);
        // The Earth is between 0.983 and 1.017 astronomical units from the Sun.
        expect(distance).toBeGreaterThan(0.983 * 149597870700);
        expect(distance).toBeLessThan(1.017 * 149597870700);
        expect(earth!.frame).toBe("heliocentric-ecliptic-j2000");
        expect(earth!.originName).toBe("Sun");
        expect(earth!.lengthUnit).toBe("m");
        expect(earth!.timeScale).toBe("UTC");
        expect(earth!.usedUtcApproximation).toBe(true);
    });
    it("keeps the place of an unknown or unresolved name, and accepts an empty list", () => {
        const states = computeBodiesEphemeris(["Mars", "unknown", "Ceres", "Deimos"], j2000);
        expect(states.map((state) => state?.name)).toEqual(["Mars", undefined, undefined, "Deimos"]);
        expect(computeBodiesEphemeris([], j2000)).toEqual([]);
    });
    it("returns the same object for a repeated name", () => {
        const [first, moon, second] = computeBodiesEphemeris(["Earth", "Moon", "Earth"], j2000);
        expect(second).toBe(first);
        expect(moon!.name).toBe("Moon");
    });
    it("agrees with the evaluation of one body", () => {
        for (const name of ["Mercury", "Moon", "Io", "Triton"])
            expect(computeBodiesEphemeris([name], j2000)[0]).toEqual(computeBodyEphemeris(name, j2000));
    });
    it("applies the date rules of the ephemeris", () => {
        const late = new Date("2100-01-01T00:00:00Z");
        expect(() => computeBodiesEphemeris(["Mars"], late)).toThrow(RangeError);
        expect(computeBodiesEphemeris(["Mars"], late, { allowExtrapolation: true })[0]!.extrapolated).toBe(true);
        expect(computeBodiesEphemeris(["Mars"], j2000)[0]!.extrapolated).toBe(false);
    });
    it("labels a custom origin", () => {
        const catalogue: CelestialCatalogue = { Primary: { ...SolarSystemBodies.Sun, name: "Primary" } };
        expect(() => computeBodiesEphemeris(["Primary"], j2000, { catalogue })).toThrow(/originName/);
        const [state] = computeBodiesEphemeris(["Primary"], j2000, { catalogue, originName: "Primary" });
        expect(state!.frame).toBe("origin-centred-ecliptic-j2000");
    });
});

describe("orientation of the bodies of a list", () => {
    it("carries the body-fixed axes of the rotation model, with Z on the spin axis", () => {
        const names = Object.keys(SolarSystemBodies);
        for (const instant of [j2000, JulianDate.fromJulianDay(2461041.5, "TDB")]) {
            const states = computeBodiesEphemeris(names, instant);
            let checked = 0;
            for (const state of states) {
                if (!state) continue;
                const axes = computeBodyFixedAxes(SolarSystemBodies[state.name].rotationModel!, instant);
                expect(state.bodyFixedAxes).toEqual(axes);
                expect(state.spinAxis).toEqual(axes.z);
                checked++;
            }
            expect(checked).toBe(29);
        }
    });
    it("gives a right-handed orthonormal frame whose X axis is at the prime meridian", () => {
        const dot = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
            a.x * b.x + a.y * b.y + a.z * b.z;
        for (const state of computeBodiesEphemeris(["Earth", "Mars", "Phobos", "Triton", "Uranus"], j2000)) {
            const { x, y, z } = state!.bodyFixedAxes;
            for (const axis of [x, y, z]) expect(dot(axis, axis)).toBeCloseTo(1, 12);
            expect(dot(x, y)).toBeCloseTo(0, 12);
            expect(dot(y, z)).toBeCloseTo(0, 12);
            expect(dot(z, x)).toBeCloseTo(0, 12);
            const cross = { x: x.y * y.z - x.z * y.y, y: x.z * y.x - x.x * y.z, z: x.x * y.y - x.y * y.x };
            expect(dot(cross, z)).toBeCloseTo(1, 12);
            // The node of the equator of the body on the J2000 equator, in ecliptic components:
            // the X axis is primeMeridianRadians east of it, about the spin axis.
            const orientation = SolarSystemBodies[state!.name].rotationModel!.orientationAt(0);
            const alpha = (orientation.poleRightAscensionDegrees * Math.PI) / 180,
                epsilon = (RotationModel.EclipticObliquityJ2000 * Math.PI) / 180;
            const node = {
                x: -Math.sin(alpha),
                y: Math.cos(alpha) * Math.cos(epsilon),
                z: -Math.cos(alpha) * Math.sin(epsilon),
            };
            const east = {
                x: z.y * node.z - z.z * node.y,
                y: z.z * node.x - z.x * node.z,
                z: z.x * node.y - z.y * node.x,
            };
            const angle = Math.atan2(dot(x, east), dot(x, node));
            const wrapped = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
            expect(Math.cos(wrapped - state!.primeMeridianRadians)).toBeCloseTo(1, 12);
        }
    });
});

describe("work shared between the bodies of a list", () => {
    it("computes the position of a planet once for the planet and its moons", () => {
        const alone = countingCatalogue();
        computeBodiesEphemeris(["Mars"], j2000, { catalogue: alone.catalogue });
        const oneEvaluation = alone.marsReads();
        expect(oneEvaluation).toBeGreaterThan(0);

        const shared = countingCatalogue();
        const states = computeBodiesEphemeris(["Phobos", "Deimos", "Mars", "Phobos"], j2000, {
            catalogue: shared.catalogue,
        });
        expect(states.every((state) => state !== undefined)).toBe(true);
        expect(shared.marsReads()).toBe(oneEvaluation);

        // Asking for each body in its own call repeats the position of the planet.
        const repeated = countingCatalogue();
        for (const name of ["Phobos", "Deimos", "Mars"])
            computeBodyEphemeris(name, j2000, { catalogue: repeated.catalogue });
        expect(repeated.marsReads()).toBe(3 * oneEvaluation);
    });
    it("leaves alone the bodies that the list does not need", () => {
        const some = countingCatalogue();
        computeBodiesEphemeris(["Phobos", "Deimos", "Mars"], j2000, { catalogue: some.catalogue });
        expect(some.jupiterReads()).toBe(0);
        computeBodyEphemeris("Mars", j2000, { catalogue: some.catalogue });
        expect(some.jupiterReads()).toBe(0);

        const whole = countingCatalogue();
        computeSolarSystemEphemeris(j2000, { catalogue: whole.catalogue });
        expect(whole.jupiterReads()).toBeGreaterThan(0);
    });
    it("does not report an error of an entry outside the list", () => {
        const catalogue: CelestialCatalogue = {
            ...SolarSystemBodies,
            Broken: { ...SolarSystemBodies.Mars, name: "Other" },
        };
        expect(() => computeSolarSystemEphemeris(j2000, { catalogue })).toThrow(/Catalogue key/);
        expect(computeBodiesEphemeris(["Mars"], j2000, { catalogue })[0]!.name).toBe("Mars");
        expect(() => computeBodiesEphemeris(["Mars", "Broken"], j2000, { catalogue })).toThrow(/Catalogue key/);
    });
    it("evaluates each rotation model once", () => {
        const evaluations = vi.spyOn(RotationModel.prototype, "orientationAt");
        // Neptune serves its own state and the plane of the orbit of Triton, counted from its equator.
        computeBodiesEphemeris(["Neptune", "Triton", "Neptune"], j2000);
        expect(evaluations).toHaveBeenCalledTimes(2);
        evaluations.mockClear();
        // Triton alone still needs the equator of Neptune.
        computeBodiesEphemeris(["Triton"], j2000);
        expect(evaluations).toHaveBeenCalledTimes(2);
        evaluations.mockClear();
        // The orbits of Phobos and Deimos are counted from a fixed pole: the rotation of Mars is not needed.
        computeBodiesEphemeris(["Phobos", "Deimos"], j2000);
        expect(evaluations).toHaveBeenCalledTimes(2);
        evaluations.mockClear();
        computeBodiesEphemeris(["Earth", "Moon", "Earth"], j2000);
        expect(evaluations).toHaveBeenCalledTimes(2);
        evaluations.mockClear();
        // One evaluation per rotating body for the whole catalogue.
        computeSolarSystemEphemeris(j2000);
        expect(evaluations).toHaveBeenCalledTimes(29);
    });
});

import { describe, expect, it } from "vitest";
import { Ellipsoid } from "@spacexr/geodesy";
import { Acceleration, Length } from "@spacexr/quantia";
import {
    SolarSystemBodies,
    computeSolarSystemEphemeris,
    computeBodyEphemeris,
    JulianDate,
    RotationModel,
    MoonKnownPlaces,
    type CelestialCatalogue,
} from "../src";
describe("catalogue and geometric ephemerides", () => {
    it("normalizes every inherited descriptor without dropping entries", () => {
        expect(Object.keys(SolarSystemBodies)).toHaveLength(31);
        expect(SolarSystemBodies.Earth.ellipsoid).toBe(Ellipsoid.WGS84);
        expect(SolarSystemBodies.Mars.meanRadius.getValue(Length.Units.m)).toBe(3389500);
        expect(SolarSystemBodies.Mars.gravity).toBeInstanceOf(Acceleration);
        expect(SolarSystemBodies.Mars.orbit?.lengthUnit).toBe(Length.Units.Au);
        expect(SolarSystemBodies.Phobos.orbit?.lengthUnit).toBe(Length.Units.Km);
        expect(Object.isFrozen(SolarSystemBodies.Mars)).toBe(true);
        expect(MoonKnownPlaces.ApolloLandingSites.Apollo11.latitude).toBe(0.67416);
    });
    it("returns finite metre positions, unit axes and wrapped angles", () => {
        const states = computeSolarSystemEphemeris(JulianDate.fromJulianDay(2451545, "TDB"));
        expect(states.length).toBeGreaterThan(25);
        for (const state of states) {
            expect(Object.values(state.position).every(Number.isFinite)).toBe(true);
            expect(Math.hypot(state.spinAxis.x, state.spinAxis.y, state.spinAxis.z)).toBeCloseTo(1, 12);
            expect(state.primeMeridianRadians).toBeGreaterThanOrEqual(0);
            expect(state.primeMeridianRadians).toBeLessThan(2 * Math.PI);
            expect(state.timeScale).toBe("TDB");
            expect(state.lengthUnit).toBe("m");
        }
        const earth = states.find((s) => s.name === "Earth")!,
            moon = states.find((s) => s.name === "Moon")!;
        expect(Math.hypot(earth.position.x, earth.position.y, earth.position.z)).toBeGreaterThan(1.4e11);
        const distance = Math.hypot(
            moon.position.x - earth.position.x,
            moon.position.y - earth.position.y,
            moon.position.z - earth.position.z,
        );
        expect(distance).toBeGreaterThan(3.5e8);
        expect(distance).toBeLessThan(4.1e8);
        expect(states.some((s) => s.name === "Ceres" || s.name === "Vesta")).toBe(false);
    });
    it("labels UTC approximation and refuses silent extrapolation", () => {
        expect(computeBodyEphemeris("Mars", new Date("2026-01-01T00:00:00Z"))?.timeScale).toBe("UTC");
        expect(() => computeSolarSystemEphemeris(new Date("2100-01-01T00:00:00Z"))).toThrow(RangeError);
        expect(
            computeSolarSystemEphemeris(new Date("2100-01-01T00:00:00Z"), { allowExtrapolation: true }).length,
        ).toBeGreaterThan(0);
        expect(computeBodyEphemeris("unknown", new Date("2026-01-01T00:00:00Z"))).toBeUndefined();
    });
    it("resolves parents independently of insertion order", () => {
        const jd = JulianDate.fromJulianDay(2451545, "TDB");
        const reference = computeSolarSystemEphemeris(jd);
        const reverse = Object.fromEntries(Object.entries(SolarSystemBodies).reverse());
        expect(
            computeSolarSystemEphemeris(jd, { catalogue: reverse }).find((s) => s.name === "Phobos")?.position,
        ).toEqual(reference.find((s) => s.name === "Phobos")?.position);
    });
    it("rejects cyclic parents instead of hanging or returning origin positions", () => {
        const rotationModel = new RotationModel({ alpha0: 0, delta0: 90, W0: 0, Wdot: 1 });
        const catalogue: CelestialCatalogue = {
            A: { ...SolarSystemBodies.Mars, name: "A", parent: "B", rotationModel },
            B: { ...SolarSystemBodies.Mars, name: "B", parent: "A", rotationModel },
        };
        expect(() => computeSolarSystemEphemeris(JulianDate.fromJulianDay(2451545, "TDB"), { catalogue })).toThrow(
            /Cyclic/,
        );
    });
});

it("declares a custom coordinate origin instead of labelling it heliocentric", () => {
    const catalogue: CelestialCatalogue = { Primary: { ...SolarSystemBodies.Sun, name: "Primary" } };
    const jd = JulianDate.fromJulianDay(2451545, "TDB");
    expect(() => computeSolarSystemEphemeris(jd, { catalogue })).toThrow(/originName/);
    const state = computeSolarSystemEphemeris(jd, { catalogue, originName: "Primary" })[0]!;
    expect(state.originName).toBe("Primary");
    expect(state.frame).toBe("origin-centred-ecliptic-j2000");
});

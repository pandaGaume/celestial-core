import { describe, expect, it } from "vitest";
import { Angle, Length, Temperature } from "@spacexr/quantia";
import {
    CelestialTracker,
    EarthObserver,
    JulianDate,
    StellarDisplayColor,
    SpectralClass,
    QuantityBounds,
    SolarSystemBodies,
    computeBodyEphemeris,
    type CelestialCatalogue,
} from "../src";
describe("physical API contracts", () => {
    it("reports polar no-crossing states without invalid dates", () => {
        const summer = CelestialTracker.GetSunTimes(new Date("2026-06-21T00:00:00Z"), 90, 0);
        const winter = CelestialTracker.GetSunTimes(new Date("2026-12-21T00:00:00Z"), 90, 0);
        expect(summer.events[0].status).toBe("above");
        expect(winter.events[0].status).toBe("below");
        for (const event of [...summer.events, ...winter.events]) {
            expect(event.rise).toBeUndefined();
            expect(event.set).toBeUndefined();
        }
        const equator = CelestialTracker.GetSunTimes(new Date("2026-03-20T00:00:00Z"), 0, 0);
        expect(equator.events[0].status).toBe("crosses");
        expect(Number.isFinite(equator.events[0].rise!.valueOf())).toBe(true);
    });
    it("uses metre distances and Quantia direction getters consistently", () => {
        const moon = EarthObserver.moonPosition(
            new Date("2026-01-01T00:00:00Z"),
            new Angle(0, Angle.Units.d),
            new Angle(0, Angle.Units.d),
        );
        expect(moon.distanceMetres).toBeGreaterThan(3e8);
        expect(moon.distance?.getValue(Length.Units.m)).toBe(moon.distanceMetres);
        expect(moon.azimuth.getValue(Angle.Units.r)).toBe(moon.azimuthRadians);
        const events = CelestialTracker.GetMoonTimes(new Date("2026-01-01T00:00:00Z"), 0, 0);
        expect(events.status).toBe("crosses");
        expect(events.rise?.getUTCDate()).toBe(1);
        expect(events.set?.getUTCDate()).toBe(1);
    });
    it("requires a scale for a raw Julian day and preserves the Unix epoch", () => {
        expect(JulianDate.fromUtcDate(new Date(0)).value).toBe(2440587.5);
        expect(() => JulianDate.utcJulianDayToDate(1e99)).toThrow(RangeError);
        expect(() => JulianDate.fromJulianDay(2451545, undefined as unknown as "TDB")).toThrow(TypeError);
    });
    it("treats absent bounds and absent display data as absence, not zero", () => {
        const bounds = new QuantityBounds(new Length(1, Length.Units.m));
        expect(bounds.max).toBeUndefined();
        expect("delta" in bounds).toBe(false);
        expect(SpectralClass.HarvardClassificationIndex.G.name).toBe("G");
        expect(() => StellarDisplayColor.lookupRgb("sd", 5778)).toThrow(RangeError);
        expect(
            () =>
                new QuantityBounds(
                    new Temperature(300, Temperature.Units.k),
                    new Temperature(200, Temperature.Units.k),
                ),
        ).toThrow(RangeError);
    });
    it("uses Earth-centre and lunar offsets to reconstruct the barycentre fit", () => {
        const jd = JulianDate.fromJulianDay(2451545, "TDB");
        const earth = computeBodyEphemeris("Earth", jd)!,
            moon = computeBodyEphemeris("Moon", jd)!;
        const catalogue: CelestialCatalogue = {
            Fit: {
                ...SolarSystemBodies.Earth,
                name: "Fit",
                positionModel: "kepler",
                orbit: { ...SolarSystemBodies.Earth.orbit!, referenceCentre: "body-centre" },
            },
        };
        const fit = computeBodyEphemeris("Fit", jd, { catalogue })!,
            f = 4902.800118 / (398600.435507 + 4902.800118);
        for (const axis of ["x", "y", "z"] as const)
            expect(
                Math.abs(earth.position[axis] + f * (moon.position[axis] - earth.position[axis]) - fit.position[axis]),
            ).toBeLessThan(0.0001);
        expect(
            Math.hypot(
                earth.position.x - fit.position.x,
                earth.position.y - fit.position.y,
                earth.position.z - fit.position.z,
            ),
        ).toBeGreaterThan(4e6);
        expect(earth.usedUtcApproximation).toBe(false);
        expect(earth.extrapolated).toBe(false);
    });
});

import { describe, expect, it } from "vitest";
import { Angle, Temperature } from "@spacexr/quantia";
import { MorganKeenanClass, SpectralClass, StellarDisplayColor, CelestialTracker, EarthObserver } from "../src";
describe("spectral classification and empirical display colours", () => {
    it.each(["G2V", "B0Ia+", "M5.5III", "F0IV", "A9II", "O0I", "K3"])("round-trips %s", (name) =>
        expect(MorganKeenanClass.Parse(name)?.fullName).toBe(name),
    );
    it.each(["G2x5V", "G10V", "X2V", "G2Vextra"])("rejects %s", (name) =>
        expect(MorganKeenanClass.Parse(name)).toBeUndefined(),
    );
    it("uses the Quantia input unit when classifying temperature", () => {
        expect(SpectralClass.ClassFromTemperature(new Temperature(5504.85, Temperature.Units.c))?.name).toBe("G");
        expect(SpectralClass.ClassFromTemperature(5778)?.name).toBe("G");
    });
    it("keeps lookup independent of call order and caller mutation", () => {
        const before = StellarDisplayColor.lookupRgb("V", 5778);
        StellarDisplayColor.lookupRgb("V", 15000);
        StellarDisplayColor.lookupRgb("V", 3000);
        expect(StellarDisplayColor.lookupRgb("V", 5778)).toEqual(before);
        before.r = -999;
        expect(StellarDisplayColor.lookupRgb("V", 5778).r).toBeGreaterThan(0);
        expect(StellarDisplayColor.lookupRgb("V", new Temperature(5504.85, Temperature.Units.c))).toEqual(
            StellarDisplayColor.lookupRgb("V", 5778),
        );
    });
});
describe("Earth observer conventions", () => {
    it("keeps the lunar illumination fraction in its physical range", () => {
        let minimum = 1,
            maximum = 0;
        for (let day = 0; day < 60; day++) {
            const state = CelestialTracker.GetMoonIllumination(new Date(Date.UTC(2026, 0, 1 + day)));
            expect(state.fraction).toBeGreaterThanOrEqual(0);
            expect(state.fraction).toBeLessThanOrEqual(1);
            minimum = Math.min(minimum, state.fraction);
            maximum = Math.max(maximum, state.fraction);
        }
        expect(minimum).toBeLessThan(0.01);
        expect(maximum).toBeGreaterThan(0.99);
    });
    it("accepts explicit geographic angles at the observer boundary", () => {
        const position = EarthObserver.sunPosition(
            new Date("2026-03-20T12:00:00Z"),
            new Angle(0, Angle.Units.d),
            new Angle(0, Angle.Units.d),
        );
        expect(position.altitudeRadians).toBeGreaterThan(1.4);
        expect(() =>
            EarthObserver.sunPosition(new Date(), new Angle(100, Angle.Units.d), new Angle(0, Angle.Units.d)),
        ).toThrow(RangeError);
    });
});

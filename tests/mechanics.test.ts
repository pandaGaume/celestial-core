import { describe, expect, it } from "vitest";
import { Angle, AngularVelocity, Length, Timespan } from "@spacexr/quantia";
import {
    solveKepler,
    solveKeplerRadians,
    KeplerOrbit,
    JulianDate,
    RotationModel,
    apparentAngularRadius,
    relativeIrradiance,
} from "../src";
describe("Kepler equations and Quantia boundaries", () => {
    for (const e of [0, 0.1, 0.8, 0.99, 0.999999])
        for (const M of [-3, -0.00001, 0, 0.00001, 2.4]) {
            it("solves an independent residual, e=" + e + ", M=" + M, () => {
                const E = solveKeplerRadians(M, e);
                expect(Math.abs(E - e * Math.sin(E) - M)).toBeLessThan(2e-12);
            });
        }
    it("normalizes full turns and rejects unsupported or unconverged solves", () => {
        expect(solveKeplerRadians(2 * Math.PI, 0.5)).toBeCloseTo(0, 12);
        for (const e of [-1, 1, Infinity]) expect(() => solveKeplerRadians(1, e)).toThrow(RangeError);
        expect(() => solveKeplerRadians(2, 0.9, 1e-20, 1)).toThrow(RangeError);
        expect(solveKepler(new Angle(180, Angle.Units.d), 0).getValue(Angle.Units.d)).toBeCloseTo(-180, 10);
    });
    it("computes elliptical geometry and angular rather than linear velocity", () => {
        const axis = new Length(10, Length.Units.Km);
        const orbit = new KeplerOrbit({
            semiMajorAxis: axis,
            period: new Timespan(2, Timespan.Units.Hour),
            eccentricity: 0.6,
        });
        axis.value = 99;
        expect(orbit.semiMajorAxis.value).toBe(10);
        expect(orbit.semiMinorAxis.getValue(Length.Units.Km)).toBeCloseTo(8, 10);
        expect(orbit.periapsis.value).toBeCloseTo(4, 10);
        expect(orbit.apoapsis.value).toBeCloseTo(16, 10);
        expect(orbit.inclination).toBeInstanceOf(Angle);
        expect(orbit.meanAngularSpeed).toBeInstanceOf(AngularVelocity);
        expect(orbit.meanAngularSpeed.getValue(AngularVelocity.Units.radps)).toBeCloseTo((2 * Math.PI) / 7200, 14);
        expect(orbit.getEccentricAnomaly(new Angle(0, Angle.Units.r))).toBeInstanceOf(Angle);
        expect(
            () => new KeplerOrbit({ semiMajorAxis: new Length(1), period: new Timespan(1, Timespan.Units.s) }),
        ).toThrow(TypeError);
    });
});
describe("time scales, spin and solar geometry", () => {
    it("round-trips UTC and labels dynamical dates without fabricating conversions", () => {
        const date = new Date("2000-01-01T12:00:00Z"),
            jd = JulianDate.fromUtcDate(date);
        expect(jd.value).toBe(2451545);
        expect(jd.timeScale).toBe("UTC");
        expect(jd.toUtcDate().valueOf()).toBe(date.valueOf());
        expect(JulianDate.fromJulianDay(2451546, "TDB").durationSinceJ2000().getValue(Timespan.Units.s)).toBe(86400);
        expect(() => JulianDate.fromJulianDay(2451545, "TDB").toUtcDate()).toThrow(TypeError);
        expect(() => JulianDate.fromUtcDate(new Date(NaN))).toThrow(RangeError);
    });
    it("keeps retrograde speed signed and period positive", () => {
        const spin = new RotationModel({ alpha0: 0, delta0: 90, W0: 0, Wdot: -360 });
        expect(spin.period.getValue(Timespan.Units.s)).toBe(86400);
        expect(spin.meanAngularSpeed.getValue(AngularVelocity.Units.degps)).toBeCloseTo(-360 / 86400, 14);
        expect(() => new RotationModel({ alpha0: 0, delta0: 90, W0: 0, Wdot: 0 }).period).toThrow(RangeError);
    });
    it("derives angular size and irradiance from geometry", () => {
        const radius = new Length(695700, Length.Units.Km);
        const earth = apparentAngularRadius(radius, new Length(1, Length.Units.Au));
        const mars = apparentAngularRadius(radius, new Length(1.52, Length.Units.Au));
        expect(earth.getValue(Angle.Units.d) * 2).toBeGreaterThan(0.5);
        expect(mars.value).toBeLessThan(earth.value);
        expect(relativeIrradiance(new Length(2, Length.Units.Au))).toBe(0.25);
        expect(() => apparentAngularRadius(radius, new Length(1, Length.Units.Km))).toThrow(RangeError);
    });
});

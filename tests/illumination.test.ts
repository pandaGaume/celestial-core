import { afterEach, describe, expect, it, vi } from "vitest";
import { Angle, Length, Temperature } from "@spacexr/quantia";
import {
    EarthObserver,
    JulianDate,
    NominalSun,
    RotationModel,
    SolarSystemBodies,
    apparentAngularRadius,
    blackbodyBandIrradiances,
    blackbodyLuminosity,
    computeBodyEphemeris,
    computeBodyFixedAxes,
    computeSolarSystemEphemeris,
    computeStellarIllumination,
    createSpectralBands,
    createStarDescriptor,
    eclipticToBodyFixed,
    relativeIrradiance,
    type CelestialCatalogue,
    type ICelestialBodyDescriptor,
    type IOrbitalElements,
    type IVector3,
} from "../src";

const j2000 = JulianDate.fromJulianDay(2451545, "TDB");
const degrees = (radians: number) => (radians * 180) / Math.PI;
const norm = (v: IVector3) => Math.hypot(v.x, v.y, v.z);
const dot = (a: IVector3, b: IVector3) => a.x * b.x + a.y * b.y + a.z * b.z;

/** A star at the origin and a planet held at (1 AU, 0, 0) in ecliptic J2000, so the star is along -X. */
function syntheticSystem(rotationModel: RotationModel): CelestialCatalogue {
    const planet: ICelestialBodyDescriptor = {
        ...SolarSystemBodies.Mars,
        name: "Planet",
        rotationModel,
        orbit: {
            a: 1,
            aDot: 0,
            e: 0,
            eDot: 0,
            I: 0,
            IDot: 0,
            L: 0,
            LDot: 0,
            varpi: 0,
            varpiDot: 0,
            Omega: 0,
            OmegaDot: 0,
            lengthUnit: Length.Units.Au,
            semiMajorAxis: new Length(1, Length.Units.Au),
            referenceCentre: "body-centre",
            referencePlane: "ecliptic-j2000",
        },
    };
    return { Primary: { ...SolarSystemBodies.Sun, name: "Primary" }, Planet: planet };
}

describe("what a body receives from its star at a date", () => {
    it("returns the irradiance per band, the direction and the apparent radius, with consistent geometry", () => {
        const mars = computeStellarIllumination("Mars", j2000)!;
        const state = computeBodyEphemeris("Mars", j2000)!;
        const distance = norm(state.position);
        expect(mars.bodyName).toBe("Mars");
        expect(mars.starName).toBe("Sun");
        expect(mars.distanceMetres).toBeCloseTo(distance, 3);
        expect(mars.distance.getValue(Length.Units.m)).toBe(mars.distanceMetres);
        expect(mars.directionEclipticJ2000.x).toBeCloseTo(-state.position.x / distance, 12);
        expect(mars.directionEclipticJ2000.y).toBeCloseTo(-state.position.y / distance, 12);
        expect(mars.directionEclipticJ2000.z).toBeCloseTo(-state.position.z / distance, 12);
        expect(norm(mars.directionEclipticJ2000)).toBeCloseTo(1, 12);
        expect(norm(mars.directionBodyFixed)).toBeCloseTo(1, 12);
        expect(mars.angularRadiusRadians).toBe(
            apparentAngularRadius(NominalSun.radius, mars.distance).getValue(Angle.Units.r),
        );
        expect(mars.angularRadius.getValue(Angle.Units.r)).toBe(mars.angularRadiusRadians);
        expect(mars.bands).toHaveLength(24);
        expect(mars.spectralIrradiance).toEqual(
            blackbodyBandIrradiances(mars.bands, NominalSun.effectiveTemperature, NominalSun.radius, mars.distance),
        );
        expect(mars.spectralIrradianceUnit).toBe("W/m2/nm");
        expect(mars.bodyFrame).toBe("body-fixed-iau");
        expect(mars.julianDate).toBe(2451545);
        expect(mars.timeScale).toBe("TDB");
        expect(mars.usedUtcApproximation).toBe(false);
        expect(mars.extrapolated).toBe(false);
        expect(Object.isFrozen(mars)).toBe(true);
        expect(Object.isFrozen(mars.spectralIrradiance)).toBe(true);
    });
    it("scales the irradiance with the inverse square of the distance to the star", () => {
        const mars = computeStellarIllumination("Mars", j2000)!;
        const atOneAu = blackbodyBandIrradiances(
            mars.bands,
            NominalSun.effectiveTemperature,
            NominalSun.radius,
            new Length(1, Length.Units.Au),
        );
        const factor = relativeIrradiance(mars.distance);
        expect(factor).toBeLessThan(0.6);
        mars.spectralIrradiance.forEach((value, i) => expect(value / atOneAu[i]).toBeCloseTo(factor, 12));
    });
    it("builds a right-handed body-fixed frame whose Z axis is the spin axis of the ephemeris", () => {
        for (const name of ["Earth", "Mars", "Venus", "Uranus", "Triton"]) {
            const axes = computeBodyFixedAxes(SolarSystemBodies[name].rotationModel!, j2000);
            const state = computeBodyEphemeris(name, j2000)!;
            for (const axis of ["x", "y", "z"] as const) {
                expect(norm(axes[axis])).toBeCloseTo(1, 12);
                expect(axes.z[axis]).toBeCloseTo(state.spinAxis[axis], 12);
            }
            expect(dot(axes.x, axes.y)).toBeCloseTo(0, 12);
            expect(dot(axes.x, axes.z)).toBeCloseTo(0, 12);
            // Z = X x Y.
            expect(axes.x.y * axes.y.z - axes.x.z * axes.y.y).toBeCloseTo(axes.z.x, 12);
            expect(axes.x.z * axes.y.x - axes.x.x * axes.y.z).toBeCloseTo(axes.z.y, 12);
            expect(axes.x.x * axes.y.y - axes.x.y * axes.y.x).toBeCloseTo(axes.z.z, 12);
            expect(eclipticToBodyFixed(axes.x, axes).x).toBeCloseTo(1, 12);
        }
    });
    it("places X on the prime meridian and Y at 90 degrees east, in an analytic case", () => {
        const options = (W0: number, Wdot = 0, delta0 = 90, alpha0 = 0) => ({
            catalogue: syntheticSystem(new RotationModel({ alpha0, delta0, W0, Wdot })),
            originName: "Primary",
        });
        // Pole on the J2000 equatorial pole: the node is +Y, and the prime meridian is W east of it.
        const facing = computeStellarIllumination("Planet", j2000, options(90))!;
        expect(facing.directionBodyFixed.x).toBeCloseTo(1, 12);
        expect(facing.subStellarLatitudeRadians).toBeCloseTo(0, 12);
        expect(facing.subStellarLongitudeRadians).toBeCloseTo(0, 12);
        expect(facing.starName).toBe("Primary");
        const east = computeStellarIllumination("Planet", j2000, options(0))!;
        expect(east.directionBodyFixed.y).toBeCloseTo(1, 12);
        expect(degrees(east.subStellarLongitudeRadians)).toBeCloseTo(90, 9);
        // A prograde body turns eastward, so the star moves westward: a quarter turn later it is at 90 degrees west.
        const later = JulianDate.fromJulianDay(2451545.25, "TDB");
        const west = computeStellarIllumination("Planet", later, options(90, 360))!;
        expect(degrees(west.subStellarLongitudeRadians)).toBeCloseTo(-90, 6);
        // Pole pointing at the star: the star is over the north pole.
        const polar = computeStellarIllumination("Planet", j2000, options(0, 0, 0, 180))!;
        expect(polar.directionBodyFixed.z).toBeCloseTo(1, 12);
        expect(degrees(polar.subStellarLatitudeRadians)).toBeCloseTo(90, 5);
    });
    it("agrees with the independent Earth observer model on where the Sun is overhead", () => {
        for (const iso of [
            "2026-03-20T12:00:00Z",
            "2026-06-21T12:00:00Z",
            "2026-09-23T18:00:00Z",
            "2026-12-21T06:00:00Z",
            "2001-02-03T04:05:06Z",
        ]) {
            const date = new Date(iso);
            const earth = computeStellarIllumination("Earth", date)!;
            expect(earth.usedUtcApproximation).toBe(true);
            const overhead = EarthObserver.sunPosition(
                date,
                new Angle(earth.subStellarLatitudeRadians, Angle.Units.r),
                new Angle(earth.subStellarLongitudeRadians, Angle.Units.r),
            );
            // The two models are independent and approximate; they agree within one degree.
            expect(degrees(overhead.altitudeRadians)).toBeGreaterThan(89);
        }
    });
    it("follows the seasons and the daily rotation of the Earth", () => {
        const latitude = (iso: string) =>
            degrees(computeStellarIllumination("Earth", new Date(iso))!.subStellarLatitudeRadians);
        // Obliquity of the ecliptic, the constant already used by the rotation model.
        expect(latitude("2026-06-21T12:00:00Z")).toBeCloseTo(RotationModel.EclipticObliquityJ2000, 1);
        expect(latitude("2026-12-21T12:00:00Z")).toBeCloseTo(-RotationModel.EclipticObliquityJ2000, 1);
        expect(Math.abs(latitude("2026-03-20T12:00:00Z"))).toBeLessThan(0.2);
        const longitude = (iso: string) =>
            degrees(computeStellarIllumination("Earth", new Date(iso))!.subStellarLongitudeRadians);
        expect(longitude("2026-03-20T12:00:00Z") - longitude("2026-03-20T13:00:00Z")).toBeCloseTo(15, 1);
        expect(Math.abs(longitude("2026-03-20T12:00:00Z"))).toBeLessThan(5);
    });
    it("uses the bands and the star it is given", () => {
        const bands = createSpectralBands({ count: 48 });
        expect(computeStellarIllumination("Mars", j2000, { bands })!.spectralIrradiance).toHaveLength(48);
        const temperature = new Temperature(3000, Temperature.Units.k);
        const radius = new Length(0.3, Length.Units.Sr);
        const coolStar = createStarDescriptor({
            effectiveTemperature: temperature,
            radius,
            luminosity: blackbodyLuminosity(temperature, radius),
            source: "test",
        });
        const system = syntheticSystem(new RotationModel({ alpha0: 0, delta0: 90, W0: 0, Wdot: 360 }));
        const catalogue: CelestialCatalogue = { ...system, Primary: { ...system.Primary, star: coolStar } };
        const cool = computeStellarIllumination("Planet", j2000, { catalogue, originName: "Primary" })!;
        const solar = computeStellarIllumination("Planet", j2000, { catalogue: system, originName: "Primary" })!;
        expect(Math.sin(cool.angularRadiusRadians) / Math.sin(solar.angularRadiusRadians)).toBeCloseTo(0.3, 12);
        // A cooler star is redder: its red to blue ratio is larger.
        expect(cool.spectralIrradiance[23] / cool.spectralIrradiance[0]).toBeGreaterThan(
            solar.spectralIrradiance[23] / solar.spectralIrradiance[0],
        );
        expect(cool.spectralIrradiance[12]).toBeLessThan(solar.spectralIrradiance[12]);
    });
    it("reports absence and misuse explicitly", () => {
        expect(computeStellarIllumination("unknown", j2000)).toBeUndefined();
        expect(computeStellarIllumination("Ceres", j2000)).toBeUndefined();
        expect(() => computeStellarIllumination("Sun", j2000)).toThrow(RangeError);
        expect(() => computeStellarIllumination("Mars", j2000, { starName: "Earth" })).toThrow(TypeError);
        expect(() => computeStellarIllumination("Mars", j2000, { starName: "unknown" })).toThrow(TypeError);
        expect(() => computeStellarIllumination("Mars", new Date("2100-01-01T00:00:00Z"))).toThrow(RangeError);
        expect(
            computeStellarIllumination("Mars", new Date("2100-01-01T00:00:00Z"), { allowExtrapolation: true })!
                .extrapolated,
        ).toBe(true);
        const moon = computeStellarIllumination("Moon", j2000)!,
            earth = computeStellarIllumination("Earth", j2000)!;
        expect(Math.abs(moon.distanceMetres - earth.distanceMetres)).toBeLessThan(4.1e8);
    });
});

describe("work of the illumination", () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });
    it("gives the same values as an evaluation of the whole catalogue", () => {
        for (const instant of [j2000, JulianDate.fromJulianDay(2461041.5, "TDB"), new Date("2026-12-05T12:00:00Z")]) {
            const states = new Map(computeSolarSystemEphemeris(instant).map((state) => [state.name, state]));
            const sun = states.get("Sun")!;
            for (const name of ["Mercury", "Earth", "Moon", "Mars", "Phobos", "Io", "Titan", "Triton"]) {
                const lit = computeStellarIllumination(name, instant)!;
                const state = states.get(name)!;
                const dx = sun.position.x - state.position.x,
                    dy = sun.position.y - state.position.y,
                    dz = sun.position.z - state.position.z;
                const distance = Math.hypot(dx, dy, dz);
                const direction = { x: dx / distance, y: dy / distance, z: dz / distance };
                expect(lit.distanceMetres).toBe(distance);
                expect(lit.directionEclipticJ2000).toEqual(direction);
                expect(lit.directionBodyFixed).toEqual(
                    eclipticToBodyFixed(
                        direction,
                        computeBodyFixedAxes(SolarSystemBodies[name].rotationModel!, instant),
                    ),
                );
            }
        }
    });
    it("evaluates each rotation model it needs once, and no other", () => {
        const evaluations = vi.spyOn(RotationModel.prototype, "orientationAt");
        // Mars and the Sun.
        computeStellarIllumination("Mars", j2000);
        expect(evaluations).toHaveBeenCalledTimes(2);
        evaluations.mockClear();
        // Phobos and the Sun: the orbit of Phobos is counted from a fixed pole, not from the equator of Mars.
        computeStellarIllumination("Phobos", j2000);
        expect(evaluations).toHaveBeenCalledTimes(2);
        evaluations.mockClear();
        // Triton, the equator of Neptune for the plane of its orbit, and the Sun.
        computeStellarIllumination("Triton", j2000);
        expect(evaluations).toHaveBeenCalledTimes(3);
    });
    it("reads only the lit body, the star and the bodies they orbit", () => {
        const jupiterOrbit = Object.create(SolarSystemBodies.Jupiter.orbit!, {
            e: {
                get: () => {
                    throw new Error("The orbit of Jupiter was read");
                },
            },
        }) as IOrbitalElements;
        const catalogue: CelestialCatalogue = {
            ...SolarSystemBodies,
            Jupiter: { ...SolarSystemBodies.Jupiter, orbit: jupiterOrbit },
            Broken: { ...SolarSystemBodies.Mars, name: "Other" },
        };
        expect(computeStellarIllumination("Mars", j2000, { catalogue })!.bodyName).toBe("Mars");
        expect(computeStellarIllumination("Moon", j2000, { catalogue })!.bodyName).toBe("Moon");
        // Io orbits Jupiter, so the position of Jupiter is needed.
        expect(() => computeStellarIllumination("Io", j2000, { catalogue })).toThrow(/orbit of Jupiter/);
        expect(() => computeStellarIllumination("Broken", j2000, { catalogue })).toThrow(/Catalogue key/);
    });
});

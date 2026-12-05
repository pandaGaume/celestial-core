import { describe, expect, it } from "vitest";
import { Acceleration, Density, Length, MolarMass, Pressure, Temperature } from "@spacexr/quantia";
import {
    AirlessAtmosphere,
    AtmosphereProfile,
    EarthStandardAtmosphere,
    MarsMeanAtmosphere,
    PhysicalConstants,
    SolarSystemBodies,
    atmosphereNumberDensityAt,
    atmospherePressureAt,
    atmosphereTemperatureAt,
    createAtmosphereDescriptor,
    meanMolarMass,
    type IAtmosphereDescriptor,
    type IAtmosphereSlice,
    type IGasComponent,
} from "../src";

const metres = (value: number) => new Length(value, Length.Units.m);
const kelvin = (value: number) => new Temperature(value, Temperature.Units.k);
const pascals = (value: number) => new Pressure(value, Pressure.Units.Pa);
const standardGravity = new Acceleration(1, Acceleration.Units.g);
const gas = (speciesId: string, moleFraction: number, gramsPerMole: number): IGasComponent => ({
    speciesId,
    moleFraction,
    molarMass: new MolarMass(gramsPerMole, MolarMass.Units.gpmol),
});
const nitrogen = [gas("N2", 1, 28.0134)];
const slice = (base: number, top: number | undefined, temperature: number, gradient: number): IAtmosphereSlice => ({
    base: metres(base),
    ...(top === undefined ? {} : { top: metres(top) }),
    baseTemperature: kelvin(temperature),
    temperatureGradientKelvinPerMetre: gradient,
    gases: nitrogen,
    particulates: [],
});
const declare = (slices: IAtmosphereSlice[], pressure = 1000): IAtmosphereDescriptor => ({
    basePressure: pascals(pressure),
    slices,
    source: "test",
});

describe("atmospheres declared with the bodies", () => {
    it("declares the Earth, Mars and the Moon, and leaves the other bodies undeclared", () => {
        expect(
            Object.values(SolarSystemBodies)
                .filter((body) => body.atmosphere)
                .map((body) => body.name),
        ).toEqual(["Earth", "Moon", "Mars"]);
        expect(SolarSystemBodies.Earth.atmosphere).toBe(EarthStandardAtmosphere);
        expect(SolarSystemBodies.Mars.atmosphere).toBe(MarsMeanAtmosphere);
        expect(SolarSystemBodies.Moon.atmosphere).toBe(AirlessAtmosphere);
        expect(EarthStandardAtmosphere.slices).toHaveLength(7);
        expect(EarthStandardAtmosphere.basePressure.getValue(Pressure.Units.Pa)).toBe(101325);
        expect(MarsMeanAtmosphere.slices).toHaveLength(1);
        expect(MarsMeanAtmosphere.slices[0].top).toBeUndefined();
        expect(MarsMeanAtmosphere.basePressure.getValue(Pressure.Units.Pa)).toBe(636);
        expect(AirlessAtmosphere.slices).toHaveLength(0);
        expect(AirlessAtmosphere.basePressure.getValue(Pressure.Units.Pa)).toBe(0);
    });
    it("declares slices of altitude with a base, a top, gases and a temperature gradient", () => {
        const [first, second] = EarthStandardAtmosphere.slices;
        expect(first.base.getValue(Length.Units.m)).toBe(0);
        expect(first.top!.getValue(Length.Units.Km)).toBe(11);
        expect(first.baseTemperature.getValue(Temperature.Units.k)).toBe(288.15);
        expect(first.temperatureGradientKelvinPerMetre).toBe(-0.0065);
        expect(second.base.getValue(Length.Units.m)).toBe(first.top!.getValue(Length.Units.m));
        expect(second.temperatureGradientKelvinPerMetre).toBe(0);
        expect(first.gases.map((component) => component.speciesId)).toEqual(["N2", "O2", "CO2", "Ar"]);
        // The fractions of the NASA Earth Fact Sheet do not add up to exactly 1, as the sheet says.
        const total = first.gases.reduce((sum, component) => sum + component.moleFraction, 0);
        expect(Math.abs(total - 1)).toBeLessThan(1e-4);
        expect(MarsMeanAtmosphere.slices[0].gases[0]).toMatchObject({ speciesId: "CO2", moleFraction: 0.951 });
    });
    it("holds no optical coefficient and cannot be mutated", () => {
        for (const atmosphere of [EarthStandardAtmosphere, MarsMeanAtmosphere, AirlessAtmosphere]) {
            expect(Object.keys(atmosphere).sort()).toEqual(["basePressure", "slices", "source"]);
            expect(Object.isFrozen(atmosphere)).toBe(true);
            expect(Object.isFrozen(atmosphere.slices)).toBe(true);
            expect(Object.isFrozen(atmosphere.basePressure)).toBe(true);
            for (const declared of atmosphere.slices) {
                expect(Object.isFrozen(declared)).toBe(true);
                expect(Object.isFrozen(declared.gases)).toBe(true);
                expect(declared.particulates).toEqual([]);
                for (const component of declared.gases)
                    expect(Object.keys(component).sort()).toEqual(["molarMass", "moleFraction", "speciesId"]);
            }
        }
    });
});

describe("temperature, pressure and number density at an altitude", () => {
    it("reproduces the base pressures of the U.S. Standard Atmosphere 1976", () => {
        // Control values in pascals, U.S. Standard Atmosphere 1976, base of each layer above the first.
        const controls = [22632.1, 5474.89, 868.019, 110.9063, 66.9389, 3.95642];
        const profile = new AtmosphereProfile(EarthStandardAtmosphere, standardGravity);
        expect(profile.slices[0].basePressurePascals).toBe(101325);
        controls.forEach((control, i) =>
            expect(Math.abs(profile.slices[i + 1].basePressurePascals / control - 1)).toBeLessThan(5e-4),
        );
        // Temperature at the top of the last slice, from the same standard: 186.946 K.
        expect(profile.temperatureKelvinAt(84852)).toBeCloseTo(186.946, 3);
        // Mean molar mass of the standard: 28.9644 g/mol.
        expect(Math.abs(profile.slices[0].meanMolarMassKgPerMole / 0.0289644 - 1)).toBeLessThan(1e-4);
    });
    it("gives the three values through Quantia boundaries, in any length unit", () => {
        const earth = SolarSystemBodies.Earth;
        const altitude = new Length(5, Length.Units.Km);
        const temperature = atmosphereTemperatureAt(earth.atmosphere!, altitude)!;
        const pressure = atmospherePressureAt(earth.atmosphere!, earth.gravity, altitude)!;
        const density = atmosphereNumberDensityAt(earth.atmosphere!, earth.gravity, altitude)!;
        expect(temperature.getValue(Temperature.Units.k)).toBeCloseTo(288.15 - 6.5 * 5, 10);
        expect(pressure.getValue(Pressure.Units.hPa)).toBeGreaterThan(535);
        expect(pressure.getValue(Pressure.Units.hPa)).toBeLessThan(545);
        expect(density).toBeCloseTo(
            pressure.getValue(Pressure.Units.Pa) / (PhysicalConstants.boltzmann * temperature.value),
            -12,
        );
        const state = new AtmosphereProfile(earth.atmosphere!, earth.gravity).stateAt(altitude)!;
        expect(state.sliceIndex).toBe(0);
        expect(state.altitude.getValue(Length.Units.m)).toBe(5000);
        expect(state.temperature.getValue(Temperature.Units.k)).toBe(temperature.value);
        expect(state.pressure.getValue(Pressure.Units.Pa)).toBe(pressure.value);
        expect(state.numberDensityPerM3).toBe(density);
        // Number of molecules per cubic metre at the surface, N = P / (k_B T).
        expect(atmosphereNumberDensityAt(earth.atmosphere!, earth.gravity, metres(0))! / 2.5469e25).toBeCloseTo(1, 4);
    });
    it("balances the pressure against the weight of the air in every slice", () => {
        const check = (atmosphere: IAtmosphereDescriptor, gravity: Acceleration, altitudes: number[]) => {
            const profile = new AtmosphereProfile(atmosphere, gravity);
            for (const h of altitudes) {
                const index = profile.sliceIndexAt(h);
                const molecule = profile.slices[index].meanMolarMassKgPerMole / PhysicalConstants.avogadro;
                const slope = (profile.pressurePascalsAt(h + 1)! - profile.pressurePascalsAt(h - 1)!) / 2;
                const weight = profile.numberDensityPerM3At(h)! * molecule * profile.gravityMetresPerSecondSquared;
                expect(slope / -weight).toBeCloseTo(1, 6);
            }
        };
        check(EarthStandardAtmosphere, standardGravity, [500, 5000, 15000, 25000, 40000, 49000, 60000, 80000]);
        check(MarsMeanAtmosphere, SolarSystemBodies.Mars.gravity, [10, 20000, 90000]);
    });
    it("keeps the pressure continuous across slices and the temperature as declared", () => {
        const profile = new AtmosphereProfile(EarthStandardAtmosphere, standardGravity);
        for (const boundary of [11000, 20000, 32000, 47000, 51000, 71000]) {
            const below = profile.pressurePascalsAt(boundary - 1e-6)!,
                above = profile.pressurePascalsAt(boundary)!;
            expect(below / above).toBeCloseTo(1, 8);
            expect(profile.temperatureKelvinAt(boundary - 1e-6)).toBeCloseTo(profile.temperatureKelvinAt(boundary)!, 6);
        }
        expect(profile.sliceIndexAt(11000)).toBe(1);
        expect(profile.sliceIndexAt(10999.999)).toBe(0);
    });
    it("treats the isothermal slice as the limit of a vanishing gradient", () => {
        const at = (gradient: number) =>
            new AtmosphereProfile(declare([slice(0, 50000, 250, gradient)]), standardGravity).pressurePascalsAt(30000)!;
        const scaleHeight = (PhysicalConstants.molarGas * 250) / (0.0280134 * 9.80665);
        expect(at(0)).toBeCloseTo(1000 * Math.exp(-30000 / scaleHeight), 9);
        expect(at(1e-12) / at(0)).toBeCloseTo(1, 9);
        expect(at(-1e-12) / at(0)).toBeCloseTo(1, 9);
        // With a gradient the law is a power of the temperature ratio.
        const exponent = (-9.80665 * 0.0280134) / (PhysicalConstants.molarGas * -0.002);
        expect(at(-0.002)).toBeCloseTo(1000 * ((250 - 0.002 * 30000) / 250) ** exponent, 9);
    });
    it("extends Mars upward without a declared top, with its catalogue gravity", () => {
        const mars = SolarSystemBodies.Mars;
        const profile = new AtmosphereProfile(mars.atmosphere!, mars.gravity);
        const molarMass = meanMolarMass(mars.atmosphere!.slices[0].gases);
        // NASA Mars Fact Sheet: mean molecular weight 43.49, scale height 11.0 km.
        expect(Math.abs(molarMass.getValue(MolarMass.Units.gpmol) - 43.49)).toBeLessThan(0.01);
        const scaleHeight =
            (PhysicalConstants.molarGas * 214) /
            (molarMass.getValue(MolarMass.Units.kgpmol) * mars.gravity.getValue(Acceleration.Units.mps2));
        expect(Math.abs(scaleHeight / 11000 - 1)).toBeLessThan(0.03);
        expect(profile.pressurePascalsAt(scaleHeight)! / 636).toBeCloseTo(Math.exp(-1), 12);
        expect(profile.slices[0].topMetres).toBe(Infinity);
        expect(profile.temperatureKelvinAt(300000)).toBe(214);
        expect(profile.pressurePascalsAt(300000)).toBeGreaterThan(0);
        expect(profile.pressurePascalsAt(-1)).toBeUndefined();
    });
    it("returns undefined outside the declared slices and for a body without air", () => {
        const earth = new AtmosphereProfile(EarthStandardAtmosphere, standardGravity);
        expect(earth.isAirless).toBe(false);
        expect(earth.pressurePascalsAt(84852)).toBeGreaterThan(0.3);
        expect(earth.pressurePascalsAt(84852.001)).toBeUndefined();
        expect(earth.temperatureKelvinAt(-0.001)).toBeUndefined();
        expect(earth.numberDensityPerM3At(1e6)).toBeUndefined();
        expect(earth.sliceIndexAt(NaN)).toBe(-1);
        expect(atmosphereTemperatureAt(EarthStandardAtmosphere, metres(90000))).toBeUndefined();
        const moon = SolarSystemBodies.Moon;
        const airless = new AtmosphereProfile(moon.atmosphere!, moon.gravity);
        expect(airless.isAirless).toBe(true);
        expect(airless.stateAt(metres(0))).toBeUndefined();
        expect(atmospherePressureAt(moon.atmosphere!, moon.gravity, metres(100))).toBeUndefined();
        expect(atmosphereNumberDensityAt(moon.atmosphere!, moon.gravity, metres(100))).toBeUndefined();
        expect(atmosphereTemperatureAt(moon.atmosphere!, metres(100))).toBeUndefined();
    });
    it("accepts slices below the ellipsoid, each with its own gases", () => {
        const heavy = { ...slice(-5000, 0, 300, -0.002), gases: [gas("CO2", 2, 44.0095), gas("N2", 2, 28.0134)] };
        const atmosphere = createAtmosphereDescriptor(declare([heavy, slice(0, undefined, 280, 0.001)], 2000));
        const profile = new AtmosphereProfile(atmosphere, new Acceleration(3.7, Acceleration.Units.mps2));
        expect(profile.pressurePascalsAt(-5000)).toBe(2000);
        // Fractions are normalized by their sum: an even mix of the two gases.
        expect(profile.slices[0].meanMolarMassKgPerMole).toBeCloseTo((0.0440095 + 0.0280134) / 2, 15);
        expect(profile.slices[1].meanMolarMassKgPerMole).toBeCloseTo(0.0280134, 15);
        expect(profile.pressurePascalsAt(-1e-6)! / profile.pressurePascalsAt(0)!).toBeCloseTo(1, 8);
        // The temperature may jump where two slices meet: it is declared, not deduced.
        expect(profile.temperatureKelvinAt(-1e-6)).toBeCloseTo(290, 5);
        expect(profile.temperatureKelvinAt(0)).toBe(280);
        expect(profile.temperatureKelvinAt(1e5)).toBe(380);
    });
    it("carries particles as physical data only", () => {
        const dusty: IAtmosphereSlice = {
            ...slice(0, 10000, 250, 0),
            particulates: [
                {
                    particulateId: "dust",
                    displayName: "Test dust",
                    numberDensityAtBasePerM3: 2e6,
                    medianRadius: new Length(1.5, Length.Units.mim),
                    logRadiusSigma: 0.3,
                    materialDensity: new Density(2.5, Density.Units.gpcm3),
                    source: "test",
                },
            ],
        };
        const atmosphere = createAtmosphereDescriptor(declare([dusty]));
        const [particle] = atmosphere.slices[0].particulates;
        expect(particle.medianRadius!.getValue(Length.Units.m)).toBeCloseTo(1.5e-6, 18);
        expect(particle.materialDensity!.getValue(Density.Units.kgpm3)).toBe(2500);
        expect(Object.isFrozen(particle)).toBe(true);
        const broken = (change: object) => () =>
            createAtmosphereDescriptor(
                declare([{ ...dusty, particulates: [{ ...dusty.particulates[0], ...change }] }]),
            );
        expect(broken({ numberDensityAtBasePerM3: -1 })).toThrow(RangeError);
        expect(broken({ medianRadius: metres(0) })).toThrow(RangeError);
        expect(broken({ logRadiusSigma: NaN })).toThrow(RangeError);
        expect(broken({ source: "" })).toThrow(TypeError);
        expect(() =>
            createAtmosphereDescriptor(
                declare([{ ...dusty, particulates: [dusty.particulates[0], dusty.particulates[0]] }]),
            ),
        ).toThrow(TypeError);
    });
    it("copies a declaration and rejects an inconsistent one", () => {
        const base = metres(0);
        const copy = createAtmosphereDescriptor(declare([{ ...slice(0, 1000, 250, 0), base }]));
        base.value = 500;
        expect(copy.slices[0].base.getValue(Length.Units.m)).toBe(0);
        const invalid = (slices: IAtmosphereSlice[], pressure?: number) => () =>
            createAtmosphereDescriptor(declare(slices, pressure));
        expect(invalid([slice(0, 1000, 250, 0), slice(1200, 2000, 250, 0)])).toThrow(/previous slice/);
        expect(invalid([slice(0, 1000, 250, 0), slice(900, 2000, 250, 0)])).toThrow(RangeError);
        expect(invalid([slice(1000, 0, 250, 0)])).toThrow(RangeError);
        expect(invalid([slice(0, 1000, 0, 0)])).toThrow(RangeError);
        expect(invalid([slice(0, 100000, 250, -0.0065)])).toThrow(/positive up to the slice top/);
        expect(invalid([slice(0, undefined, 250, -0.001)])).toThrow(RangeError);
        expect(invalid([slice(0, undefined, 250, 0), slice(1000, 2000, 250, 0)])).toThrow(TypeError);
        expect(invalid([slice(0, 1000, 250, 0)], 0)).toThrow(RangeError);
        expect(invalid([], 10)).toThrow(RangeError);
        expect(invalid([{ ...slice(0, 1000, 250, 0), gases: [] }])).toThrow(RangeError);
        expect(invalid([{ ...slice(0, 1000, 250, 0), gases: [gas("N2", -1, 28)] }])).toThrow(RangeError);
        expect(invalid([{ ...slice(0, 1000, 250, 0), gases: [gas("N2", 1, 28), gas("N2", 1, 28)] }])).toThrow(
            TypeError,
        );
        expect(() => createAtmosphereDescriptor({ ...declare([slice(0, 1000, 250, 0)]), source: "" })).toThrow(
            TypeError,
        );
        expect(
            () => new AtmosphereProfile(EarthStandardAtmosphere, new Acceleration(0, Acceleration.Units.mps2)),
        ).toThrow(RangeError);
    });
});

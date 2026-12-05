import { describe, expect, it } from "vitest";
import { Length, Luminosity, Temperature } from "@spacexr/quantia";
import {
    DefaultSpectralBandCount,
    MorganKeenanClass,
    NominalSun,
    PhysicalConstants,
    SolarSystemBodies,
    SpectralClass,
    blackbodyBandIrradiances,
    blackbodyLuminosity,
    blackbodySpectralIrradiance,
    createSpectralBands,
    createStarDescriptor,
    planckSpectralRadiance,
} from "../src";

const nm = (value: number) => new Length(value, Length.Units.nm);
const kelvin = (value: number) => new Temperature(value, Temperature.Units.k);
const au = (value: number) => new Length(value, Length.Units.Au);

describe("star values", () => {
    it("gives the Sun the IAU 2015 nominal values and links them to its catalogue entry", () => {
        // IAU 2015 Resolution B3, arXiv:1510.07674: 5772 K, 6.957e8 m, 3.828e26 W.
        expect(SolarSystemBodies.Sun.star).toBe(NominalSun);
        expect(NominalSun.effectiveTemperature.getValue(Temperature.Units.k)).toBe(5772);
        expect(NominalSun.radius.getValue(Length.Units.m)).toBe(6.957e8);
        expect(NominalSun.luminosity.getValue(Luminosity.Units.watt)).toBe(3.828e26);
        expect(NominalSun.radius.getValue(Length.Units.m)).toBe(
            SolarSystemBodies.Sun.meanRadius.getValue(Length.Units.m),
        );
        expect(
            Object.values(SolarSystemBodies)
                .filter((body) => body.star)
                .map((body) => body.name),
        ).toEqual(["Sun"]);
        expect(Object.isFrozen(NominalSun)).toBe(true);
        expect(Object.isFrozen(NominalSun.radius)).toBe(true);
    });
    it("keeps the three values consistent through the Stefan-Boltzmann law", () => {
        const derived = blackbodyLuminosity(NominalSun.effectiveTemperature, NominalSun.radius);
        expect(derived.getValue(Luminosity.Units.watt) / 3.828e26).toBeCloseTo(1, 4);
        // The same resolution gives a nominal total solar irradiance of 1361 W/m2 at one astronomical unit.
        const irradiance =
            NominalSun.luminosity.getValue(Luminosity.Units.watt) / (4 * Math.PI * au(1).getValue(Length.Units.m) ** 2);
        expect(Math.abs(irradiance - 1361)).toBeLessThan(0.5);
    });
    it("links the star values to the spectral class table", () => {
        const spectralClass = SpectralClass.ClassFromTemperature(NominalSun.effectiveTemperature)!;
        const designation = MorganKeenanClass.Parse(NominalSun.spectralType!)!;
        expect(spectralClass.name).toBe("G");
        expect(designation.major).toBe(spectralClass.name);
        expect(designation.luminosity).toBe("V");
        const radius = NominalSun.radius.getValue(Length.Units.m);
        expect(radius).toBeGreaterThanOrEqual(spectralClass.radius.min.getValue(Length.Units.m));
        expect(radius).toBeLessThan(spectralClass.radius.max!.getValue(Length.Units.m));
        const watts = NominalSun.luminosity.getValue(Luminosity.Units.watt);
        expect(watts).toBeGreaterThanOrEqual(spectralClass.luminosity.min.getValue(Luminosity.Units.watt));
        expect(watts).toBeLessThan(spectralClass.luminosity.max!.getValue(Luminosity.Units.watt));
    });
    it("copies inputs and rejects values that are not physical", () => {
        const temperature = kelvin(3000);
        const star = createStarDescriptor({
            effectiveTemperature: temperature,
            radius: new Length(0.5, Length.Units.Sr),
            luminosity: blackbodyLuminosity(temperature, new Length(0.5, Length.Units.Sr)),
            source: "test",
        });
        temperature.value = 9999;
        expect(star.effectiveTemperature.getValue(Temperature.Units.k)).toBe(3000);
        expect("spectralType" in star).toBe(false);
        const valid = { ...NominalSun };
        expect(() => createStarDescriptor({ ...valid, radius: new Length(0, Length.Units.m) })).toThrow(RangeError);
        expect(() => createStarDescriptor({ ...valid, radius: new Length(1) })).toThrow(TypeError);
        expect(() => createStarDescriptor({ ...valid, spectralType: "X2V" })).toThrow(TypeError);
        expect(() => createStarDescriptor({ ...valid, source: " " })).toThrow(TypeError);
        expect(() => blackbodyLuminosity(kelvin(0), NominalSun.radius)).toThrow(RangeError);
    });
});

describe("physical constants", () => {
    it("derives the gas, radiation and Stefan-Boltzmann constants from the SI defining constants", () => {
        // CODATA 2018 recommended values, https://physics.nist.gov/cuu/Constants/
        expect(PhysicalConstants.stefanBoltzmann / 5.670374419e-8).toBeCloseTo(1, 9);
        expect(PhysicalConstants.molarGas / 8.314462618).toBeCloseTo(1, 9);
        const secondRadiation =
            (PhysicalConstants.planck * PhysicalConstants.speedOfLight) / PhysicalConstants.boltzmann;
        expect(secondRadiation / 1.438776877e-2).toBeCloseTo(1, 9);
        expect(Object.isFrozen(PhysicalConstants)).toBe(true);
    });
});

describe("spectral bands", () => {
    it("defaults to 24 equal bands over 380 to 780 nm, sampled at their midpoint", () => {
        const bands = createSpectralBands();
        expect(DefaultSpectralBandCount).toBe(24);
        expect(bands).toHaveLength(24);
        expect(bands[0].lowerNm).toBe(380);
        expect(bands[23].upperNm).toBe(780);
        // The same expression as the atmosphere package, so both sample identical wavelengths.
        bands.forEach((band, i) => expect(band.centreNm).toBe(380 + (i + 0.5) * (400 / 24)));
        expect(Object.isFrozen(bands)).toBe(true);
        expect(Object.isFrozen(bands[0])).toBe(true);
    });
    it.each([1, 7, 48, 96])("accepts any positive count, here %i, with contiguous bands", (count) => {
        const bands = createSpectralBands({ count });
        expect(bands).toHaveLength(count);
        for (let i = 1; i < count; i++) expect(bands[i].lowerNm).toBe(bands[i - 1].upperNm);
        expect(bands.reduce((sum, band) => sum + band.widthNm, 0)).toBeCloseTo(400, 9);
        bands.forEach((band, i) => expect(band.index).toBe(i));
    });
    it("accepts another interval with explicit length units", () => {
        const bands = createSpectralBands({
            count: 4,
            lower: new Length(1, Length.Units.mim),
            upper: new Length(2, Length.Units.mim),
        });
        [1125, 1375, 1625, 1875].forEach((centre, i) => expect(bands[i].centreNm).toBeCloseTo(centre, 9));
    });
    it("rejects a count or an interval that makes no band", () => {
        for (const count of [0, -3, 1.5, NaN]) expect(() => createSpectralBands({ count })).toThrow(RangeError);
        expect(() => createSpectralBands({ lower: nm(780), upper: nm(380) })).toThrow(RangeError);
        expect(() => createSpectralBands({ lower: nm(0) })).toThrow(RangeError);
    });
});

describe("black-body emission of a star", () => {
    it("peaks at the wavelength given by the Wien displacement law", () => {
        // Wien displacement constant, CODATA 2018: 2.897771955e-3 m K.
        const temperature = kelvin(5772),
            peakNm = (2.897771955e-3 / 5772) * 1e9;
        const peak = planckSpectralRadiance(nm(peakNm), temperature);
        expect(peak).toBeGreaterThan(planckSpectralRadiance(nm(peakNm * 0.999), temperature));
        expect(peak).toBeGreaterThan(planckSpectralRadiance(nm(peakNm * 1.001), temperature));
    });
    it("reproduces the formula of the atmosphere package once the solar radius is a parameter", () => {
        // planckIrradiance of atmosphere-core, src/spectrum.ts, with its fixed radius of 695700000 m.
        const reference = (wavelengthNm: number, temperature: number, distanceAU: number) => {
            const lambda = wavelengthNm * 1e-9;
            return (
                ((2 * 6.62607015e-34 * 299792458 ** 2) /
                    lambda ** 5 /
                    Math.expm1(0.01438776877 / (lambda * temperature))) *
                Math.PI *
                (695700000 / (distanceAU * 149597870700)) ** 2 *
                1e-9
            );
        };
        const radius = new Length(695700000, Length.Units.m);
        for (const [wavelength, temperature, distance] of [
            [400, 5778, 1],
            [550, 5778, 1.524],
            [700, 3500, 0.4],
        ])
            expect(
                blackbodySpectralIrradiance(nm(wavelength), kelvin(temperature), radius, au(distance)) /
                    reference(wavelength, temperature, distance),
            ).toBeCloseTo(1, 8);
    });
    it("takes the radius and the distance of the star as parameters", () => {
        const base = blackbodySpectralIrradiance(nm(550), kelvin(5772), NominalSun.radius, au(1));
        const twiceRadius = new Length(2 * NominalSun.radius.getValue(Length.Units.m), Length.Units.m);
        expect(blackbodySpectralIrradiance(nm(550), kelvin(5772), twiceRadius, au(1)) / base).toBeCloseTo(4, 12);
        expect(blackbodySpectralIrradiance(nm(550), kelvin(5772), NominalSun.radius, au(2)) / base).toBeCloseTo(
            0.25,
            12,
        );
    });
    it("integrates over all wavelengths to the nominal solar irradiance at one astronomical unit", () => {
        const bands = createSpectralBands({ count: 200000, lower: nm(10), upper: nm(1000000) });
        const values = blackbodyBandIrradiances(bands, NominalSun.effectiveTemperature, NominalSun.radius, au(1));
        const total = values.reduce((sum, value, i) => sum + value * bands[i].widthNm, 0);
        const expected =
            PhysicalConstants.stefanBoltzmann *
            5772 ** 4 *
            (NominalSun.radius.getValue(Length.Units.m) / au(1).getValue(Length.Units.m)) ** 2;
        expect(total / expected).toBeCloseTo(1, 4);
        // IAU 2015 Resolution B3 nominal total solar irradiance: 1361 W/m2.
        expect(Math.abs(total - 1361)).toBeLessThan(0.5);
    });
    it("samples each band at its centre and converges when the band count doubles", () => {
        const power = (count: number) => {
            const bands = createSpectralBands({ count });
            const values = blackbodyBandIrradiances(bands, kelvin(5772), NominalSun.radius, au(1));
            values.forEach((value, i) =>
                expect(value).toBe(blackbodyBandIrradiances([bands[i]], kelvin(5772), NominalSun.radius, au(1))[0]),
            );
            expect(values[0]).toBeCloseTo(
                blackbodySpectralIrradiance(nm(bands[0].centreNm), kelvin(5772), NominalSun.radius, au(1)),
                12,
            );
            return values.reduce((sum, value, i) => sum + value * bands[i].widthNm, 0);
        };
        expect(power(48) / power(24)).toBeCloseTo(1, 3);
        expect(power(96) / power(48)).toBeCloseTo(1, 4);
    });
    it("rejects impossible inputs and never returns NaN", () => {
        expect(planckSpectralRadiance(nm(0.001), kelvin(300))).toBe(0);
        expect(() => planckSpectralRadiance(nm(0), kelvin(300))).toThrow(RangeError);
        expect(() => planckSpectralRadiance(nm(500), kelvin(0))).toThrow(RangeError);
        const inside = new Length(1, Length.Units.Km);
        expect(() => blackbodySpectralIrradiance(nm(500), kelvin(5772), NominalSun.radius, inside)).toThrow(RangeError);
        expect(() => blackbodyBandIrradiances(createSpectralBands(), kelvin(5772), NominalSun.radius, inside)).toThrow(
            RangeError,
        );
    });
});

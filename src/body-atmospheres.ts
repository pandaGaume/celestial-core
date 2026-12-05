import { Length, MolarMass, Pressure, Temperature } from "@spacexr/quantia";
import { createAtmosphereDescriptor, type IAtmosphereDescriptor, type IGasComponent } from "./atmosphere";

/**
 * Molar masses in grams per mole, as carried by the composition catalogue of spikypanda
 * (packages/dev/plugins/chemistry/src/composition/presets.ts), which the atmosphere package
 * copied in its src/presets.ts.
 */
const molarMassGramsPerMole: Readonly<Record<string, number>> = {
    N2: 28.0134,
    O2: 31.9988,
    CO2: 44.0095,
    H2O: 18.01528,
    Ar: 39.948,
};

function gases(fractions: Readonly<Record<string, number>>): IGasComponent[] {
    return Object.entries(fractions).map(([speciesId, moleFraction]) => ({
        speciesId,
        moleFraction,
        molarMass: new MolarMass(molarMassGramsPerMole[speciesId], MolarMass.Units.gpmol),
    }));
}

/**
 * Dry air, from the "Earth air, sea level (dry)" entry of the spikypanda composition catalogue, checked on
 * 5 December 2026 against the NASA Earth Fact Sheet, https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html:
 * 78.08% N2, 20.95% O2, 9340 ppm Ar and 420 ppm CO2 by volume. The catalogue gave 9280 ppm of argon, which is
 * replaced by the 9340 ppm of the fact sheet. The minor gases of the fact sheet (neon, helium, methane, krypton,
 * hydrogen, 27 ppm in all) are left out: the molar mass table above does not carry them.
 */
const earthDryAir = { N2: 0.78084, O2: 0.20946, CO2: 0.00042, Ar: 0.00934 };

/**
 * U.S. Standard Atmosphere 1976 below 86 km: base altitude and top altitude in metres,
 * base temperature in kelvin, temperature gradient in kelvin per metre.
 * Source: U.S. Standard Atmosphere, 1976 (NOAA, NASA, USAF), NOAA-S/T 76-1562.
 */
const earthStandardSlices: readonly (readonly [number, number, number, number])[] = [
    [0, 11000, 288.15, -0.0065],
    [11000, 20000, 216.65, 0],
    [20000, 32000, 216.65, 0.001],
    [32000, 47000, 228.65, 0.0028],
    [47000, 51000, 270.65, 0],
    [51000, 71000, 270.65, -0.0028],
    [71000, 84852, 214.65, -0.002],
];

/**
 * Atmosphere of the Earth: the seven slices of the U.S. Standard Atmosphere 1976, from the
 * surface to 84 852 m, with 101 325 Pa at the base. The gases are dry air and are the same in
 * every slice. Water vapour and ozone are left out: their proportion changes inside a slice,
 * which this declaration cannot express yet. No particle is declared: no sourced amount is available.
 *
 * The standard gives its altitudes as geopotential altitudes. The profile of this package holds
 * gravity constant, which treats altitude the same way, so the pressures of the standard are
 * reproduced at these altitudes. Read as heights above the ellipsoid, they are shifted by about
 * h^2 / R: 19 m at 11 km and 1.1 km at the top.
 */
export const EarthStandardAtmosphere: IAtmosphereDescriptor = createAtmosphereDescriptor({
    basePressure: new Pressure(101325, Pressure.Units.Pa),
    slices: earthStandardSlices.map(([base, top, temperature, gradient]) => ({
        base: new Length(base, Length.Units.m),
        top: new Length(top, Length.Units.m),
        baseTemperature: new Temperature(temperature, Temperature.Units.k),
        temperatureGradientKelvinPerMetre: gradient,
        gases: gases(earthDryAir),
        particulates: [],
    })),
    source: "Thermal structure and base pressure: U.S. Standard Atmosphere, 1976 (NOAA-S/T 76-1562). Gases: spikypanda composition catalogue, Earth dry air, argon from the NASA Earth Fact Sheet.",
});

/**
 * Atmosphere of Mars: one isothermal slice that starts at the reference ellipsoid and has no
 * declared top. Its values are those of the NASA Mars Fact Sheet updated on 19 May 2025, read on
 * 5 December 2026:
 * - gases by volume: CO2 95.1%, N2 2.59%, Ar 1.94%, O2 0.16% and H2O 210 ppm. Carbon monoxide
 *   (0.06%) and the other minor gases are left out: the molar mass table above does not carry them.
 *   With these gases the mean molar mass is 43.49 g/mol, the mean molecular weight of the fact sheet;
 * - 636 Pa at the base: 6.36 mb at the mean radius;
 * - 214 K: the average temperature of about 214 K.
 * The atmosphere package and the spikypanda catalogue used 210 K and older proportions
 * (CO2 0.9532, N2 0.027, Ar 0.0163, O2 0.0013, H2O 0.0003), which these values replace.
 * No temperature gradient is declared: no sourced vertical profile has been selected for Mars.
 * No particle is declared: the dust values of the atmosphere package are assumptions and its
 * dust amount is an optical depth, which is an optical quantity and stays there.
 * NASA Mars Fact Sheet: https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html
 */
export const MarsMeanAtmosphere: IAtmosphereDescriptor = createAtmosphereDescriptor({
    basePressure: new Pressure(636, Pressure.Units.Pa),
    slices: [
        {
            base: new Length(0, Length.Units.m),
            baseTemperature: new Temperature(214, Temperature.Units.k),
            temperatureGradientKelvinPerMetre: 0,
            gases: gases({ CO2: 0.951, N2: 0.0259, Ar: 0.0194, O2: 0.0016, H2O: 0.00021 }),
            particulates: [],
        },
    ],
    source: "NASA Mars Fact Sheet (19 May 2025): gases by volume without carbon monoxide, 6.36 mb at mean radius, average temperature about 214 K.",
});

/**
 * A body declared without air: no slice and a zero base pressure. It is used for the Moon,
 * whose extremely thin exosphere is neglected by decision of the project (4 December 2026).
 */
export const AirlessAtmosphere: IAtmosphereDescriptor = createAtmosphereDescriptor({
    basePressure: new Pressure(0, Pressure.Units.Pa),
    slices: [],
    source: "Declared without atmosphere by project decision of 4 December 2026.",
});

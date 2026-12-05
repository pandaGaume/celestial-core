import { Length, Luminosity, Temperature } from "@spacexr/quantia";
import { frozenCopy } from "./frozen-copy";
import { PhysicalConstants } from "./physical-constants";
import { MorganKeenanClass, type MorganKeenanName } from "./spectral-class";

/**
 * One star described by values. SpectralClass gives the ranges of a whole class;
 * this descriptor gives the three numbers of one star, which the emission model needs.
 */
export interface IStarDescriptor {
    /** Effective temperature: the temperature of the black body that radiates the same power per unit area. */
    readonly effectiveTemperature: Temperature;
    /** Radius of the photosphere, the surface that emits the light. */
    readonly radius: Length;
    /** Luminosity: the total power radiated over all wavelengths. */
    readonly luminosity: Luminosity;
    /** Optional Morgan-Keenan designation such as G2V. It must parse with MorganKeenanClass. */
    readonly spectralType?: MorganKeenanName;
    /** Where the three values come from. */
    readonly source: string;
}

/**
 * Luminosity of a spherical black body, L = 4 pi R^2 sigma T^4 (Stefan-Boltzmann law).
 * Use it to complete a star known by its temperature and radius, or to check a declared luminosity.
 * @param temperature - Effective temperature, strictly positive.
 * @param radius - Photospheric radius, strictly positive.
 * @returns A new Luminosity in watts.
 * @throws RangeError when the temperature or the radius is not positive.
 */
export function blackbodyLuminosity(temperature: Temperature, radius: Length): Luminosity {
    const kelvin = temperature.getValue(Temperature.Units.k),
        metres = radius.getValue(Length.Units.m);
    if (!(kelvin > 0 && metres > 0)) throw new RangeError("Star temperature and radius must be positive");
    return new Luminosity(
        4 * Math.PI * metres ** 2 * PhysicalConstants.stefanBoltzmann * kelvin ** 4,
        Luminosity.Units.watt,
    );
}

/**
 * Validate and copy star values into an immutable descriptor. Quantities are cloned and frozen.
 * @param values - Star values with explicit Quantia units.
 * @returns An independent, deeply frozen descriptor.
 * @throws RangeError when a value is not strictly positive.
 * @throws TypeError when a unit or the source is missing, or the spectral type does not parse.
 */
export function createStarDescriptor(values: IStarDescriptor): IStarDescriptor {
    if (!values.effectiveTemperature.unit || !values.radius.unit || !values.luminosity.unit)
        throw new TypeError("Star values require explicit units");
    if (!(
        values.effectiveTemperature.getValue(Temperature.Units.k) > 0 &&
        values.radius.getValue(Length.Units.m) > 0 &&
        values.luminosity.getValue(Luminosity.Units.watt) > 0
    ))
        throw new RangeError("Star temperature, radius and luminosity must be positive");
    if (!values.source.trim()) throw new TypeError("Star values require a source");
    if (values.spectralType !== undefined && !MorganKeenanClass.Parse(values.spectralType))
        throw new TypeError("Unsupported spectral designation: " + values.spectralType);
    return Object.freeze({
        effectiveTemperature: frozenCopy(values.effectiveTemperature),
        radius: frozenCopy(values.radius),
        luminosity: frozenCopy(values.luminosity),
        ...(values.spectralType === undefined ? {} : { spectralType: values.spectralType }),
        source: values.source,
    });
}

/**
 * The Sun, by the nominal values of IAU 2015 Resolution B3: effective temperature 5772 K,
 * radius 6.957e8 m and luminosity 3.828e26 W. The three values are mutually consistent
 * through the Stefan-Boltzmann law. The luminosity is stored in watts: it does not rely
 * on the solar-luminosity unit of Quantia, whose factor is an older value (3.846e26 W).
 * Source: Mamajek et al., "IAU 2015 Resolution B3 on Recommended Nominal Conversion Constants
 * for Selected Solar and Planetary Properties", arXiv:1510.07674. The NASA Sun Fact Sheet,
 * https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html, read on 5 December 2026, gives the
 * same values: effective temperature 5772 K, volumetric mean radius 695700 km, luminosity
 * 382.8e24 J/s, and the spectral type G2 V.
 */
export const NominalSun: IStarDescriptor = createStarDescriptor({
    effectiveTemperature: new Temperature(5772, Temperature.Units.k),
    radius: new Length(695700, Length.Units.Km),
    luminosity: new Luminosity(3.828e26, Luminosity.Units.watt),
    spectralType: "G2V",
    source: "IAU 2015 Resolution B3 nominal solar values, arXiv:1510.07674; the same values in the NASA Sun Fact Sheet",
});

import { Length, Temperature } from "@spacexr/quantia";
import { PhysicalConstants } from "./physical-constants";
import type { ISpectralBand } from "./spectral-bands";

/** Planck law for a wavelength in metres and a temperature in kelvin; W per m^2 per sr per metre of wavelength. */
function planckPerMetre(lambda: number, kelvin: number): number {
    const { planck, speedOfLight, boltzmann } = PhysicalConstants;
    const denominator = Math.expm1((planck * speedOfLight) / (lambda * boltzmann * kelvin));
    // The exponential overflows far on the short-wavelength side, where the radiance tends to zero.
    if (denominator === Infinity) return 0;
    return (2 * planck * speedOfLight ** 2) / lambda ** 5 / denominator;
}

function positive(value: number, label: string): number {
    if (!(value > 0 && Number.isFinite(value))) throw new RangeError(label + " must be positive and finite");
    return value;
}

/**
 * Spectral radiance of a black body (Planck law):
 * B(lambda, T) = 2 h c^2 / lambda^5 / (exp(h c / (lambda k_B T)) - 1).
 * @param wavelength - Wavelength in vacuum, strictly positive.
 * @param temperature - Temperature of the black body, strictly positive.
 * @returns Radiance in watts per square metre, per steradian, per nanometre of wavelength.
 * @throws RangeError when an input is not positive.
 */
export function planckSpectralRadiance(wavelength: Length, temperature: Temperature): number {
    return (
        planckPerMetre(
            positive(wavelength.getValue(Length.Units.m), "Wavelength"),
            positive(temperature.getValue(Temperature.Units.k), "Temperature"),
        ) * 1e-9
    );
}

function dilution(radius: Length, distance: Length): number {
    const r = positive(radius.getValue(Length.Units.m), "Star radius"),
        d = positive(distance.getValue(Length.Units.m), "Distance");
    if (d <= r) throw new RangeError("Observer must be outside the star");
    return Math.PI * (r / d) ** 2;
}

/**
 * Spectral irradiance received from a spherical black-body star, on a surface that faces it:
 * E(lambda) = pi * B(lambda, T) * (R / D)^2.
 * The star is a uniform disc, without limb darkening or spectral lines. Nothing is absorbed on the way.
 * @param wavelength - Wavelength in vacuum.
 * @param temperature - Effective temperature of the star.
 * @param radius - Radius of the star.
 * @param distance - Distance from the centre of the star, larger than its radius.
 * @returns Irradiance in watts per square metre, per nanometre of wavelength.
 * @throws RangeError when an input is not positive or the observer is inside the star.
 */
export function blackbodySpectralIrradiance(
    wavelength: Length,
    temperature: Temperature,
    radius: Length,
    distance: Length,
): number {
    return planckSpectralRadiance(wavelength, temperature) * dilution(radius, distance);
}

/**
 * The same irradiance for a list of bands, each sampled at its centre.
 * Multiply a value by the band widthNm to approximate the power of the band in watts per square metre.
 * @param bands - Bands from createSpectralBands, or any list with centres in nanometres.
 * @param temperature - Effective temperature of the star.
 * @param radius - Radius of the star.
 * @param distance - Distance from the centre of the star, larger than its radius.
 * @returns A new array, one value per band and in the same order, in watts per square metre per nanometre.
 * @throws RangeError when an input is not positive or the observer is inside the star.
 */
export function blackbodyBandIrradiances(
    bands: readonly ISpectralBand[],
    temperature: Temperature,
    radius: Length,
    distance: Length,
): number[] {
    const kelvin = positive(temperature.getValue(Temperature.Units.k), "Temperature"),
        factor = dilution(radius, distance) * 1e-9;
    return bands.map((band) => planckPerMetre(positive(band.centreNm, "Band centre") * 1e-9, kelvin) * factor);
}

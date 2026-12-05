import { Length } from "@spacexr/quantia";

/**
 * One wavelength band. All values are nanometres. A band is sampled at its centre:
 * a spectral quantity "per band" is its value at centreNm.
 */
export interface ISpectralBand {
    /** Zero-based position in the list, counted from the shortest wavelength. */
    readonly index: number;
    /** Lower edge of the band, nanometres. */
    readonly lowerNm: number;
    /** Upper edge of the band, nanometres. */
    readonly upperNm: number;
    /** Midpoint of the band, nanometres. This is the sampling wavelength. */
    readonly centreNm: number;
    /** Width of the band, nanometres. */
    readonly widthNm: number;
}

/** Controls of the band list. Every field is optional. */
export interface ISpectralBandOptions {
    /** Number of bands, a positive integer. Defaults to DefaultSpectralBandCount. */
    count?: number;
    /** Lower edge of the first band. Defaults to DefaultSpectralRangeNm.lower, in nanometres. */
    lower?: Length;
    /** Upper edge of the last band. Defaults to DefaultSpectralRangeNm.upper, in nanometres. */
    upper?: Length;
}

/** Edges of a wavelength interval, nanometres. */
export interface ISpectralRangeNm {
    /** Lower edge, nanometres. */
    readonly lower: number;
    /** Upper edge, nanometres. */
    readonly upper: number;
}

/**
 * Default number of bands. It is the default of the atmosphere package (24, with 48 as its
 * finer setting), kept so that the star and the atmosphere use the same bands.
 */
export const DefaultSpectralBandCount = 24;

/** Default interval, 380 to 780 nm: the visible range sampled by the atmosphere package. */
export const DefaultSpectralRangeNm: ISpectralRangeNm = Object.freeze({ lower: 380, upper: 780 });

/**
 * Build equal-width bands over a wavelength interval, each sampled at its midpoint:
 * centre_i = lower + (i + 0.5) * (upper - lower) / count.
 * The count is free, so a result can be checked by doubling the number of bands.
 * @param options - Count and interval; defaults are 24 bands over 380 to 780 nm.
 * @returns A frozen list of frozen bands, ordered by increasing wavelength.
 * @throws RangeError when the count is not a positive integer or the interval is not positive and increasing.
 */
export function createSpectralBands(options: ISpectralBandOptions = {}): readonly ISpectralBand[] {
    const count = options.count ?? DefaultSpectralBandCount;
    const lower = options.lower ? options.lower.getValue(Length.Units.nm) : DefaultSpectralRangeNm.lower;
    const upper = options.upper ? options.upper.getValue(Length.Units.nm) : DefaultSpectralRangeNm.upper;
    if (!Number.isInteger(count) || count < 1) throw new RangeError("Band count must be a positive integer");
    if (!(lower > 0 && upper > lower)) throw new RangeError("Band interval must be positive and increasing");
    const step = (upper - lower) / count;
    return Object.freeze(
        Array.from({ length: count }, (_, index) =>
            Object.freeze({
                index,
                lowerNm: lower + index * step,
                upperNm: index === count - 1 ? upper : lower + (index + 1) * step,
                centreNm: lower + (index + 0.5) * step,
                widthNm: step,
            }),
        ),
    );
}

/** Explicit major-class index; the fields document the otherwise implicit mapped-type keys. */
export interface IHarvardClassificationIndex {
    /** O major spectral-class descriptor. */
    O: SpectralClass;
    /** B major spectral-class descriptor. */
    B: SpectralClass;
    /** A major spectral-class descriptor. */
    A: SpectralClass;
    /** F major spectral-class descriptor. */
    F: SpectralClass;
    /** G major spectral-class descriptor. */
    G: SpectralClass;
    /** K major spectral-class descriptor. */
    K: SpectralClass;
    /** M major spectral-class descriptor. */
    M: SpectralClass;
}

import { Temperature, Length, Mass, Luminosity } from "@spacexr/quantia";
import { QuantityBounds } from "./quantity-bounds";

/**
 * Supported Harvard major spectral class, ordered OBAFGKM from hotter to cooler.
 */
export type MKMajor = "O" | "B" | "A" | "F" | "G" | "K" | "M";
/**
 * Numeric spectral subtype in 0..9.9 for the supported parser.
 */
export type MKMinor = number;
/**
 * Supported luminosity class suffix; this is a limited grammar rather than the complete historical MK notation.
 */
export type MKLuminosity = "Ia+" | "I" | "II" | "III" | "IV" | "V" | "sd" | "D";
/**
 * Text spectral designation, such as G2V.
 */
export type MorganKeenanName = string;

/** Parsed OBAFGKM subtype and optional luminosity class; not a complete MK grammar. */
export class MorganKeenanClass {
    private static readonly pattern = /^([OBAFGKM])([0-9](?:\.[0-9])?)(Ia\+|III|II|IV|I|V|sd|D)?$/;
    /** Supported luminosity suffixes, not every historical spectral notation. */
    public static readonly LuminosityNames: MKLuminosity[] = ["Ia+", "I", "II", "III", "IV", "V", "sd", "D"];
    /** Parse an exact supported designation, returning undefined on invalid input. */
    public static Parse(str: string): MorganKeenanClass | undefined {
        const match = this.pattern.exec(str);
        return match
            ? new MorganKeenanClass(match[1] as MKMajor, Number(match[2]), match[3] as MKLuminosity | undefined)
            : undefined;
    }
    /** Store a supported major class, numeric subtype in 0..9.9, and optional suffix. */
    public constructor(
        /**
         * Constructor metadata: major. Units and interpretation follow the class contract.
         */
        public readonly major: MKMajor,
        /**
         * Constructor metadata: minor. Units and interpretation follow the class contract.
         */

        public readonly minor: MKMinor,
        /**
         * Luminosity suffix in MorganKeenanClass, or physical luminosity bounds in SpectralClass.
         */

        public readonly luminosity?: MKLuminosity,
    ) {
        if (
            !"OBAFGKM".includes(major) ||
            major.length !== 1 ||
            !Number.isFinite(minor) ||
            minor < 0 ||
            minor >= 10 ||
            Math.abs(minor * 10 - Math.round(minor * 10)) > 1e-10 ||
            (luminosity !== undefined && !MorganKeenanClass.LuminosityNames.includes(luminosity))
        )
            throw new RangeError("Invalid supported spectral designation");
        Object.freeze(this);
    }
    /** Canonical designation, for example G2V. */ public get fullName(): string {
        return this.major + this.minor + (this.luminosity ?? "");
    }
}

/* Most stars are currently classified under the Morgan–Keenan (MK) system using the letters O, B, A, F, G, K, and M,
 * a sequence from the hottest (O type) to the coolest (M type). Each letter class is then subdivided using a numeric
 * digit with 0 being hottest and 9 being coolest (e.g. A8, A9, F0, F1 form a sequence from hotter to cooler).
 * The sequence has been expanded with classes for other stars and star-like objects that do not fit in the classical
 * system, such as class D for white dwarfs and class C for carbon stars.
 * In the MK system, a luminosity class is added to the spectral class using Roman numerals. This is based on the width
 * of certain absorption lines in the star"s spectrum, which vary with the density of the atmosphere and so distinguish
 * giant stars from dwarfs. Luminosity class 0 or Ia+ stars for hypergiants, class I stars for supergiants, class II for
 * bright giants, class III for regular giants, class IV for sub-giants, class V for main-sequence stars, class sd for
 * sub-dwarfs, and class D for white dwarfs. The full spectral class for the Sun is then G2V, indicating a main-sequence
 * star with a temperature around 5,800 K.
 */
/**
 * Approximate OBAFGKM classification metadata, using explicit Quantia ranges. Colour labels and population fractions are descriptive data, not wavelength-resolved radiation. Descriptive ranges use QuantityBounds; an absent upper bound has no implied width. Temperature differences use Temperature.difference.
 */
export class SpectralClass {
    /**
     * Public O metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static O = new SpectralClass(
        "O",
        new QuantityBounds(new Temperature(30000, Temperature.Units.k), new Temperature(60000, Temperature.Units.k)),
        "blue",
        "blue",
        new QuantityBounds(new Mass(16, Mass.Units.Sm)),
        new QuantityBounds(new Length(6.6, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(30000, Luminosity.Units.Lsun)),
        "weak",
        0.00003,
    );

    /**
     * Public B metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static B = new SpectralClass(
        "B",
        new QuantityBounds(new Temperature(10000, Temperature.Units.k), new Temperature(30000, Temperature.Units.k)),
        "blue white",
        "deep blue white",
        new QuantityBounds(new Mass(2.1, Mass.Units.Sm), new Mass(16, Mass.Units.Sm)),
        new QuantityBounds(new Length(1.8, Length.Units.Sr), new Length(6.6, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(25, Luminosity.Units.Lsun), new Luminosity(30000, Luminosity.Units.Lsun)),
        "weak",
        0.13,
    );

    /**
     * Public A metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static A = new SpectralClass(
        "A",
        new QuantityBounds(new Temperature(7500, Temperature.Units.k), new Temperature(10000, Temperature.Units.k)),
        "white",
        "blue white",
        new QuantityBounds(new Mass(1.4, Mass.Units.Sm), new Mass(2.1, Mass.Units.Sm)),
        new QuantityBounds(new Length(1.4, Length.Units.Sr), new Length(1.8, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(5, Luminosity.Units.Lsun), new Luminosity(25, Luminosity.Units.Lsun)),
        "strong",
        0.6,
    );

    /**
     * Public F metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static F = new SpectralClass(
        "F",
        new QuantityBounds(new Temperature(6000, Temperature.Units.k), new Temperature(7500, Temperature.Units.k)),
        "yellow white",
        "white",
        new QuantityBounds(new Mass(1.04, Mass.Units.Sm), new Mass(1.4, Mass.Units.Sm)),
        new QuantityBounds(new Length(1.15, Length.Units.Sr), new Length(1.4, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(1.5, Luminosity.Units.Lsun), new Luminosity(5, Luminosity.Units.Lsun)),
        "medium",
        3,
    );

    /**
     * Public G metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static G = new SpectralClass(
        "G",
        new QuantityBounds(new Temperature(5200, Temperature.Units.k), new Temperature(6000, Temperature.Units.k)),
        "yellow",
        "yello white",
        new QuantityBounds(new Mass(0.8, Mass.Units.Sm), new Mass(1.04, Mass.Units.Sm)),
        new QuantityBounds(new Length(0.96, Length.Units.Sr), new Length(1.15, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(0.6, Luminosity.Units.Lsun), new Luminosity(1.5, Luminosity.Units.Lsun)),
        "weak",
        7.6,
    );

    /**
     * Public K metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static K = new SpectralClass(
        "K",
        new QuantityBounds(new Temperature(3700, Temperature.Units.k), new Temperature(5200, Temperature.Units.k)),
        "orange	pale",
        "yello orange",
        new QuantityBounds(new Mass(0.45, Mass.Units.Sm), new Mass(0.8, Mass.Units.Sm)),
        new QuantityBounds(new Length(0.7, Length.Units.Sr), new Length(0.96, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(0.08, Luminosity.Units.Lsun), new Luminosity(0.6, Luminosity.Units.Lsun)),
        "very weak",
        12.1,
    );

    /**
     * Public M metadata for SpectralClass. See the class contract for unit conventions.
     */
    public static M = new SpectralClass(
        "M",
        new QuantityBounds(new Temperature(2400, Temperature.Units.k), new Temperature(3700, Temperature.Units.k)),
        "red light",
        "orange red",
        new QuantityBounds(new Mass(0.08, Mass.Units.Sm), new Mass(0.45, Mass.Units.Sm)),
        new QuantityBounds(new Length(0, Length.Units.Sr), new Length(0.7, Length.Units.Sr)),
        new QuantityBounds(new Luminosity(0, Luminosity.Units.Lsun), new Luminosity(0.8, Luminosity.Units.Lsun)),
        "very weak",
        76.45,
    );

    /**
     * OBAFGKM class descriptors indexed by major class.
     */
    public static HarvardClassificationIndex: IHarvardClassificationIndex = {
        O: SpectralClass.O,
        B: SpectralClass.B,
        A: SpectralClass.A,
        F: SpectralClass.F,
        G: SpectralClass.G,
        K: SpectralClass.K,
        M: SpectralClass.M,
    };

    /**
     * Class descriptors ordered from hottest O to coolest M.
     */
    public static HarvardClassification: SpectralClass[] = [
        SpectralClass.O,
        SpectralClass.B,
        SpectralClass.A,
        SpectralClass.F,
        SpectralClass.G,
        SpectralClass.K,
        SpectralClass.M,
    ];

    /**
     * Descriptive lower/upper temperature bounds in kelvin. Use explicit Temperature differences for widths.
     */
    static TemperatureRange: QuantityBounds<Temperature> = new QuantityBounds(
        new Temperature(2400, Temperature.Units.k),
        new Temperature(60000, Temperature.Units.k),
    );

    /**
     * Select an approximate OBAFGKM descriptor. Numeric input means kelvin; a Quantia Temperature is explicitly converted to kelvin. Upper interval bounds are exclusive; unsupported temperatures return undefined.
     * @param temperature - Input interpreted according to the method and class unit conventions.
     * @returns Result described by this method; inputs are not mutated unless stated.
     */
    static ClassFromTemperature(temperature: Temperature | number): SpectralClass | undefined {
        const temp = new Temperature(
            temperature instanceof Temperature ? temperature.getValue(Temperature.Units.k) : temperature,
            Temperature.Units.k,
        );
        const c: SpectralClass[] = SpectralClass.HarvardClassification;

        for (let i = 0; i !== c.length; i++) {
            const sc: SpectralClass = c[i];
            const min: Temperature = sc.effectiveTemperature.min;
            const max: Temperature | undefined = sc.effectiveTemperature.max;
            if ((!min || min.value <= temp.value) && (!max || max.value > temp.value)) {
                return sc;
            }
        }

        return undefined;
    }

    /**
     * Store the documented SpectralClass values. Inputs use the units specified by the class contract.
     * @param name - Input interpreted according to the method and class unit conventions.
     * @param effectiveTemperature - Input interpreted according to the method and class unit conventions.
     * @param VegaRelativeColorLabel - Input interpreted according to the method and class unit conventions.
     * @param chromacityLabel - Input interpreted according to the method and class unit conventions.
     * @param mass - Input interpreted according to the method and class unit conventions.
     * @param radius - Input interpreted according to the method and class unit conventions.
     * @param luminosity - Input interpreted according to the method and class unit conventions.
     * @param hydrogenLine - Input interpreted according to the method and class unit conventions.
     * @param fractionOfStars - Input interpreted according to the method and class unit conventions.
     */
    public constructor(
        /**
         * Major Harvard spectral class, OBAFGKM.
         */
        public name: MKMajor,
        /**
         * Descriptive temperature bounds with explicit kelvin values.
         */
        public effectiveTemperature: QuantityBounds<Temperature>,
        /**
         * Descriptive colour label relative to Vega; not a radiometric spectrum.
         */
        public VegaRelativeColorLabel: string,
        /**
         * Descriptive chromaticity label, not a physical emission model.
         */
        public chromacityLabel: string,
        /**
         * Descriptive mass bounds in Quantia units; an absent upper bound is unknown.
         */
        public mass: QuantityBounds<Mass>,
        /**
         * Descriptive radius bounds in Quantia units; an absent upper bound is unknown.
         */
        public radius: QuantityBounds<Length>,
        /**
         * Luminosity suffix in MorganKeenanClass, or physical luminosity bounds in SpectralClass.
         */
        public luminosity: QuantityBounds<Luminosity>,
        /**
         * Descriptive strength of hydrogen spectral lines.
         */
        public hydrogenLine: string,
        /**
         * Illustrative catalogue population fraction, not a normalized sampling model.
         */
        public fractionOfStars: number,
    ) {}
}

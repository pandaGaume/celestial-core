import { Acceleration, Density, Length, MolarMass, Pressure, Temperature } from "@spacexr/quantia";
import { frozenCopy as frozen } from "./frozen-copy";
import { PhysicalConstants } from "./physical-constants";

/**
 * One gas of a slice. This package says what the air is made of; it holds no optical coefficient.
 * Scattering cross sections and refractive indices belong to the atmosphere package.
 */
export interface IGasComponent {
    /** Stable chemical identifier, such as N2 or CO2. Unique within a slice. */
    readonly speciesId: string;
    /** Proportion of the molecules that are this gas (mole fraction). Dimensionless, not negative. Fractions of a slice are normalized by their sum. */
    readonly moleFraction: number;
    /** Mass of one mole of this gas. */
    readonly molarMass: MolarMass;
}

/**
 * Dust or other particles of a slice: what they are and how many. No optical property.
 * How the particles spread with altitude inside a slice is not decided yet, so only the amount
 * at the base of the slice is declared and no function derives a dust profile.
 */
export interface IParticulateDeclaration {
    /** Stable particulate identifier. Unique within a slice. */
    readonly particulateId: string;
    /** Human-readable label. */
    readonly displayName: string;
    /** Number of particles per cubic metre at the base of the slice. Not negative. */
    readonly numberDensityAtBasePerM3: number;
    /** Median radius of the particles, when a size distribution is known. */
    readonly medianRadius?: Length;
    /** Standard deviation of the natural logarithm of the radius, for a lognormal size distribution. Dimensionless. */
    readonly logRadiusSigma?: number;
    /** Density of the material the particles are made of. */
    readonly materialDensity?: Density;
    /** Where the values come from. */
    readonly source: string;
}

/**
 * A declared layer of an atmosphere: a slice of altitude. Altitudes are heights above the
 * reference ellipsoid of the body. The temperature is not a single value: it starts at
 * baseTemperature and changes linearly with altitude,
 * T(h) = baseTemperature + temperatureGradientKelvinPerMetre * (h - base).
 * The pressure is not declared per slice: it is deduced (see AtmosphereProfile).
 */
export interface IAtmosphereSlice {
    /** Altitude of the base of the slice. May be negative, below the reference ellipsoid. */
    readonly base: Length;
    /**
     * Altitude of the top of the slice, above its base. It may be absent on the last slice only,
     * which then has no declared upper limit; this requires a gradient that is not negative.
     */
    readonly top?: Length;
    /** Temperature at the base of the slice. */
    readonly baseTemperature: Temperature;
    /** Temperature gradient in kelvin per metre, positive when the air warms with altitude. Zero for an isothermal slice. */
    readonly temperatureGradientKelvinPerMetre: number;
    /** Gases of the slice and their proportions. At least one. */
    readonly gases: readonly IGasComponent[];
    /** Particles of the slice. Empty when none is declared. */
    readonly particulates: readonly IParticulateDeclaration[];
}

/**
 * The atmosphere declared with a body, as contiguous slices ordered from the lowest.
 * A body declared without air has no slice and a zero base pressure. This differs from a body
 * whose atmosphere is simply not declared, for which the catalogue entry has no descriptor.
 */
export interface IAtmosphereDescriptor {
    /** Pressure at the base of the first slice: the only declared pressure. Zero when there is no slice. */
    readonly basePressure: Pressure;
    /** Slices from the lowest to the highest. Each one starts where the previous one ends. */
    readonly slices: readonly IAtmosphereSlice[];
    /** Where the values come from. */
    readonly source: string;
}

/** One slice with plain SI numbers and its deduced base pressure, ready for numeric evaluation. */
export interface IResolvedAtmosphereSlice {
    /** Altitude of the base, metres. */
    readonly baseMetres: number;
    /** Altitude of the top, metres. Infinity when the slice has no declared upper limit. */
    readonly topMetres: number;
    /** Temperature at the base, kelvin. */
    readonly baseTemperatureKelvin: number;
    /** Temperature gradient, kelvin per metre, positive when the air warms with altitude. */
    readonly temperatureGradientKelvinPerMetre: number;
    /** Pressure at the base, pascals. Declared for the first slice, deduced for the others. */
    readonly basePressurePascals: number;
    /** Mean molar mass of the gas mixture, kilograms per mole. */
    readonly meanMolarMassKgPerMole: number;
}

const contiguityTolerance = 1e-9;

function finite(value: number, label: string): number {
    if (!Number.isFinite(value)) throw new RangeError(label + " must be finite");
    return value;
}

/**
 * Mean molar mass of a gas mixture: the sum of fraction times molar mass, divided by the sum of fractions.
 * @param gases - Gases of one slice.
 * @returns A new MolarMass in kilograms per mole.
 * @throws RangeError when a fraction is negative, a molar mass is not positive, or all fractions are zero.
 */
export function meanMolarMass(gases: readonly IGasComponent[]): MolarMass {
    let weighted = 0,
        total = 0;
    for (const gas of gases) {
        const mass = gas.molarMass.getValue(MolarMass.Units.kgpmol);
        if (!(gas.moleFraction >= 0 && Number.isFinite(gas.moleFraction)))
            throw new RangeError("Mole fraction must be finite and not negative: " + gas.speciesId);
        if (!(mass > 0)) throw new RangeError("Molar mass must be positive: " + gas.speciesId);
        weighted += gas.moleFraction * mass;
        total += gas.moleFraction;
    }
    if (!(total > 0)) throw new RangeError("A slice requires at least one gas with a positive fraction");
    return new MolarMass(weighted / total, MolarMass.Units.kgpmol);
}

function checkUnique(ids: readonly string[], label: string): void {
    const seen = new Set<string>();
    for (const id of ids) {
        if (!id.trim()) throw new TypeError(label + " identifier is empty");
        if (seen.has(id)) throw new TypeError("Duplicate " + label + " identifier: " + id);
        seen.add(id);
    }
}

function checkParticulate(particulate: IParticulateDeclaration): void {
    if (!particulate.displayName.trim() || !particulate.source.trim())
        throw new TypeError("A particulate requires a label and a source: " + particulate.particulateId);
    if (!(particulate.numberDensityAtBasePerM3 >= 0 && Number.isFinite(particulate.numberDensityAtBasePerM3)))
        throw new RangeError("Particle number density must be finite and not negative");
    if (particulate.medianRadius && !(particulate.medianRadius.getValue(Length.Units.m) > 0))
        throw new RangeError("Particle median radius must be positive");
    if (
        particulate.logRadiusSigma !== undefined &&
        !(particulate.logRadiusSigma >= 0 && Number.isFinite(particulate.logRadiusSigma))
    )
        throw new RangeError("Particle size spread must be finite and not negative");
    if (particulate.materialDensity && !(particulate.materialDensity.getValue(Density.Units.kgpm3) > 0))
        throw new RangeError("Particle material density must be positive");
}

/** Validate a descriptor and return its slices as SI numbers, without pressures. */
function resolveThermalStructure(
    atmosphere: IAtmosphereDescriptor,
): Omit<IResolvedAtmosphereSlice, "basePressurePascals">[] {
    if (!atmosphere.source.trim()) throw new TypeError("An atmosphere requires a source");
    const pressure = atmosphere.basePressure.getValue(Pressure.Units.Pa);
    if (!(pressure >= 0)) throw new RangeError("Base pressure must not be negative");
    if (atmosphere.slices.length === 0) {
        if (pressure !== 0) throw new RangeError("An atmosphere without slices requires a zero base pressure");
        return [];
    }
    if (pressure === 0) throw new RangeError("An atmosphere with slices requires a positive base pressure");
    return atmosphere.slices.map((slice, index) => {
        const last = index === atmosphere.slices.length - 1;
        const baseMetres = finite(slice.base.getValue(Length.Units.m), "Slice base"),
            baseTemperatureKelvin = slice.baseTemperature.getValue(Temperature.Units.k),
            gradient = finite(slice.temperatureGradientKelvinPerMetre, "Temperature gradient");
        if (!(baseTemperatureKelvin > 0)) throw new RangeError("Slice base temperature must be positive");
        let topMetres = Infinity;
        if (slice.top) {
            topMetres = finite(slice.top.getValue(Length.Units.m), "Slice top");
            if (!(topMetres > baseMetres)) throw new RangeError("Slice top must be above its base");
            if (!(baseTemperatureKelvin + gradient * (topMetres - baseMetres) > 0))
                throw new RangeError("Temperature must stay positive up to the slice top");
        } else if (!last) throw new TypeError("Only the last slice may have no top");
        else if (gradient < 0) throw new RangeError("A slice without a top requires a gradient that is not negative");
        if (index > 0) {
            const below = atmosphere.slices[index - 1].top!.getValue(Length.Units.m);
            if (Math.abs(baseMetres - below) > contiguityTolerance * Math.max(1, Math.abs(below)))
                throw new RangeError("A slice must start where the previous slice ends");
        }
        checkUnique(
            slice.gases.map((gas) => gas.speciesId),
            "gas",
        );
        checkUnique(
            slice.particulates.map((particulate) => particulate.particulateId),
            "particulate",
        );
        slice.particulates.forEach(checkParticulate);
        return {
            baseMetres,
            topMetres,
            baseTemperatureKelvin,
            temperatureGradientKelvinPerMetre: gradient,
            meanMolarMassKgPerMole: meanMolarMass(slice.gases).getValue(MolarMass.Units.kgpmol),
        };
    });
}

/**
 * Pressure inside a slice, from the balance between the pressure and the weight of the air
 * (hydrostatic equilibrium) for an ideal gas under a constant gravity g:
 * P(h) = P_k * (T(h) / T_k)^(-g M / (R G)) when the gradient G is not zero,
 * P(h) = P_k * exp(-(h - h_k) g M / (R T_k)) when it is zero,
 * with M the mean molar mass and R the molar gas constant (g M / R equals g m / k_B per molecule).
 * Both cases are P_k * exp(-(g M / R) * I), where I is the integral of dh / T from the base.
 */
function pressureInSlice(slice: IResolvedAtmosphereSlice, altitudeMetres: number, gravity: number): number {
    const rise = altitudeMetres - slice.baseMetres,
        gradient = slice.temperatureGradientKelvinPerMetre;
    const integral =
        gradient === 0
            ? rise / slice.baseTemperatureKelvin
            : Math.log1p((gradient * rise) / slice.baseTemperatureKelvin) / gradient;
    return (
        slice.basePressurePascals *
        Math.exp((-gravity * slice.meanMolarMassKgPerMole * integral) / PhysicalConstants.molarGas)
    );
}

/**
 * Deduce the pressure at the base of every slice from the single declared pressure:
 * the base pressure of a slice is the pressure at the top of the slice below.
 * This is the default for a point the project has not decided. To declare a pressure
 * per slice instead, read it here: nothing else depends on how base pressures are obtained.
 */
function chainBasePressures(
    thermal: readonly Omit<IResolvedAtmosphereSlice, "basePressurePascals">[],
    basePressurePascals: number,
    gravity: number,
): IResolvedAtmosphereSlice[] {
    const resolved: IResolvedAtmosphereSlice[] = [];
    let pressure = basePressurePascals;
    for (const slice of thermal) {
        const current = Object.freeze({ ...slice, basePressurePascals: pressure });
        resolved.push(current);
        if (Number.isFinite(current.topMetres)) pressure = pressureInSlice(current, current.topMetres, gravity);
    }
    return resolved;
}

function findSlice<T extends { baseMetres: number; topMetres: number }>(slices: readonly T[], altitudeMetres: number) {
    for (let index = 0; index < slices.length; index++) {
        const slice = slices[index];
        // The base is inside the slice and the top belongs to the next one, except for the last slice.
        if (
            altitudeMetres >= slice.baseMetres &&
            (altitudeMetres < slice.topMetres || (index === slices.length - 1 && altitudeMetres === slice.topMetres))
        )
            return index;
    }
    return -1;
}

/**
 * Validate and copy a declaration into an immutable descriptor. Quantities are cloned and frozen.
 * @param values - Declared atmosphere with explicit Quantia units.
 * @returns An independent, deeply frozen descriptor.
 * @throws RangeError for a value out of range, a gap or overlap between slices, or a temperature that reaches zero.
 * @throws TypeError for a missing source or label, a duplicate identifier, or a missing top below the last slice.
 */
export function createAtmosphereDescriptor(values: IAtmosphereDescriptor): IAtmosphereDescriptor {
    resolveThermalStructure(values);
    return Object.freeze({
        basePressure: frozen(values.basePressure),
        slices: Object.freeze(
            values.slices.map((slice) =>
                Object.freeze({
                    base: frozen(slice.base),
                    ...(slice.top ? { top: frozen(slice.top) } : {}),
                    baseTemperature: frozen(slice.baseTemperature),
                    temperatureGradientKelvinPerMetre: slice.temperatureGradientKelvinPerMetre,
                    gases: Object.freeze(
                        slice.gases.map((gas) => Object.freeze({ ...gas, molarMass: frozen(gas.molarMass) })),
                    ),
                    particulates: Object.freeze(
                        slice.particulates.map((particulate) =>
                            Object.freeze({
                                ...particulate,
                                ...(particulate.medianRadius ? { medianRadius: frozen(particulate.medianRadius) } : {}),
                                ...(particulate.materialDensity
                                    ? { materialDensity: frozen(particulate.materialDensity) }
                                    : {}),
                            }),
                        ),
                    ),
                }),
            ),
        ),
        source: values.source,
    });
}

/** Temperature, pressure and number density of the declared air at one altitude. */
export class AtmosphereState {
    /**
     * Store one evaluated state; the instance is frozen.
     * @param altitudeMetres - Height above the reference ellipsoid, metres.
     * @param sliceIndex - Zero-based index of the slice that contains the altitude.
     * @param temperatureKelvin - Temperature, kelvin.
     * @param pressurePascals - Pressure, pascals.
     * @param numberDensityPerM3 - Number of molecules per cubic metre.
     */
    public constructor(
        /** Height above the reference ellipsoid, metres. */
        public readonly altitudeMetres: number,
        /** Zero-based index of the slice that contains the altitude. */
        public readonly sliceIndex: number,
        /** Temperature, kelvin. */
        public readonly temperatureKelvin: number,
        /** Pressure, pascals. */
        public readonly pressurePascals: number,
        /** Number of gas molecules per cubic metre, N = P / (k_B T). */
        public readonly numberDensityPerM3: number,
    ) {
        Object.freeze(this);
    }
    /** Altitude as a new Quantia length in metres. */
    public get altitude(): Length {
        return new Length(this.altitudeMetres, Length.Units.m);
    }
    /** Temperature as a new Quantia temperature in kelvin. */
    public get temperature(): Temperature {
        return new Temperature(this.temperatureKelvin, Temperature.Units.k);
    }
    /** Pressure as a new Quantia pressure in pascals. */
    public get pressure(): Pressure {
        return new Pressure(this.pressurePascals, Pressure.Units.Pa);
    }
}

/**
 * Vertical profile of a declared atmosphere under a constant gravity. It resolves the slices
 * once, then answers at any altitude. Numeric methods take metres and return SI numbers.
 *
 * Model and limits, the same for every body:
 * - ideal gas in hydrostatic equilibrium, with the closed forms of pressureInSlice;
 * - gravity does not decrease with altitude. This holds while the altitude is small compared
 *   with the radius of the body; with a constant gravity the altitude plays the role of a
 *   geopotential altitude;
 * - the composition is uniform inside a slice, and the profile does not depend on latitude;
 * - outside the declared slices nothing is declared, so every method returns undefined there.
 *   An airless body has no slice: every altitude is outside.
 */
export class AtmosphereProfile {
    /** Slices with their deduced base pressures, from the lowest. Frozen. */
    public readonly slices: readonly IResolvedAtmosphereSlice[];
    /** Constant gravity used by the profile, metres per second squared. */
    public readonly gravityMetresPerSecondSquared: number;

    /**
     * Validate the declaration and deduce the base pressure of every slice.
     * @param atmosphere - Declared atmosphere.
     * @param gravity - Gravity of the body, strictly positive, taken as constant with altitude.
     * @throws RangeError or TypeError for an invalid declaration, and RangeError for a gravity that is not positive.
     */
    public constructor(atmosphere: IAtmosphereDescriptor, gravity: Acceleration) {
        const g = gravity.getValue(Acceleration.Units.mps2);
        if (!(g > 0)) throw new RangeError("Gravity must be positive");
        this.gravityMetresPerSecondSquared = g;
        this.slices = Object.freeze(
            chainBasePressures(
                resolveThermalStructure(atmosphere),
                atmosphere.basePressure.getValue(Pressure.Units.Pa),
                g,
            ),
        );
        Object.freeze(this);
    }
    /** True when the declaration has no slice: the body is declared without air. */
    public get isAirless(): boolean {
        return this.slices.length === 0;
    }
    /**
     * Index of the slice that contains an altitude. The base of a slice belongs to it; its top belongs
     * to the next slice, except the top of the last slice.
     * @param altitudeMetres - Height above the reference ellipsoid, metres.
     * @returns The zero-based index, or -1 outside the declared slices.
     */
    public sliceIndexAt(altitudeMetres: number): number {
        return findSlice(this.slices, altitudeMetres);
    }
    /**
     * Temperature T(h) = T_k + G_k (h - h_k).
     * @param altitudeMetres - Height above the reference ellipsoid, metres.
     * @returns Kelvin, or undefined outside the declared slices.
     */
    public temperatureKelvinAt(altitudeMetres: number): number | undefined {
        const slice = this.slices[this.sliceIndexAt(altitudeMetres)];
        return slice && temperatureInSlice(slice, altitudeMetres);
    }
    /**
     * Pressure from hydrostatic equilibrium, continuous across slices.
     * @param altitudeMetres - Height above the reference ellipsoid, metres.
     * @returns Pascals, or undefined outside the declared slices.
     */
    public pressurePascalsAt(altitudeMetres: number): number | undefined {
        const slice = this.slices[this.sliceIndexAt(altitudeMetres)];
        return slice && pressureInSlice(slice, altitudeMetres, this.gravityMetresPerSecondSquared);
    }
    /**
     * Number of gas molecules per cubic metre, N(h) = P(h) / (k_B T(h)).
     * @param altitudeMetres - Height above the reference ellipsoid, metres.
     * @returns Molecules per cubic metre, or undefined outside the declared slices.
     */
    public numberDensityPerM3At(altitudeMetres: number): number | undefined {
        return this.stateAtMetres(altitudeMetres)?.numberDensityPerM3;
    }
    /**
     * The three values at once, with Quantia getters.
     * @param altitude - Height above the reference ellipsoid.
     * @returns The state, or undefined outside the declared slices.
     */
    public stateAt(altitude: Length): AtmosphereState | undefined {
        return this.stateAtMetres(altitude.getValue(Length.Units.m));
    }
    private stateAtMetres(altitudeMetres: number): AtmosphereState | undefined {
        const index = this.sliceIndexAt(altitudeMetres);
        if (index < 0) return undefined;
        const slice = this.slices[index];
        const temperature = temperatureInSlice(slice, altitudeMetres),
            pressure = pressureInSlice(slice, altitudeMetres, this.gravityMetresPerSecondSquared);
        return new AtmosphereState(
            altitudeMetres,
            index,
            temperature,
            pressure,
            pressure / (PhysicalConstants.boltzmann * temperature),
        );
    }
}

function temperatureInSlice(
    slice: Pick<IResolvedAtmosphereSlice, "baseMetres" | "baseTemperatureKelvin" | "temperatureGradientKelvinPerMetre">,
    altitudeMetres: number,
): number {
    return slice.baseTemperatureKelvin + slice.temperatureGradientKelvinPerMetre * (altitudeMetres - slice.baseMetres);
}

/**
 * Temperature of the declared air at an altitude. It depends on the slices only, not on gravity.
 * @param atmosphere - Declared atmosphere.
 * @param altitude - Height above the reference ellipsoid.
 * @returns A new Temperature in kelvin, or undefined outside the declared slices.
 */
export function atmosphereTemperatureAt(atmosphere: IAtmosphereDescriptor, altitude: Length): Temperature | undefined {
    const thermal = resolveThermalStructure(atmosphere),
        metres = altitude.getValue(Length.Units.m),
        slice = thermal[findSlice(thermal, metres)];
    return slice && new Temperature(temperatureInSlice(slice, metres), Temperature.Units.k);
}

/**
 * Pressure of the declared air at an altitude, deduced from the temperature, the gravity and the composition.
 * @param atmosphere - Declared atmosphere.
 * @param gravity - Gravity of the body, taken as constant with altitude.
 * @param altitude - Height above the reference ellipsoid.
 * @returns A new Pressure in pascals, or undefined outside the declared slices.
 */
export function atmospherePressureAt(
    atmosphere: IAtmosphereDescriptor,
    gravity: Acceleration,
    altitude: Length,
): Pressure | undefined {
    return new AtmosphereProfile(atmosphere, gravity).stateAt(altitude)?.pressure;
}

/**
 * Number of gas molecules per cubic metre at an altitude. Quantia has no quantity for a number
 * density, so the result is a plain number.
 * @param atmosphere - Declared atmosphere.
 * @param gravity - Gravity of the body, taken as constant with altitude.
 * @param altitude - Height above the reference ellipsoid.
 * @returns Molecules per cubic metre, or undefined outside the declared slices.
 */
export function atmosphereNumberDensityAt(
    atmosphere: IAtmosphereDescriptor,
    gravity: Acceleration,
    altitude: Length,
): number | undefined {
    return new AtmosphereProfile(atmosphere, gravity).stateAt(altitude)?.numberDensityPerM3;
}

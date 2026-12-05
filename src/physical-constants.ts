/** Physical constants shared by the stellar emission and atmosphere equations, in SI units. */
export interface IPhysicalConstants {
    /** Planck constant h, joule seconds. Exact by the 2019 definition of the SI. */
    readonly planck: number;
    /** Speed of light in vacuum c, metres per second. Exact by the 2019 definition of the SI. */
    readonly speedOfLight: number;
    /** Boltzmann constant k_B, joules per kelvin. Exact by the 2019 definition of the SI. */
    readonly boltzmann: number;
    /** Avogadro constant N_A, entities per mole. Exact by the 2019 definition of the SI. */
    readonly avogadro: number;
    /** Molar gas constant R = k_B * N_A, joules per mole per kelvin. Derived, exact. */
    readonly molarGas: number;
    /** Stefan-Boltzmann constant sigma = 2 pi^5 k_B^4 / (15 h^3 c^2), watts per square metre per kelvin^4. Derived. */
    readonly stefanBoltzmann: number;
}

const planck = 6.62607015e-34;
const speedOfLight = 299792458;
const boltzmann = 1.380649e-23;
const avogadro = 6.02214076e23;

/**
 * The four defining constants come from the SI Brochure, 9th edition (BIPM, 2019),
 * https://www.bipm.org/en/publications/si-brochure . The two derived constants are computed
 * from them, so no rounded literal is introduced.
 */
export const PhysicalConstants: IPhysicalConstants = Object.freeze({
    planck,
    speedOfLight,
    boltzmann,
    avogadro,
    molarGas: boltzmann * avogadro,
    stefanBoltzmann: (2 * Math.PI ** 5 * boltzmann ** 4) / (15 * planck ** 3 * speedOfLight ** 2),
});

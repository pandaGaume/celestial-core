import type { IRotationPeriodicTerm } from "./rotation-model";

/**
 * One row of a kernel series: argument at J2000 (deg), rate of the argument (deg per Julian century),
 * then the amplitudes (deg) on the pole right ascension, the pole declination and the prime meridian.
 */
type KernelTerm = readonly [phase: number, rate: number, alpha: number, delta: number, W: number];

function terms(...rows: KernelTerm[]): readonly IRotationPeriodicTerm[] {
    return Object.freeze(rows.map(([phase, rate, alpha, delta, W]) => Object.freeze({ phase, rate, alpha, delta, W })));
}

/**
 * Periodic terms of the catalogue rotation models, read in the NASA NAIF planetary constants kernels.
 * Each row joins one "nutation precession angle" of the kernel with the coefficients the kernel gives
 * to a body for that angle: right ascension and prime meridian use the sine, declination uses the cosine.
 * Source for every body but Phobos and Deimos: pck00011.tpc of 27 December 2022,
 * https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc.
 * Source for Phobos and Deimos: pck00010.tpc of 21 October 2011,
 * https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00010.tpc.
 * The quadratic prime-meridian terms of the kernels are left out: -1.4e-12 d^2 degrees for the Moon,
 * 8.864 T^2 for Phobos and -0.52 T^2 for Deimos, with d in days and T in Julian centuries from J2000.
 */
export const KernelRotationTerms = Object.freeze({
    Mercury: terms(
        [174.7910857, 149472.53587500003, 0, 0, 0.01067257],
        [349.5821714, 298945.07175000006, 0, 0, -0.00112309],
        [164.3732571, 448417.60762500006, 0, 0, -0.0001104],
        [339.1643429, 597890.1435000001, 0, 0, -0.00002539],
        [153.9554286, 747362.679375, 0, 0, -0.00000571],
    ),
    Moon: terms(
        [125.045, -1935.5364525, -3.8787, 1.5419, 3.561],
        [250.089, -3871.072905, -0.1204, 0.0239, 0.1208],
        [260.008, 475263.3328725, 0.07, -0.0278, -0.0642],
        [176.625, 487269.629985, -0.0172, 0.0068, 0.0158],
        [357.529, 35999.0509575, 0, 0, 0.0252],
        [311.589, 964468.49931, 0.0072, -0.0029, -0.0066],
        [134.963, 477198.869325, 0, 0.0009, -0.0047],
        [276.617, 12006.300765, 0, 0, -0.0046],
        [34.226, 63863.5132425, 0, 0, 0.0028],
        [15.134, -5806.6093575, -0.0052, 0.0008, 0.0052],
        [119.743, 131.84064, 0, 0, 0.004],
        [239.961, 6003.1503825, 0, 0, 0.0019],
        [25.053, 473327.79642, 0.0043, -0.0009, -0.0044],
    ),
    Phobos: terms([169.51, -15916.2801, 1.79, -1.08, -1.42], [192.93, 41215163.19675, 0, 0, -0.78]),
    Deimos: terms([53.47, -662.965275, 2.98, -1.78, -2.58], [36.53, 662.965275, 0, 0, 0.19]),
    Jupiter: terms(
        [99.360714, 4850.4046, 0.000117, 0.00005, 0],
        [175.895369, 1191.9605, 0.000938, 0.000404, 0],
        [300.323162, 262.5475, 0.001432, 0.000617, 0],
        [114.012305, 6070.2476, 0.00003, -0.000013, 0],
        [49.511251, 64.3, 0.00215, 0.000926, 0],
    ),
    Io: terms([283.9, 4850.7, 0.094, 0.04, -0.085], [355.8, 1191.3, 0.024, 0.011, -0.022]),
    Europa: terms(
        [355.8, 1191.3, 1.086, 0.468, -0.98],
        [119.9, 262.1, 0.06, 0.026, -0.054],
        [229.8, 64.3, 0.015, 0.007, -0.014],
        [352.25, 2382.6, 0.009, 0.002, -0.008],
    ),
    Ganymede: terms(
        [355.8, 1191.3, -0.037, -0.016, 0.033],
        [119.9, 262.1, 0.431, 0.186, -0.389],
        [229.8, 64.3, 0.091, 0.039, -0.082],
    ),
    Callisto: terms(
        [119.9, 262.1, -0.068, -0.029, 0.061],
        [229.8, 64.3, 0.59, 0.254, -0.533],
        [113.35, 6070, 0.01, -0.004, -0.009],
    ),
    Mimas: terms([177.4, -36505.5, 13.56, -1.53, -13.48], [316.45, 506.2, 0, 0, -44.85]),
    Tethys: terms([300, -7225.9, 9.66, -1.09, -9.6], [316.45, 506.2, 0, 0, 2.23]),
    Rhea: terms([345.2, -1016.3, 3.1, -0.35, -3.08]),
    Miranda: terms(
        [102.23, -2024.22, 4.41, 4.25, 1.15],
        [316.41, 2863.96, 0, 0, -1.27],
        [204.46, -4048.44, -0.04, -0.02, -0.09],
        [632.82, 5727.92, 0, 0, 0.15],
    ),
    Ariel: terms([316.41, 2863.96, 0, 0, 0.05], [304.01, -51.94, 0.29, 0.28, 0.08]),
    Umbriel: terms([316.41, 2863.96, 0, 0, -0.09], [308.71, -93.17, 0.21, 0.2, 0.06]),
    Titania: terms([340.82, -75.32, 0.29, 0.28, 0.08]),
    Oberon: terms([259.14, -504.81, 0.16, 0.16, 0.04]),
    Neptune: terms([357.85, 52.316, 0.7, -0.51, -0.48]),
    Triton: terms(
        [177.85, 52.316, -32.35, 22.55, 22.25],
        [355.7, 104.632, -6.28, 2.1, 6.73],
        [533.55, 156.948, -2.08, 0.55, 2.05],
        [711.4, 209.264, -0.74, 0.16, 0.74],
        [889.25, 261.58, -0.28, 0.05, 0.28],
        [1067.1, 313.896, -0.11, 0.02, 0.11],
        [1244.95, 366.212, -0.07, 0.01, 0.05],
        [1422.8, 418.528, -0.02, 0, 0.02],
        [1600.65, 470.844, -0.01, 0, 0.01],
    ),
});

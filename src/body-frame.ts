import { Scalar } from "@spacexr/quantia";
import { RotationModel, type IRotationOrientation } from "./rotation-model";
import { JulianDate } from "./time";
import type { IVector3 } from "./types";

/**
 * Unit axes of the body-fixed frame of a rotating body, expressed in the ecliptic J2000 frame
 * of the ephemeris. The frame turns with the body and follows the IAU convention:
 * - origin at the centre of the body;
 * - Z along the spin axis, toward the pole given by the rotation model (north);
 * - X in the equator of the body, through the prime meridian (longitude zero);
 * - Y completes a right-handed frame, so it points at longitude 90 degrees east.
 * For the Earth this is the usual Earth-centred, Earth-fixed frame (ECEF), with a polar Z axis.
 */
export interface IBodyFixedAxes {
    /** Unit X axis: equator and prime meridian. Dimensionless, ecliptic J2000 components. */
    readonly x: IVector3;
    /** Unit Y axis: equator, 90 degrees east of X. Dimensionless, ecliptic J2000 components. */
    readonly y: IVector3;
    /** Unit Z axis: the spin axis. Dimensionless, ecliptic J2000 components. */
    readonly z: IVector3;
}

const OBLIQUITY_COSINE = Math.cos(RotationModel.EclipticObliquityJ2000 * Scalar.DEG2RAD);
const OBLIQUITY_SINE = Math.sin(RotationModel.EclipticObliquityJ2000 * Scalar.DEG2RAD);

/** Rotate equatorial J2000 components into ecliptic J2000, about the shared X axis. */
function equatorialToEcliptic(x: number, y: number, z: number): IVector3 {
    return { x, y: y * OBLIQUITY_COSINE + z * OBLIQUITY_SINE, z: -y * OBLIQUITY_SINE + z * OBLIQUITY_COSINE };
}

/**
 * Orientation of a body at a date, from its pole and prime-meridian model.
 * The date handling matches the ephemeris: a Date is a UTC approximation, no light-time is applied.
 * @param rotation - Pole and prime-meridian model of the body.
 * @param instant - Date of evaluation.
 * @returns Three orthonormal axes in ecliptic J2000 components.
 */
export function computeBodyFixedAxes(rotation: RotationModel, instant: Date | JulianDate): IBodyFixedAxes {
    const jd = instant instanceof JulianDate ? instant : JulianDate.fromUtcDate(instant);
    return bodyFixedAxesFromOrientation(rotation.orientationAt(jd.daysSinceJ2000));
}

/**
 * Body-fixed axes from an orientation that is already evaluated, so that one evaluation of a rotation
 * model serves every use of it at a date.
 * The node Q is where the equator of the body crosses the equator of J2000 going north,
 * at the right ascension of the pole plus 90 degrees. The prime meridian is W degrees east of Q,
 * measured along the equator of the body. With the pole p and the node q:
 * X = cos(W) q + sin(W) (p x q), Y = p x X, Z = p.
 * @param orientation - Pole and prime-meridian angles from RotationModel.orientationAt, degrees.
 * @returns Three orthonormal axes in ecliptic J2000 components.
 */
export function bodyFixedAxesFromOrientation(orientation: IRotationOrientation): IBodyFixedAxes {
    const alpha = orientation.poleRightAscensionDegrees * Scalar.DEG2RAD,
        delta = orientation.poleDeclinationDegrees * Scalar.DEG2RAD,
        w = orientation.primeMeridianDegrees * Scalar.DEG2RAD;
    const ca = Math.cos(alpha),
        sa = Math.sin(alpha),
        cd = Math.cos(delta),
        sd = Math.sin(delta),
        cw = Math.cos(w),
        sw = Math.sin(w);
    // Equatorial J2000 components: pole p, node q = (-sin a, cos a, 0), and m = p x q.
    const q = [-sa, ca, 0],
        m = [-sd * ca, -sd * sa, cd];
    return Object.freeze({
        x: Object.freeze(equatorialToEcliptic(cw * q[0] + sw * m[0], cw * q[1] + sw * m[1], cw * q[2] + sw * m[2])),
        y: Object.freeze(equatorialToEcliptic(cw * m[0] - sw * q[0], cw * m[1] - sw * q[1], cw * m[2] - sw * q[2])),
        z: Object.freeze(equatorialToEcliptic(cd * ca, cd * sa, sd)),
    });
}

/**
 * Express an ecliptic J2000 vector in the body-fixed frame. The unit and length of the vector are kept.
 * @param vector - Components in ecliptic J2000.
 * @param axes - Body-fixed axes from computeBodyFixedAxes.
 * @returns A new vector with body-fixed components.
 */
export function eclipticToBodyFixed(vector: IVector3, axes: IBodyFixedAxes): IVector3 {
    const dot = (axis: IVector3) => vector.x * axis.x + vector.y * axis.y + vector.z * axis.z;
    return { x: dot(axes.x), y: dot(axes.y), z: dot(axes.z) };
}

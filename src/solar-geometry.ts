import { Angle, Length } from "@spacexr/quantia";
/** Angular radius of a spherical luminous disc from an external observer; no artistic size multiplier. */
export function apparentAngularRadius(radius: Length, distance: Length): Angle {
    const r = radius.getValue(Length.Units.m),
        d = distance.getValue(Length.Units.m);
    if (r < 0 || d <= r) throw new RangeError("Observer must be outside the source");
    return new Angle(Math.asin(r / d), Angle.Units.r);
}
/** Inverse-square irradiance multiplier relative to a specified distance (one AU by default), not a spectral colour. */
export function relativeIrradiance(distance: Length, referenceDistance = new Length(1, Length.Units.Au)): number {
    const d = distance.getValue(Length.Units.m),
        ref = referenceDistance.getValue(Length.Units.m);
    if (d <= 0 || ref <= 0) throw new RangeError("Distances must be positive");
    const ratio = (ref / d) ** 2;
    if (!Number.isFinite(ratio)) throw new RangeError("Irradiance multiplier is not finite");
    return ratio;
}

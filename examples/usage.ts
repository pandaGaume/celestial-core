/** Unit-aware local use of the migrated astronomical core. */
import { Length } from "quantia";
import { JulianDate, SolarSystemBodies, computeBodyEphemeris, apparentAngularRadius, relativeIrradiance } from "../src";
/** Return an approximate Mars position and solar geometry with explicit units. */
export function marsExample() {
    const mars = computeBodyEphemeris("Mars", JulianDate.fromJulianDay(2451545, "TDB"));
    if (!mars) throw new Error("Mars is unresolved");
    const distance = new Length(Math.hypot(mars.position.x, mars.position.y, mars.position.z), Length.Units.m);
    return {
        mars,
        solarAngularRadius: apparentAngularRadius(SolarSystemBodies.Sun.meanRadius, distance),
        irradianceFactor: relativeIrradiance(distance),
    };
}

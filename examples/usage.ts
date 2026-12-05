/** Unit-aware local use of the migrated astronomical core. */
import { Length } from "@spacexr/quantia";
import {
    AtmosphereProfile,
    JulianDate,
    SolarSystemBodies,
    computeBodyEphemeris,
    computeStellarIllumination,
    apparentAngularRadius,
    relativeIrradiance,
} from "../src";
/** Return an approximate Mars position, what Mars receives from the Sun, and its declared air at the reference ellipsoid. */
export function marsExample() {
    const date = JulianDate.fromJulianDay(2451545, "TDB");
    const mars = computeBodyEphemeris("Mars", date);
    if (!mars) throw new Error("Mars is unresolved");
    const distance = new Length(Math.hypot(mars.position.x, mars.position.y, mars.position.z), Length.Units.m);
    const body = SolarSystemBodies.Mars;
    return {
        mars,
        solarAngularRadius: apparentAngularRadius(SolarSystemBodies.Sun.meanRadius, distance),
        irradianceFactor: relativeIrradiance(distance),
        // Irradiance per band in W/m2/nm, direction of the Sun in the Mars-fixed frame, apparent solar radius.
        illumination: computeStellarIllumination("Mars", date),
        // Temperature, pressure and number of molecules per cubic metre, from the declared slices.
        air:
            body.atmosphere &&
            new AtmosphereProfile(body.atmosphere, body.gravity).stateAt(new Length(0, Length.Units.m)),
    };
}

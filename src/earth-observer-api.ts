import { Angle, Length } from "@spacexr/quantia";
import { CelestialTracker, type HorizonVector, type ISunTimes, type IMoonTimes } from "./earth-observer";
function coordinates(latitude: Angle, longitude: Angle): [number, number] {
    const lat = latitude.getValue(Angle.Units.d),
        lon = longitude.getValue(Angle.Units.d);
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new RangeError("Latitude or longitude is out of range");
    return [lat, lon];
}
/** Quantia boundary for the Earth-only observer model. Azimuth is south-to-west radians. */
export class EarthObserver {
    /**
     * Geometric Sun direction from an Earth location. No terrestrial refraction correction is applied here.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param latitude - Geographic latitude as an explicit Quantia Angle, north positive.
     * @param longitude - Geographic longitude as an explicit Quantia Angle, east positive.
     * @returns Result in the units stated in this method contract.
     */
    public static sunPosition(date: Date, latitude: Angle, longitude: Angle): HorizonVector {
        const [lat, lon] = coordinates(latitude, longitude);
        return CelestialTracker.GetSunPosition(date, lat, lon);
    }
    /**
     * Moon direction including the source model's empirical Earth refraction. Optional distance is metres.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param latitude - Geographic latitude as an explicit Quantia Angle, north positive.
     * @param longitude - Geographic longitude as an explicit Quantia Angle, east positive.
     * @returns Result in the units stated in this method contract.
     */
    public static moonPosition(date: Date, latitude: Angle, longitude: Angle): HorizonVector {
        const [lat, lon] = coordinates(latitude, longitude);
        return CelestialTracker.GetMoonPosition(date, lat, lon);
    }
    /**
     * Solar threshold crossings and polar statuses, accepting Quantia location angles and horizon height.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param latitude - Geographic latitude as an explicit Quantia Angle, north positive.
     * @param longitude - Geographic longitude as an explicit Quantia Angle, east positive.
     * @param height - Non-negative horizon height in metres for the numeric API, or a Length in EarthObserver.
     * @returns Result in the units stated in this method contract.
     */
    public static sunEvents(
        date: Date,
        latitude: Angle,
        longitude: Angle,
        height = new Length(0, Length.Units.m),
    ): ISunTimes {
        const [lat, lon] = coordinates(latitude, longitude);
        return CelestialTracker.GetSunTimes(date, lat, lon, height.getValue(Length.Units.m));
    }
    /**
     * Lunar horizon crossings and sampled no-crossing status for the UTC day containing date.
     * @param date - Valid UTC date; an event calculation selects its containing UTC day.
     * @param latitude - Geographic latitude as an explicit Quantia Angle, north positive.
     * @param longitude - Geographic longitude as an explicit Quantia Angle, east positive.
     * @returns Result in the units stated in this method contract.
     */
    public static moonEvents(date: Date, latitude: Angle, longitude: Angle): IMoonTimes {
        const [lat, lon] = coordinates(latitude, longitude);
        return CelestialTracker.GetMoonTimes(date, lat, lon);
    }
}

import { Angle } from "@spacexr/quantia";
/** Immutable east-positive lunar latitude and longitude, stored in degrees. */
export class SelenographicLocation {
    /** Validate and store a lunar coordinate, with no Earth datum attached. */
    public constructor(
        /**
         * Geographic latitude as an explicit Quantia Angle, north positive.
         */
        public readonly latitude: number,
        /**
         * Geographic longitude as an explicit Quantia Angle, east positive.
         */

        public readonly longitude: number,
    ) {
        if (
            !Number.isFinite(latitude) ||
            Math.abs(latitude) > 90 ||
            !Number.isFinite(longitude) ||
            Math.abs(longitude) > 180
        )
            throw new RangeError("Invalid selenographic coordinate");
        Object.freeze(this);
    }
    /** Latitude as a new Quantia angle in degrees. */ public get latitudeAngle(): Angle {
        return new Angle(this.latitude, Angle.Units.d);
    }
    /** East-positive longitude as a new Quantia angle in degrees. */ public get longitudeAngle(): Angle {
        return new Angle(this.longitude, Angle.Units.d);
    }
}

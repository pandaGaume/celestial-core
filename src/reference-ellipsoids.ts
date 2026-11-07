import { Ellipsoid } from "@spacexr/geodesy";

/** Mars 2000 oblate reference ellipsoid: equatorial radius 3396190 m, polar radius 3376200 m. */
export const Mars2000 = Ellipsoid.fromAxes("Mars 2000", 3396190, 3376200);

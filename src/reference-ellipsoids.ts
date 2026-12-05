import { Ellipsoid } from "@spacexr/geodesy";

/**
 * Mars 2000 oblate reference ellipsoid: equatorial radius 3396190 m, polar radius 3376200 m.
 *
 * Source: BODY499_RADII = ( 3396.19 3396.19 3376.20 ) km in the NASA NAIF planetary constants kernel
 * pck00010.tpc, https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00010.tpc, read on 5 December 2026.
 * The kernel takes them from the 2009 report of the IAU Working Group on Cartographic Coordinates and
 * Rotational Elements. That report gives a north polar radius of 3373.19 km and a south polar radius of
 * 3379.21 km; the polar radius here is their average, as in the kernel.
 */
export const Mars2000 = Ellipsoid.fromAxes("Mars 2000", 3396190, 3376200);

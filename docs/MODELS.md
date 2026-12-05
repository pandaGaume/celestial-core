# Scientific models

## Planetary positions

The planetary model uses the [JPL approximate-element table](https://ssd.jpl.nasa.gov/planets/approx_pos.html) for 1800-2050. Coefficients are fitted elements and linear rates in the mean ecliptic/equinox J2000 frame. Their independent variable is a TDB Julian ephemeris date. Positions are geometric and approximate, not integrated ephemerides. The 96 values of the catalogue, six elements and six rates for each planet, were checked against Table 1 of that page on 5 December 2026: they are identical. `tests/fixtures/jpl-planet-elements.json` holds the table for the tests.

The Earth coefficients describe the Earth-Moon barycentre. Earth-centre positions use rEarth = rBarycentre - fMoon * rMoonGeocentric, where fMoon = GMmoon / (GMearth + GMmoon). The [JPL DE440 parameters](https://ssd.jpl.nasa.gov/astro_par.html) are GMearth = 398600.435507 and GMmoon = 4902.800118 in km^3/s^2. Their ratio is dimensionless. These two values were checked on the same page on 5 December 2026. The geocentric Moon model is approximate, so this correction does not constitute a high-precision Earth ephemeris.

## Satellites and rotation

The Moon uses a short analytical longitude, latitude and distance series. The other satellites follow a precessing ellipse: elliptic elements counted from a reference plane given by its pole, with a node and a periapsis that turn at constant rates (see "Orbits of the satellites" below). Perturbations, forced libration of the orbit and tidal locking constraints are not integrated. Bodies without adequate position or orientation data remain unresolved.

Rotation models follow the form of the NASA NAIF planetary constants kernels. With T in Julian centuries and d in days from J2000, in the TDB scale:

- pole right ascension = alpha0 + alpha0DotT T + sum of a_i sin(theta_i);
- pole declination = delta0 + delta0DotT T + sum of d_i cos(theta_i);
- prime-meridian angle W = W0 + Wdot d + sum of w_i sin(theta_i);
- each argument grows at a constant rate: theta_i = phase_i + rate_i T.

`RotationModel.orientationAt` evaluates these three angles at a date; the ephemeris, the body-fixed frame and the orbit of Triton, which is counted from the equator of Neptune, all go through it. The ephemeris evaluates each rotation model once per date and derives from that one result the spin axis, the prime-meridian angle and the body-fixed axes of a state, so the three always describe the same orientation.

The values of every body are those of the kernel [pck00011.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc) of 27 December 2022, which carries the 2015 report of the IAU Working Group on Cartographic Coordinates and Rotational Elements, periodic terms included. Mars, Phobos and Deimos are the exception: they follow the previous kernel, [pck00010.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00010.tpc) of 21 October 2011 (2009 report). The newer kernel describes the Mars system by longer series, with an argument that is quadratic in time for Phobos, which this model does not express. For Mars the older elements are, in degrees: right ascension 317.68143 - 0.1061 T, declination 52.88650 - 0.0609 T, prime meridian 176.630 + 350.89198226 d. The [NASA Mars Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html) gives the same pole, rounded, and an obliquity to the orbit of 25.19 degrees, which the catalogue reproduces. Between 1800 and 2050 these elements stay within 0.004 degrees of the newer series on the pole and within 0.02 degrees on the prime meridian. The constant terms of the newer series alone (317.269 and 54.432 degrees) are not the pole: they are 1.56 degrees away from it.

Left out of the rotation models: the quadratic prime-meridian terms of the kernels (-1.4e-12 d^2 degrees for the Moon, 8.864 T^2 for Phobos, -0.52 T^2 for Deimos), and the nutation of the Earth, which the kernels do not carry either.

Ellipsoids are oblate surfaces of revolution. Spherical catalogue entries remain spherical approximations. Irregular moons do not have a triaxial shape model in this API.

## Orbits of the satellites

The 19 moons other than the Moon take their orbit from the NASA JPL table [Planetary Satellite Mean Elements](https://ssd.jpl.nasa.gov/sats/elem/), read on 5 December 2026: one row per moon, at the epoch 2000-01-01.5 TDB, from the ephemerides MAR099, JUP365, SAT441, URA182 and NEP098. Each moon of `src/solar-system.ts` quotes its row. The table says what these numbers are: "Mean elements, in this context, are simply the elements of a precessing ellipse which has been fit in a least squares sense to the numerically integrated orbit." It also warns: "These mean orbital parameters are not intended for ephemeris computation." The positions of the moons are therefore indicative: they show where a moon is on its orbit within a few degrees, and they do not replace the Horizons system.

### Reference plane

The elements of a row are counted from a reference plane, which the catalogue stores as the pole of that plane: its right ascension and declination in the equatorial J2000 frame (`referencePole`, with `referencePlane` set to `"reference-pole"`). The inclination is the angle between the orbit normal and this pole. The node, the periapsis and the mean longitude are counted in the plane, in the direct sense about the pole, from the ascending node of the plane on the J2000 equator, which lies at the right ascension of the pole plus 90 degrees. This is the convention of the table: "longitude of the ascending node measured from the node of the reference plane on the ICRF equator".

- For the moons of Mars, Jupiter and Saturn the plane is the Laplace plane of the row, with the pole the row prints. The table defines it as "the plane in which the satellite's nodal precession is contained (on average)". It is next to the equator of the planet for the inner moons, and 14.8 degrees away from it for Iapetus.
- For the moons of Uranus the rows are "with respect to the planet's equatorial plane", and they count the inclination from the pole about which the moons revolve in the direct sense (4.4 degrees for Miranda, not 175.6). That pole is the opposite of the IAU north pole of the kernel: right ascension 77.311, declination 15.175. The moons revolve the way Uranus spins, which is retrograde about the IAU north pole (negative prime-meridian rates in the kernel).
- For Triton the row is also "with respect to the planet's equatorial plane". No pole is stored: the plane is the equator of Neptune at the date, from its rotation model (`referencePlane` set to `"parent-equatorial"`). The orbit is retrograde, with an inclination of 157.3 degrees.

### What comes from the row, and what does not

From the row: the semi-major axis, the eccentricity, the inclination, the node, the longitude of periapsis (node + argument of periapsis) and the mean longitude (node + argument of periapsis + mean anomaly). The node turns once per Pnode, backwards for a direct orbit. The argument of periapsis turns once per Papsis.

Three things do not come from the row, for every moon:

- **Mean motion.** It is the prime-meridian rate of the kernel, because every moon of the catalogue rotates synchronously: equal orbital and rotation periods for Phobos and Deimos in the [NASA Mars Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html), and the mark S in the fact sheets of the [Jovian](https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html), [Saturnian](https://nssdc.gsfc.nasa.gov/planetary/factsheet/saturniansatfact.html), [Uranian](https://nssdc.gsfc.nasa.gov/planetary/factsheet/uraniansatfact.html) and [Neptunian](https://nssdc.gsfc.nasa.gov/planetary/factsheet/neptuniansatfact.html) satellites. The column P of the table is not used: it has four or five digits for Phobos, Deimos and Triton, and for the rows of Jupiter it holds the period of the mean anomaly (1.762732 days for Io, whose sidereal period is 1.769138 days in the fact sheet). For the retrograde orbit of Triton the longitude is still counted in the direct sense about the pole, so its rate is the mean motion plus twice the node rate.
- **Sense of the precession of the periapsis.** The table prints a period without a sense. The sense was checked against positions of the Horizons system between 1950 and 2026: backwards for Io and Europa, forwards for Phobos, Ganymede, Callisto, Mimas, Enceladus, Dione, Rhea, Titan, Iapetus, Miranda, Umbriel and Titania. The precession is left out for Ariel and Oberon, where the eccentricity (0.001 and 0.002) is too small for Horizons to settle the sense, for Tethys, whose row gives a period of 0.005 year that is the orbital period itself, and for Deimos and Triton, whose rows give a zero eccentricity.
- **Values that Horizons contradicts.** They are replaced by a value of the kernel, listed below.

### Disagreements between the NASA sources

The table, the kernels and Horizons do not always agree. The catalogue does not force them to: it keeps the value of the table unless Horizons contradicts it clearly and a kernel value fits, and every gap found is listed here. "Horizons" stands for values worked out from Horizons position and velocity vectors at J2000, in the reference plane of the row; its longitudes are true longitudes, which differ from mean longitudes by up to twice the eccentricity (3.3 degrees for Titan).

| Moon      | Quantity                | JPL table              | Kernel                              | Horizons        | Catalogue   |
| --------- | ----------------------- | ---------------------- | ----------------------------------- | --------------- | ----------- |
| Phobos    | node period             | 2.3 years (two digits) | 2.26 years (angle M1)               | fits the kernel | kernel rate |
| Phobos    | periapsis period        | 1.1 years (two digits) | mean motion minus rate of angle M2  | fits the kernel | kernel rate |
| Deimos    | node period             | 56.2 years             | 54.3 years (angle M3)               | fits the kernel | kernel rate |
| Mimas     | node at J2000           | 66.2                   | 177.40 (angle S3)                   | 173.2           | kernel      |
| Rhea      | node at J2000           | 133.7                  | 345.2 (angle S6)                    | 344.1           | kernel      |
| Tethys    | node at J2000           | 273.0                  | 300.0 (angle S4)                    | 257.9           | table       |
| Titan     | node at J2000           | 78.6                   | none                                | 25.4            | table       |
| Iapetus   | node at J2000           | 86.5                   | none                                | 74.6            | table       |
| Tethys    | mean longitude at J2000 | 248.3                  | 189.01 (opposite prime meridian)    | 187.0           | kernel      |
| Dione     | mean longitude at J2000 | 328.0                  | 177.66 (opposite prime meridian)    | 176.7           | kernel      |
| Rhea      | mean longitude at J2000 | 209.5                  | 54.94 (opposite prime meridian)     | 52.1            | kernel      |
| Titan     | mean longitude at J2000 | 168.6                  | 9.65 (opposite prime meridian)      | 12.6            | kernel      |
| Iapetus   | mean longitude at J2000 | 55.8                   | 204.19 (opposite prime meridian)    | 198.8           | kernel      |
| Enceladus | mean longitude at J2000 | 176.5                  | 186.38 (opposite prime meridian)    | 182.5           | table       |
| Mimas     | mean longitude at J2000 | 141.9                  | 153.52 plus a swing of 45 degrees   | 189.9           | table       |
| Titan     | periapsis at J2000      | 156.9                  | none                                | 208.4           | table       |
| Iapetus   | periapsis at J2000      | 341.0                  | none                                | 352.3           | table       |
| Triton    | node period             | 299.4 years            | 688 years (angle N7)                | 687 years       | kernel rate |
| Triton    | orbital period          | 5.8792 days            | 5.876854 days (prime-meridian rate) | fits the kernel | kernel rate |
| Triton    | mean longitude at J2000 | 240.7                  | none                                | 236.5           | table       |

Angles are in degrees. Notes on this table:

- "Opposite prime meridian" is the mean longitude a synchronous moon must have for its prime meridian to face the planet: the longitude, in the reference plane of the row, of the direction opposite the prime meridian given by the constant terms of the kernel at J2000. A test recomputes these five values.
- For Titan and Iapetus the gaps on the node and on the periapsis have opposite signs and both equal about one century of the precession of the row. This project does not know the cause.
- The periapsis of the rows of Mimas, Enceladus and Dione is also tens of degrees from the osculating periapsis of Horizons, which is itself unsteady for these small eccentricities. The table is kept.
- The fact sheet of the Neptunian satellites gives Triton the period 5.876854 days, as the kernel does.

### What this model reaches, and its limits

Against Horizons on 1 January 1950, 1 January 2000 and 1 January 2026, the direction of a moon seen from its planet is within 0.2 degrees for the four moons of Jupiter, 0.5 for Deimos, 1.1 for the moons of Uranus, 1.9 for Tethys and Dione, 2.5 for Phobos, 3.1 for Rhea, 4.3 for Iapetus, 4.8 for Titan and Triton, and 5.5 for Enceladus. The spin axis of every moon stays within one degree of the normal of its orbit between 1808 and 2049, except for Iapetus (1.7 degrees). The planet stays within 3 degrees of the prime meridian of every moon, except for Mimas, Enceladus (10.3 degrees) and Iapetus (4.4 degrees).

- **Mimas.** Its mean longitude swings by 45 degrees in 71 years (term -44.85 sin S5 of the kernel, from its resonance with Tethys). A precessing ellipse does not follow it: Mimas is 50 degrees from its Horizons position on 1 January 2000, and Saturn can be 54 degrees from its prime meridian.
- **Phobos.** It speeds up along its orbit: the kernel carries a quadratic term (8.864 T^2 degrees on the prime meridian) that linear elements leave out. Phobos is 2.4 degrees from its Horizons position in 2026.
- **Iapetus.** The node of the table leaves the orbit plane about 1.5 degrees from that of Horizons.
- A precessing ellipse carries no resonance, no libration of the orbit and no short-period perturbation. The rates are constant; the model is not valid outside the interval of the catalogue.
- The periapsis of the rows of Saturn is unsure, as said above: it moves the moon by up to twice the eccentricity (3.3 degrees for Titan) and changes its distance by up to 3 percent.

## Radii of the bodies

Each body carries two radii: a reference ellipsoid, the surface from which altitudes are counted, and a mean radius. Both were read on 5 December 2026 in NASA sources; the comment above each ellipsoid in `src/solar-system.ts` gives the values read, and `tests/fixtures/body-radii.json` holds them for the tests.

- **Ellipsoid.** The shape `BODYnnn_RADII` of the kernel that gives the rotation of the body ([pck00011.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc), or [pck00010.tpc](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00010.tpc) for Mars, Phobos and Deimos), when that shape is a sphere or has two equal equatorial radii. The kernel gives three different radii for Phobos, Deimos, Io, Europa, Mimas, Enceladus, Tethys, Dione, Rhea, Titan, Miranda and Ariel; an ellipsoid of revolution cannot hold them, so these bodies take a sphere of their mean radius. The Earth keeps WGS84.
- **Mean radius.** The volumetric mean radius of the [NASA fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) for the Sun and the planets. For the moons, the mean radius of the NASA JPL table [Planetary Satellite Physical Parameters](https://ssd.jpl.nasa.gov/sats/phys_par/), which takes it from the 2015 report of the IAU working group, the report of pck00011.tpc.
- **Ceres and Vesta.** They have no rotation model, so no kernel applies. The [NASA JPL Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) gives three different extents for each; their sphere has half the diameter of the database.

The check changed these values:

| Body                             | Before                                         | Now                                       |
| -------------------------------- | ---------------------------------------------- | ----------------------------------------- |
| Mercury                          | sphere of 2439.7 km                            | ellipsoid 2440.53 km and 2438.26 km       |
| Moon                             | sphere of 1738.1 km, the equatorial radius     | sphere of 1737.4 km                       |
| Phobos                           | 11.1 km                                        | 11.08 km                                  |
| Jupiter, Saturn, Uranus, Neptune | polar radius from a rounded inverse flattening | polar radius of the kernel                |
| Io                               | 1821.6 km                                      | 1821.49 km                                |
| Ganymede                         | 2634.1 km                                      | 2631.2 km                                 |
| Rhea                             | 763.8 km                                       | 763.5 km                                  |
| Titan                            | 2574.73 km (ellipsoid), 2574.7 km (mean)       | 2574.76 km                                |
| Iapetus                          | sphere of 734.5 km                             | ellipsoid 745.7 km and 712.1 km; 734.3 km |
| Titania                          | 788.4 km                                       | 788.9 km                                  |
| Triton                           | 1353.4 km                                      | 1352.6 km                                 |
| Ceres                            | 476.2 km                                       | 469.7 km                                  |
| Vesta                            | 262.7 km                                       | 261.385 km                                |

The rounded inverse flattening of Neptune, 58.5, put its pole 0.3 km below the 24341 km of the kernel; the other three planets were within 10 metres. The previous values of Phobos, Io, Ganymede, Rhea, Titan, Iapetus, Titania, Ceres and Vesta are in none of the sources read. Those of Mercury, the Moon and Triton are in a fact sheet, and the table above says what replaces them.

Where the NASA sources disagree:

- **Triton.** 1352.6 km in the JPL table and the kernel; 1353.4 km in the Neptunian Satellite Fact Sheet. The JPL table is kept.
- **Io.** 1821.49 km in the JPL table; 1821.5 km, rounded, in the Jovian Satellite Fact Sheet.
- **Earth.** pck00011.tpc gives the IAU radii 6378.1366 km and 6356.7519 km; the Earth Fact Sheet gives those of WGS84, 6378.137 km and 6356.752 km. WGS84 is kept, as the ellipsoid of satellite positioning.
- **Moon.** The fact sheet gives 1738.1 km at the equator and 1736.0 km at the poles; the kernel and the JPL table give the sphere of the mean radius, 1737.4 km, which is kept.
- **Ceres and Vesta.** pck00011.tpc gives 487.3, 487.3 and 446 km for Ceres and 289, 280 and 229 km for Vesta; the Small-Body Database gives extents of 964.4, 964.2 and 891.8 km (Nature 537, 2016) and of 569.24, 554.48 and 452.66 km (Park et al. 2025).
- **Mercury.** The fact sheet gives a mean radius of 2439.7 km; the JPL table [Planetary Physical Parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html) gives 2439.4 km. The fact sheet is kept, as for the other planets.

### Surface gravity

The surface gravity of a body is GM / R^2, where GM is its gravitational parameter and R its mean radius: the attraction at the mean radius, without the effect of the rotation. It is the "Surface gravity (mean)" of the NASA fact sheets, which the catalogue reproduces for the eight planets and the Moon to the digits they print. The value is written with four significant digits. GM was read on 5 December 2026 in the source of the mean radius: the fact sheets for the Sun and the planets, the JPL satellite table for the moons, the Small-Body Database for Ceres and Vesta. The Moon takes the GM of the JPL table, 4902.800 km^3/s^2, because its fact sheet prints three digits. `tests/fixtures/body-gravity.json` holds these GM values for the tests.

The check changed these values by more than half a percent, in m/s^2:

| Body    | Before | Now      |
| ------- | ------ | -------- |
| Phobos  | 0.0057 | 0.005773 |
| Deimos  | 0.003  | 0.002503 |
| Jupiter | 24.79  | 25.92    |
| Saturn  | 10.44  | 11.19    |
| Uranus  | 8.87   | 9.008    |
| Miranda | 0.079  | 0.07734  |
| Ariel   | 0.269  | 0.2492   |
| Umbriel | 0.2    | 0.2489   |
| Titania | 0.367  | 0.3646   |
| Oberon  | 0.346  | 0.3541   |
| Neptune | 11.15  | 11.27    |
| Ceres   | 0.28   | 0.2839   |
| Vesta   | 0.25   | 0.253    |

The previous values of the giant planets are none of the three gravities their fact sheets print: mean, at the equator and at the pole, the last two with the effect of the rotation. The Earth goes from 9.807 to 9.82 m/s^2. 9.807 is the standard gravity rounded, 9.80665 m/s^2, a defined constant and not the mean gravity; the tests of the U.S. Standard Atmosphere 1976 keep 9.80665, the value of that standard. The other bodies changed by less than half a percent.

The Sun Fact Sheet prints 274.0 m/s^2 at the equator, while its GM and its mean radius of 695700 km give 274.2 m/s^2; 274.0 is what GM gives at 696000 km, the solar radius of the 2009 IAU report, which pck00011.tpc lists as its former value. The catalogue keeps 274.2, consistent with its radius.

## Lunar places

`MoonKnownPlaces` gives 53 named places of the Moon in degrees, latitude north positive and longitude east positive. They were checked on 5 December 2026; `tests/fixtures/lunar-places.json` holds the published coordinates.

- **Apollo sites.** The positions of the Lunar Modules on the NASA page [Apollo Landing Site Coordinates](https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_sites.html): planetocentric, in the Mean Earth/Polar Axis frame of the DE421 ephemeris, measured on Lunar Reconnaissance Orbiter images. Only Apollo 12 had them already. Apollo 16 had the latitude of the Lunar Module and the longitude of the surface experiments.
- **Other places.** The centre coordinates of the [IAU Gazetteer of Planetary Nomenclature](https://planetarynames.wr.usgs.gov), kept by the U.S. Geological Survey. It is the official list of lunar names, but it is not a space agency source: no table of NASA, ESA or JAXA gives these coordinates. 42 of the 47 places differed, mostly by a few hundredths of a degree. Three were plainly wrong: Shackleton was at longitude 0 instead of 129.78 degrees, `MalabertCrater` was at 10.15 N, 20.73 W instead of the crater Malapert at 85.00 S, 11.40 E, and Montes Rook was 12 degrees east of its centre.
- **Removed.** `AristarPlateau` (25.5 N, 51.0 W) and `GruithuisenDomes` (36.3 N, 40.0 W) were removed from `ExplorationCandidates`: they have no official name, so no source gives their coordinates.

Some property names differ from the official names: `MareSereniatis` is Mare Serenitatis, `VallisSnelius` is Vallis Snellius, `VallisAlpina` is Vallis Alpes and `MalabertCrater` is the crater Malapert. They are kept, since renaming them would change the public interface.

## Time and observer models

UTC Date input is labelled as an approximation to the dynamical date. No leap-second table or UTC/TT/TDB conversion is supplied. JulianDate requires the scale when a raw Julian day is provided. Earth observer equations use the analytical [SunCalc](https://github.com/mourner/suncalc) model and its Earth refraction convention. Horizon event statuses describe this approximate model, not certified observational predictions.

## Star values and emitted light

A star is described by three values: effective temperature, radius and luminosity. The Sun uses the nominal values of [IAU 2015 Resolution B3](https://arxiv.org/abs/1510.07674): 5772 K, 6.957e8 m and 3.828e26 W. They are mutually consistent through the Stefan-Boltzmann law, L = 4 pi R^2 sigma T^4, and give the nominal total solar irradiance of 1361 W/m^2 at one astronomical unit. The luminosity is stored in watts. The solar-luminosity unit of Quantia carries an older factor, 3.846e26 W, and is not used for it. The catalogue contains no other star, so no other star has values. The [NASA Sun Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html), read on 5 December 2026, gives the same three values (5772 K, 695700 km, 382.8e24 J/s) and the spectral type G2 V.

The emission model is a black body:

```text
B(lambda, T) = 2 h c^2 / lambda^5 / (exp(h c / (lambda k_B T)) - 1)
E(lambda)    = pi * B(lambda, T) * (R / D)^2
```

where B is the spectral radiance, E the spectral irradiance on a surface facing the star at the distance D from its centre, T the effective temperature and R the radius of the star. The constants h, c and k_B are the exact defining constants of the SI (BIPM, 2019). The star is a uniform disc: there is no limb darkening and there are no spectral lines. A real star departs from a black body, mostly in the ultraviolet; the model states a temperature and a radius, not a measured spectrum.

Bands are equal intervals of wavelength, sampled at their midpoint. The default, 24 bands over 380 to 780 nm, is the sampling of the atmosphere package. The number of bands is a parameter, so a result can be checked by doubling it. The value of a band is the spectral irradiance at its centre, in W/m^2/nm; multiplied by the band width it approximates the power of the band.

Spectral class ranges and empirical display colours remain descriptive metadata. They are not an emission model.

## Illumination of a body

For a body and a date, the evaluator takes the positions of the body and of the star from the ephemeris, and the orientation of the body from its rotation model. It shares the evaluator of `computeBodiesEphemeris`: only the body, the star and the bodies they orbit are evaluated, each once, and the body-fixed axes come from the same evaluation of the rotation model as the state of the body. The distance is centre to centre. The irradiance per band is the black-body irradiance at that distance. The apparent angular radius of the star is asin(R / D).

The body-fixed frame follows the IAU convention. With the pole at right ascension alpha0 and declination delta0, and the prime-meridian angle W:

```text
p = (cos delta0 cos alpha0, cos delta0 sin alpha0, sin delta0)     spin axis
q = (-sin alpha0, cos alpha0, 0)                                    node of the body equator on the J2000 equator
X = cos(W) q + sin(W) (p x q)        Y = p x X        Z = p
```

The components above are equatorial J2000; they are then rotated into ecliptic J2000 by the J2000 obliquity. The direction of the star in the body-fixed frame is the projection of the unit vector from the body to the star on X, Y and Z.

Limits, the same as the ephemeris: positions are geometric, without light-time or aberration; a Date is a UTC approximation of the dynamical date; the radius of the body is neglected in front of the distance to the star; no eclipse by another body is computed; the rotation models are those of the section above, without the nutation of the Earth. The direction of the Sun in the Earth frame agrees with the independent SunCalc observer model within one degree in the tests.

## Declared atmospheres

The air of a body is declared as slices of altitude. Inside a slice k, between the altitudes h_k and h_k+1, the temperature follows the declared gradient G_k:

```text
T(h) = T_k + G_k (h - h_k)
```

The pressure is not declared per slice. It is deduced from the balance between the pressure and the weight of the air (hydrostatic equilibrium) for an ideal gas:

```text
P(h) = P_k * (T(h) / T_k)^(-g M / (R G_k))          if G_k is not zero
P(h) = P_k * exp(-(h - h_k) g M / (R T_k))          if G_k is zero
N(h) = P(h) / (k_B T(h))
```

where g is the gravity of the body, M the mean molar mass of the gases of the slice, R the molar gas constant and N the number of molecules per cubic metre (g M / R equals g m / k_B for the mean mass m of one molecule). The pressure P_k at the base of a slice is the pressure at the top of the slice below; only the pressure at the base of the first slice is declared. Mole fractions are normalized by their sum.

Hypotheses, each with its criterion:

- gravity does not decrease with altitude. This holds while the altitude is small in front of the radius of the body. With a constant gravity, the altitude acts as a geopotential altitude; the difference with the height above the ellipsoid is about h^2 / R;
- the composition is uniform inside a slice. A gas whose proportion changes with altitude, such as water vapour or ozone on the Earth, cannot be declared yet;
- the profile does not depend on latitude, longitude, season or time of day;
- how particles spread with altitude inside a slice is not defined. A slice declares their amount at its base only.

Declared data:

- **Earth.** The seven slices of the U.S. Standard Atmosphere 1976 (NOAA-S/T 76-1562), from 0 to 84 852 m, with 101 325 Pa at the base, base temperatures of 288.15, 216.65, 216.65, 228.65, 270.65, 270.65 and 214.65 K and gradients of -6.5, 0, +1.0, +2.8, 0, -2.8 and -2.0 K/km. The gases are dry air from the spikypanda composition catalogue, checked against the [NASA Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html) (78.08% N2, 20.95% O2, 9340 ppm Ar, 420 ppm CO2): N2 0.78084, O2 0.20946, CO2 0.00042 and Ar 0.00934. The catalogue gave 0.00928 for argon, a value that made the four fractions add up to 1; the fact sheet value is kept, and the fractions add up to 1.00006, the roundoff the fact sheet mentions. The minor gases (27 ppm) are left out. The altitudes of the standard are geopotential altitudes. The deduced pressures match the base pressures of the standard within 0.05 percent.
- **Mars.** One isothermal slice from the reference ellipsoid, without a declared top, with the values of the [NASA Mars Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/marsfact.html) updated on 19 May 2025: 636 Pa (6.36 mb at the mean radius), 214 K (the average temperature) and the gases CO2 0.951, N2 0.0259, Ar 0.0194, O2 0.0016 and H2O 0.00021. Carbon monoxide (0.06%) and the other minor gases are left out. These gases give a mean molar mass of 43.49 g/mol, the mean molecular weight of the fact sheet, and the scale height is within 3 percent of its 11.0 km. They replace the 210 K of the atmosphere package and the older proportions of the spikypanda catalogue (CO2 0.9532, N2 0.027, Ar 0.0163, O2 0.0013, H2O 0.0003). No sourced temperature gradient has been selected for Mars.
- **Moon.** Declared without air.

No particle is declared for the Earth or Mars. The dust values of the atmosphere package are stated there as assumptions, and its dust amount is an optical depth, which is an optical quantity. The other bodies of the catalogue have no declared atmosphere yet.

Two defaults stand for points the project has not decided. The pressure inside a slice is deduced, not declared for each slice; one function, chainBasePressures in src/atmosphere.ts, would read a declared pressure instead. This package does not depend on the atmosphere package; it exposes data and functions that an application or that package reads.

## Numerical references

Offline tests use NASA/JPL Horizons geometric heliocentric vectors at JD 2451545.0 TDB in ecliptic J2000. Exact request URLs and raw responses accompany the reference vectors. Broad three-dimensional tolerances detect unit, frame and orbital regressions; they do not certify precision across the whole model interval. Tests also cover Kepler residuals, body-centre identity, physical units, event statuses and deterministic colour lookup. The tests of the list evaluation check that it returns the states of the whole evaluation, and count the evaluations: the position of a planet is computed once for the planet and its moons, a body outside the list is not evaluated, and each rotation model is evaluated once. The illumination tests check the same sharing, and that the illumination gives exactly the values computed from the whole catalogue.

The star and atmosphere tests use published control values: the IAU 2015 nominal solar irradiance (1361 W/m^2) for the integral of the black-body irradiance, the Wien displacement constant for its peak, the base pressures and the top temperature of the U.S. Standard Atmosphere 1976 for the Earth profile, and the mean molecular weight and scale height of the NASA Mars Fact Sheet for Mars. They also check the hydrostatic balance by finite differences, and the Sun direction in the Earth frame against the SunCalc observer model. The rotation tests compare the pole and the prime meridian of the 29 bodies, at three dates, with values computed from the text of the NASA kernels. They also check the pole of Mars against the NASA Mars Fact Sheet (the pole and the 25.19 degrees of obliquity to the orbit) and against the series of the kernel pck00011.tpc from 1805 to 2050, the 6.68 degrees between the axis of the Moon and its orbit normal (NASA Moon Fact Sheet), the retrograde orbit of Triton and the sense of revolution of the moons of Uranus.

The satellite tests use Horizons geometric vectors of the 19 moons relative to the centre of their planet, in ecliptic J2000, at JD 2433282.5, 2451545.0 and 2461041.5 TDB (`tests/fixtures/horizons-satellites.json`, with the template of the request). They bound the direction of each moon seen from its planet, its distance and the height of the Horizons position above the modelled orbit plane, with wider bounds, each explained in the test, for Mimas, Enceladus, Titan, Iapetus and Triton. They also check that the spin axis of each moon stays next to the normal of its orbit, that its prime meridian stays towards its planet, that its mean motion is its rotation rate, and the conventions of the reference plane on a synthetic orbit.

The radius tests read `tests/fixtures/body-radii.json`, the radii of the 31 bodies as printed in the kernels, the NASA fact sheets, the JPL satellite table and the JPL Small-Body Database. They check the mean radius of each body, and that its ellipsoid follows the rule of the section on radii: the kernel shape when its equatorial radii are equal, a sphere of the mean radius otherwise, WGS84 for the Earth. The gravity tests read `tests/fixtures/body-gravity.json`: the surface gravity of each body is GM over the square of its mean radius, to four significant digits, and agrees with the mean gravity printed by the fact sheets of the eight planets and the Moon. The planet element test compares the 96 orbit values with `tests/fixtures/jpl-planet-elements.json`, and the lunar place test compares the 53 places with `tests/fixtures/lunar-places.json` and checks that the catalogue holds no place without a published source.

### Cross-check outside NASA

Read on 5 December 2026. The Japanese agency JAXA does not publish rotation elements or satellite mean elements of its own for the bodies of this catalogue: its DARTS archive distributes the two NASA kernels with its mission data. The Hayabusa2 SPICE Kernel Archive Bundle v1.0 (doi:10.17597/isas.darts/hyb2-00600) holds [pck00010.tpc and pck00011.tpc](https://data.darts.isas.jaxa.jp/pub/pds4/data/hyb2/hyb2_spice/spice_kernels/pck/); both have the same SHA-256 as the files of NASA NAIF once the line ends and the trailing spaces are normalised. The Akatsuki bundle carries [pck00010.tpc](https://data.darts.isas.jaxa.jp/pub/pds3/vco-v-spice-6-v1.0/vcosp_1000/data/pck/) with the same 511 assignments under a PDS label. Compared with the JAXA copies, the pole, the prime meridian and the periodic terms of the 29 rotation models of the catalogue are identical: 26 bodies against pck00011.tpc, and Mars, Phobos and Deimos against pck00010.tpc. The only differences are the three quadratic prime-meridian terms listed above as left out. This is a check of the copy, not an independent measurement: the two agencies use the same file.

No table of satellite mean elements comparable to the JPL table was found at JAXA, so the orbits of the moons have no Japanese cross-check. No Chinese table could be compared either. The Chinese Astronomical Almanac of the Purple Mountain Observatory is a printed book, and its tables are not online. The Chinese national standard GB/T 30112-2013, "The lunar coordinate system", is listed by the national standards platform, but its text was not read, so nothing of it is used or compared here.

# Scientific models

## Planetary positions

The planetary model uses the [JPL approximate-element table](https://ssd.jpl.nasa.gov/planets/approx_pos.html) for 1800-2050. Coefficients are fitted elements and linear rates in the mean ecliptic/equinox J2000 frame. Their independent variable is a TDB Julian ephemeris date. Positions are geometric and approximate, not integrated ephemerides.

The Earth coefficients describe the Earth-Moon barycentre. Earth-centre positions use rEarth = rBarycentre - fMoon * rMoonGeocentric, where fMoon = GMmoon / (GMearth + GMmoon). The [JPL DE440 parameters](https://ssd.jpl.nasa.gov/astro_par.html) are GMearth = 398600.435507 and GMmoon = 4902.800118 in km^3/s^2. Their ratio is dimensionless. The geocentric Moon model is approximate, so this correction does not constitute a high-precision Earth ephemeris.

## Satellites and rotation

The Moon uses a short analytical longitude, latitude and distance series. Other satellites use coarse elliptic elements in their parent equator, rotated through the parent pole into ecliptic J2000. IAU-style rotational elements use linear pole drift and prime-meridian rates. Perturbations, forced libration, precession and tidal locking constraints are not integrated. Bodies without adequate position or orientation data remain unresolved.

Ellipsoids are oblate surfaces of revolution. Spherical catalogue entries remain spherical approximations. Irregular moons do not have a triaxial shape model in this API.

## Time and observer models

UTC Date input is labelled as an approximation to the dynamical date. No leap-second table or UTC/TT/TDB conversion is supplied. JulianDate requires the scale when a raw Julian day is provided. Earth observer equations use the analytical [SunCalc](https://github.com/mourner/suncalc) model and its Earth refraction convention. Horizon event statuses describe this approximate model, not certified observational predictions.

## Stellar metadata

Spectral ranges and empirical display colours summarize class properties. They do not define wavelength-resolved spectral radiance, atmospheric composition or radiative-transfer coefficients. Use a separately specified emission model for physical lighting.

## Numerical references

Offline tests use NASA/JPL Horizons geometric heliocentric vectors at JD 2451545.0 TDB in ecliptic J2000. Exact request URLs and raw responses accompany the reference vectors. Broad three-dimensional tolerances detect unit, frame and orbital regressions; they do not certify precision across the whole model interval. Tests also cover Kepler residuals, body-centre identity, physical units, event statuses and deterministic colour lookup.

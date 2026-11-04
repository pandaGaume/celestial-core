# API guide

## Quantities and reference frames

Length, Angle, Timespan, Acceleration and AngularVelocity come from Quantia. Constructors at physical boundaries require explicit units. Numeric ephemeris kernels use metres and radians; catalogue coefficients state their own unit and frame. A physical unit does not identify an origin, epoch or coordinate frame.

RotationModel represents a pole and prime-meridian model. Its pole right ascension and declination are equatorial J2000 degrees; W0 is degrees at J2000 and Wdot is degrees per fixed day. Its period is a positive Timespan, meanAngularSpeed is a signed AngularVelocity, and obliquity is an Angle. A stationary model has no finite sidereal period.

## Geometric ephemerides

computeSolarSystemEphemeris accepts Date or JulianDate. A Date produces an explicitly labelled UTC approximation. Use JulianDate.fromJulianDay(day, "TDB") for a known dynamical date. JulianDate.toUtcDate refuses to reinterpret a TDB value as UTC. daysSinceJ2000 and durationSinceJ2000 describe numeric fixed-day offsets, not leap-second-aware elapsed time.

Each result contains position, spinAxis, primeMeridianRadians, frame, lengthUnit, timeScale and julianDate. The default position is heliocentric ecliptic J2000 in metres. The evaluator does not apply light-time, aberration, nutation or atmospheric correction. Dates outside 1800-2050 require allowExtrapolation. Missing positional or rotational models produce no resolved state. Custom catalogues are supported through the catalogue option. originName defaults to Sun; another origin must be named explicitly and its orbit coefficients must be relative to it. Frame and originName identify the resulting coordinates; keys must match names and parent cycles are rejected.

The Earth orbit coefficients describe the Earth-Moon barycentre. The Earth-centre state subtracts the geocentric lunar offset weighted by the Moon fraction of the Earth-Moon gravitational parameters. The Moon state adds its geocentric offset to that Earth centre. This keeps the body identities consistent while remaining an approximate analytical model.

## Solar geometry for an atmosphere

apparentAngularRadius accepts a luminous source radius and observer distance as Length values, and returns an Angle. relativeIrradiance returns an inverse-square multiplier relative to one AU or an explicit reference distance. Both derive their results from geometry. Spectral emission, gas composition, dust scattering and radiative transfer belong to the atmospheric model supplied by the application.

## Earth observations

EarthObserver accepts Quantia Angle latitude and longitude. sunEvents and moonEvents accept the same Quantia coordinates. The numeric CelestialTracker geographic methods use degrees. HorizonVector exposes azimuthRadians, altitudeRadians and optional distanceMetres, plus Quantia getters azimuth, altitude and distance. Azimuth is measured from south toward west. EquatorialVector right ascension and declination are radians, and its optional distance is metres.

Solar event results include solarNoon, nadir and an events array. Each threshold record has riseName, setName, thresholdDegrees and a status of crosses, above or below. Rise and set times exist only for crossing events. Polar no-crossing cases have explicit status instead of Invalid Date values.

Moon crossings are computed over a UTC day using five-minute brackets and bisection. status is crosses when crossings are detected; otherwise above or below describes the sampled side of the horizon. Sampling can miss a grazing tangency, so no-crossing status is a numerical result rather than a precision guarantee. Lunar altitude includes an empirical Earth refraction correction and must not be used as a Mars atmosphere model.

## Spectral metadata and display colours

MorganKeenanClass parses OBAFGKM subtypes with a limited luminosity suffix grammar. SpectralClass.HarvardClassification and HarvardClassificationIndex expose descriptive metadata. QuantityBounds contains a lower bound and an optional upper bound; a missing upper bound is unknown and has no artificial zero width.

StellarDisplayColor is an empirical display lookup. It returns an independent RGBAColor, does not mutate shared rows and throws when a luminosity class has no display data. Its values are display channels, not a stellar emission spectrum or atmospheric scattering input. Numeric lookup temperatures mean kelvin; Temperature inputs are converted to kelvin.

## Errors and mutability

Invalid numeric data and unsupported solver controls throw RangeError. Missing units, inconsistent catalogue identities and cyclic parents throw TypeError. Quantia inputs to KeplerOrbit and QuantityBounds are copied. Catalogue entries and their physical values are immutable. Display-colour results and observer vectors are independent mutable values. No general gravitational integration or uncertainty propagation is supplied.

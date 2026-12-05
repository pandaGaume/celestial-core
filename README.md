# Celestial Core

The reference package for astronomical quantities and celestial bodies in TypeScript applications: catalogues, elliptic orbit geometry, approximate ephemerides, Earth observer calculations, star values, the light a star emits per wavelength band, and the atmosphere declared with each body.

## Role

The data of the Sun, the Earth, the Moon, Mars and the other bodies come from this package. It provides:

- each star by values (effective temperature, radius, luminosity), with the Sun filled in and linked to its catalogue entry;
- a list of wavelength bands whose number is adjustable, and the black-body irradiance of a star per band at a given distance;
- what a body receives at a date: the irradiance per band at its distance from the star, the direction of the star in the body-fixed frame, and the apparent radius of the star;
- the atmosphere declared with a body, as slices of altitude (base, top, gases and their proportions, base temperature and temperature gradient, particles), with the temperature, the pressure and the number of molecules per cubic metre at any altitude.

The package says what the air of a body is made of. It holds no optical coefficient: no scattering cross section and no refractive index. How that air acts on light is computed by the atmosphere package, from the data declared here. This package does not depend on the atmosphere package and stays independent of rendering engines: it exposes plain data and functions that an application, or the atmosphere package, can read. One model serves every body: the star, illumination and atmosphere code contains no constant of one body in an equation, and selects no body by its name.

## Local setup

Keep celestial-core and quantia as sibling directories. Run npm ci and npm run build in ../quantia, then npm ci and npm run check here. Quantia is linked through file:../quantia. Ellipsoids use the exact npm dependency @spacexr/geodesy@0.4.0. The package is private while the local dependency is in use.

## API

- /catalog: celestial descriptors, reference ellipsoids, rotation models, lunar places, and declared atmospheres with their vertical profile (`EarthStandardAtmosphere`, `MarsMeanAtmosphere`, `AirlessAtmosphere`, `AtmosphereProfile`).
- /mechanics: explicit-scale Julian dates, elliptic Kepler solver, geometric ephemerides (`computeBodiesEphemeris` returns the heliocentric position and the orientation of a list of bodies, sharing the work between them), solar geometry, the body-fixed frame and the illumination of a body by its star (`computeStellarIllumination`).
- /observers: Earth Sun/Moon directions and horizon events.
- /stellar: star values (`NominalSun`), wavelength bands (`createSpectralBands`), black-body emission (`blackbodyBandIrradiances`), physical constants, spectral classification, descriptive quantity bounds and empirical display colours.

See the [usage guide](docs/GUIDE.md) and [scientific models](docs/MODELS.md). Run npm run docs to generate docs/api/index.html. npm run docs:json emits the TypeDoc JSON model. Public declarations carry TSDoc/JSDoc comments, including units, mutation rules and failure cases.

## Coordinates and units

The catalogue exports `Mars2000`, the Mars 2000 reference ellipsoid with equatorial radius 3396190 metres and polar radius 3376200 metres. `SolarSystemBodies.Mars.ellipsoid` uses that same reference. It replaces the previous rounded inverse flattening of 169.89. The rotation models (pole, prime meridian and their periodic terms) are those of the NASA NAIF planetary constants kernels: pck00011.tpc for every body, pck00010.tpc for Mars, Phobos and Deimos. The spin axis of Mars is tilted 25.19 degrees from the normal of its orbit, as in the NASA Mars Fact Sheet.

Ephemeris positions are metres in the heliocentric mean ecliptic/equinox J2000 frame. Spin axes are dimensionless unit vectors. primeMeridianRadians is a wrapped radian angle. bodyFixedAxes gives the whole orientation of a body as the three unit axes of its body-fixed frame, in the frame of the positions. Orbital elements carry an explicit distance unit, reference plane and reference centre. The orbits of the 19 moons other than the Moon come from the NASA JPL table of planetary satellite mean elements; each is counted from a reference plane given by its pole, and its node and periapsis turn at constant rates. `docs/MODELS.md` says what is taken from the NASA kernels instead, and lists the disagreements between the NASA sources. Public observers expose scalar names with Radians or Metres suffixes and Quantia getters for physical values.

Wavelengths are nanometres. Spectral irradiance is in watts per square metre per nanometre, sampled at the centre of each band. The direction of the star is a unit vector in the body-fixed frame: origin at the centre of the body, Z along the spin axis toward the pole of the rotation model, X in the equator through the prime meridian, Y at longitude 90 degrees east. For the Earth this is the Earth-centred, Earth-fixed frame. Atmosphere altitudes are metres above the reference ellipsoid; temperatures are kelvin, gradients kelvin per metre (positive when the air warms with altitude), pressures pascals and number densities molecules per cubic metre.

Date input to an ephemeris is labelled as a UTC approximation. A JulianDate input requires its time scale explicitly. No UTC/TDB conversion is inferred. The supported geometric model interval is 1800-2050 unless extrapolation is explicitly allowed.

## Development

npm run check formats, lints, checks types, runs tests, builds the package, executes examples and validates TypeDoc. npm run pack:check inspects package contents. Runtime dependencies are Quantia and geodesy; scientific reference tests run offline.

# Celestial Core

Celestial catalogues, elliptic orbit geometry, approximate ephemerides and Earth observer calculations for TypeScript applications. The API is independent of rendering engines and atmospheric models.

## Local setup

Keep celestial-core and quantia as sibling directories. Run npm ci and npm run build in ../quantia, then npm ci and npm run check here. Quantia is linked through file:../quantia. Ellipsoids use the exact npm dependency @spacexr/geodesy@0.4.0. The package is private while the local dependency is in use.

## API

- /catalog: celestial descriptors, reference ellipsoids, rotation models and lunar places.
- /mechanics: explicit-scale Julian dates, elliptic Kepler solver, geometric ephemerides and solar geometry.
- /observers: Earth Sun/Moon directions and horizon events.
- /stellar: spectral classification, descriptive quantity bounds and empirical display colours.

See the [usage guide](docs/GUIDE.md) and [scientific models](docs/MODELS.md). Run npm run docs to generate docs/api/index.html. npm run docs:json emits the TypeDoc JSON model. Public declarations carry TSDoc/JSDoc comments, including units, mutation rules and failure cases.

## Coordinates and units

The catalogue exports `Mars2000`, the Mars 2000 reference ellipsoid with equatorial radius 3396190 metres and polar radius 3376200 metres. `SolarSystemBodies.Mars.ellipsoid` uses that same reference. It replaces the previous rounded inverse flattening of 169.89; orbital and rotation models are unchanged.

Ephemeris positions are metres in the heliocentric mean ecliptic/equinox J2000 frame. Spin axes are dimensionless unit vectors. primeMeridianRadians is a wrapped radian angle. Orbital elements carry an explicit distance unit, reference plane and reference centre. Public observers expose scalar names with Radians or Metres suffixes and Quantia getters for physical values.

Date input to an ephemeris is labelled as a UTC approximation. A JulianDate input requires its time scale explicitly. No UTC/TDB conversion is inferred. The supported geometric model interval is 1800-2050 unless extrapolation is explicitly allowed.

## Development

npm run check formats, lints, checks types, runs tests, builds the package, executes examples and validates TypeDoc. npm run pack:check inspects package contents. Runtime dependencies are Quantia and geodesy; scientific reference tests run offline.

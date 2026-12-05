# API guide

## Quantities and reference frames

Length, Angle, Timespan, Acceleration and AngularVelocity come from Quantia. Constructors at physical boundaries require explicit units. Numeric ephemeris kernels use metres and radians; catalogue coefficients state their own unit and frame. A physical unit does not identify an origin, epoch or coordinate frame.

RotationModel represents a pole and prime-meridian model. Its pole right ascension and declination are equatorial J2000 degrees; W0 is degrees at J2000 and Wdot is degrees per fixed day. Optional periodic terms add sines and cosines of angles that grow with time, as in the NASA NAIF kernels; `orientationAt(daysSinceJ2000)` returns the pole and the prime-meridian angle at a date, in degrees. Its period is a positive Timespan, meanAngularSpeed is a signed AngularVelocity, and obliquity is an Angle taken at J2000. A stationary model has no finite sidereal period.

## Geometric ephemerides

computeSolarSystemEphemeris accepts Date or JulianDate. A Date produces an explicitly labelled UTC approximation. Use JulianDate.fromJulianDay(day, "TDB") for a known dynamical date. JulianDate.toUtcDate refuses to reinterpret a TDB value as UTC. daysSinceJ2000 and durationSinceJ2000 describe numeric fixed-day offsets, not leap-second-aware elapsed time.

Three functions share one evaluator. computeSolarSystemEphemeris(instant, options) returns every resolved body of the catalogue. computeBodiesEphemeris(names, instant, options) returns the bodies of a list, one entry per name in the order of the list, with undefined in the place of a name that is unknown or has no resolved state. computeBodyEphemeris(name, instant, options) returns one body. For several bodies at one date, call computeBodiesEphemeris once, not computeBodyEphemeris several times: it evaluates only the bodies of the list and the bodies they orbit, and each of them once. Two moons of one planet share the position of the planet, the Earth and the Moon share the lunar series, and the rotation model of a body is evaluated once for everything that needs it. Entries of the catalogue outside the list are not read.

```ts
const [mars, phobos, deimos] = computeBodiesEphemeris(
    ["Mars", "Phobos", "Deimos"],
    JulianDate.fromJulianDay(2461041.5, "TDB"),
);
// phobos.position: metres from the Sun, ecliptic J2000. phobos.bodyFixedAxes: its orientation in the same frame.
```

Each result contains position, spinAxis, primeMeridianRadians, bodyFixedAxes, frame, lengthUnit, timeScale and julianDate. bodyFixedAxes is the whole orientation of the body: the three unit axes of its body-fixed frame, in the frame of position, with Z on spinAxis and X at the prime meridian (see "What a body receives at a date" for the frame). It comes from the complete rotation model, periodic terms included, so nothing has to be rebuilt from the axis and the angle. The default position is heliocentric ecliptic J2000 in metres. The evaluator does not apply light-time, aberration, nutation or atmospheric correction. Dates outside 1800-2050 require allowExtrapolation. Missing positional or rotational models produce no resolved state. Custom catalogues are supported through the catalogue option. originName defaults to Sun; another origin must be named explicitly and its orbit coefficients must be relative to it. Frame and originName identify the resulting coordinates; keys must match names and parent cycles are rejected.

The Earth orbit coefficients describe the Earth-Moon barycentre. The Earth-centre state subtracts the geocentric lunar offset weighted by the Moon fraction of the Earth-Moon gravitational parameters. The Moon state adds its geocentric offset to that Earth centre. This keeps the body identities consistent while remaining an approximate analytical model.

The elements of a satellite are in kilometres and degrees, with rates per Julian century. Their `referencePlane` says from which plane the angles are counted. `"reference-pole"`: the fixed plane whose pole is `referencePole` (right ascension and declination in equatorial J2000 degrees), with longitudes counted from the ascending node of that plane on the J2000 equator; the catalogue uses it for 18 moons, with the Laplace plane of the NASA JPL table of mean elements. `"parent-equatorial"`: the equator of the parent at the date, from its rotation model; the catalogue uses it for Triton. A custom catalogue may use either. These orbits are precessing ellipses that follow NASA Horizons within a few degrees, and far less well for Mimas: see `docs/MODELS.md`.

## Star values and emitted light

A star is described by values, not by the ranges of its spectral class. IStarDescriptor carries the effective temperature, the radius and the luminosity as Quantia quantities, an optional Morgan-Keenan designation, and the source of the values. NominalSun holds the IAU 2015 nominal values of the Sun, and SolarSystemBodies.Sun.star is that same object. createStarDescriptor validates and freezes the values of another star; blackbodyLuminosity derives a luminosity from a temperature and a radius. SpectralClass.ClassFromTemperature and MorganKeenanClass.Parse link a descriptor to the class table.

createSpectralBands returns the list of wavelength bands. The number of bands is free; the default is 24 equal bands over 380 to 780 nm, each sampled at its midpoint, which are the wavelengths the atmosphere package samples. Pass count, lower and upper to change them. The star and the atmosphere must use the same list.

planckSpectralRadiance is the Planck law. blackbodySpectralIrradiance gives the irradiance of a spherical black body at a distance, with the temperature and the radius of the star as parameters. blackbodyBandIrradiances does the same for a list of bands. Wavelengths, temperatures, radii and distances are Quantia values. Quantia has no quantity for a spectral irradiance, so results are plain numbers in watts per square metre per nanometre.

## What a body receives at a date

computeStellarIllumination(bodyName, instant, options) returns a StellarIllumination, or undefined when the body has no resolved position and orientation. It contains:

- spectralIrradiance: one value per band, in the order of bands, in watts per square metre per nanometre, on a surface facing the star and above any atmosphere;
- directionBodyFixed: the unit vector from the centre of the body toward the star, in the body-fixed frame;
- angularRadiusRadians: the apparent angular radius of the star, with the Quantia getter angularRadius;
- distanceMetres and its getter distance, directionEclipticJ2000, the bands, and the date labels of the ephemeris.

The body-fixed frame has its origin at the centre of the body. Z is the spin axis, toward the pole given by the rotation model. X lies in the equator, through the prime meridian. Y completes a right-handed frame, at longitude 90 degrees east. For the Earth this is the Earth-centred, Earth-fixed frame with a polar Z axis. computeBodyFixedAxes returns these axes in ecliptic J2000, and eclipticToBodyFixed converts any vector. subStellarLatitudeRadians and subStellarLongitudeRadians give the point where the star is overhead, east positive.

The star is the catalogue entry named by the starName option. By default it is the coordinate origin of the ephemeris. The entry must carry star values, otherwise a TypeError is thrown. The bands option replaces the default bands. The catalogue, originName and allowExtrapolation options act as in the ephemeris. Only the lit body, the star and the bodies they orbit are evaluated, each once, as with computeBodiesEphemeris; other entries of the catalogue are not read, so an error in one of them is not reported. apparentAngularRadius and relativeIrradiance remain available for geometry alone.

## Declared atmospheres

A catalogue entry may carry an atmosphere, an IAtmosphereDescriptor. It declares the air as slices of altitude ordered from the lowest, each starting where the previous one ends. A slice (IAtmosphereSlice) carries the altitude of its base and of its top, its gases with their proportion (mole fraction) and molar mass, the temperature at its base, its temperature gradient in kelvin per metre, and its particles. The descriptor carries one pressure: the pressure at the base of the first slice. Altitudes are heights above the reference ellipsoid and may be negative. The last slice may have no top when its gradient is not negative.

Three states are distinct. SolarSystemBodies.Earth.atmosphere and SolarSystemBodies.Mars.atmosphere are declared with slices. SolarSystemBodies.Moon.atmosphere is declared without air: no slice and a zero pressure. The other entries have no atmosphere property: their air is not declared yet, which says nothing about whether they have one.

AtmosphereProfile takes a descriptor and a gravity, and answers at any altitude: temperatureKelvinAt, pressurePascalsAt and numberDensityPerM3At take metres and return SI numbers, and stateAt takes a Length and returns an AtmosphereState with Quantia getters. atmosphereTemperatureAt, atmospherePressureAt and atmosphereNumberDensityAt are the one-call forms. Outside the declared slices nothing is declared and every function returns undefined; this includes every altitude of a body without air. Pass the gravity of the body, for example SolarSystemBodies.Mars.gravity. createAtmosphereDescriptor validates and freezes a custom declaration.

A descriptor holds no optical coefficient. The atmosphere package reads the gases, the particles and the profile, and computes from them how the air scatters and absorbs light.

## Earth observations

EarthObserver accepts Quantia Angle latitude and longitude. sunEvents and moonEvents accept the same Quantia coordinates. The numeric CelestialTracker geographic methods use degrees. HorizonVector exposes azimuthRadians, altitudeRadians and optional distanceMetres, plus Quantia getters azimuth, altitude and distance. Azimuth is measured from south toward west. EquatorialVector right ascension and declination are radians, and its optional distance is metres.

Solar event results include solarNoon, nadir and an events array. Each threshold record has riseName, setName, thresholdDegrees and a status of crosses, above or below. Rise and set times exist only for crossing events. Polar no-crossing cases have explicit status instead of Invalid Date values.

Moon crossings are computed over a UTC day using five-minute brackets and bisection. status is crosses when crossings are detected; otherwise above or below describes the sampled side of the horizon. Sampling can miss a grazing tangency, so no-crossing status is a numerical result rather than a precision guarantee. Lunar altitude includes an empirical Earth refraction correction and must not be used as a Mars atmosphere model.

## Spectral metadata and display colours

MorganKeenanClass parses OBAFGKM subtypes with a limited luminosity suffix grammar. SpectralClass.HarvardClassification and HarvardClassificationIndex expose descriptive metadata. QuantityBounds contains a lower bound and an optional upper bound; a missing upper bound is unknown and has no artificial zero width.

StellarDisplayColor is an empirical display lookup. It returns an independent RGBAColor, does not mutate shared rows and throws when a luminosity class has no display data. Its values are display channels, not a stellar emission spectrum: use the star values and the black-body functions for physical lighting. Numeric lookup temperatures mean kelvin; Temperature inputs are converted to kelvin.

## Errors and mutability

Invalid numeric data and unsupported solver controls throw RangeError. Missing units, inconsistent catalogue identities and cyclic parents throw TypeError. Quantia inputs to KeplerOrbit and QuantityBounds are copied. Catalogue entries and their physical values are immutable, including star descriptors, atmosphere descriptors, band lists and illumination results. Display-colour results and observer vectors are independent mutable values. No general gravitational integration or uncertainty propagation is supplied.

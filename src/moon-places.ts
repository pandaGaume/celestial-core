import { SelenographicLocation } from "./selenography";

/**
 * Named lunar sites in selenographic degrees, north-positive latitude and east-positive longitude. These are catalogue coordinates, not an Earth datum.
 *
 * Sources, read on 5 December 2026:
 * - Apollo sites: the Lunar Module positions of the NASA page "Apollo Landing Site Coordinates",
 *   https://nssdc.gsfc.nasa.gov/planetary/lunar/lunar_sites.html, planetocentric in the Mean Earth/Polar Axis
 *   frame of the DE421 ephemeris, measured on Lunar Reconnaissance Orbiter images.
 * - Other names: the centre coordinates of the IAU Gazetteer of Planetary Nomenclature,
 *   https://planetarynames.wr.usgs.gov, kept by the U.S. Geological Survey. It is the official list of lunar
 *   names, but it is not published by a space agency. Some property names differ from the official names:
 *   MareSereniatis is Mare Serenitatis, VallisSnelius is Vallis Snellius, VallisAlpina is Vallis Alpes,
 *   MalabertCrater is the crater Malapert, ShackletonCrater is Shackleton and InaCaldera is Ina.
 * - AristarPlateau and GruithuisenDomes have no official name in the gazetteer, so no source gives their
 *   coordinates; they are kept as they were.
 */
export class MoonKnownPlaces {
    // ── Apollo Landing Sites ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static ApolloLandingSites = {
        /** Apollo11 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo11: new SelenographicLocation(0.67416, 23.47314), // Sea of Tranquility

        /** Apollo12 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo12: new SelenographicLocation(-3.0128, -23.4219), // Ocean of Storms

        /** Apollo14 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo14: new SelenographicLocation(-3.64589, -17.47194), // Fra Mauro

        /** Apollo15 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo15: new SelenographicLocation(26.13239, 3.6333), // Hadley–Apennine

        /** Apollo16 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo16: new SelenographicLocation(-8.9734, 15.5011), // Descartes Highlands

        /** Apollo17 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo17: new SelenographicLocation(20.1911, 30.7723), // Taurus–Littrow
    };

    // ── Major Craters ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static Craters = {
        /** Tycho selenographic location; latitude and east-positive longitude are degrees. */
        Tycho: new SelenographicLocation(-43.3, -11.22), // Prominent ray crater

        /** Copernicus selenographic location; latitude and east-positive longitude are degrees. */
        Copernicus: new SelenographicLocation(9.62, -20.08), // Large impact crater

        /** Aristarchus selenographic location; latitude and east-positive longitude are degrees. */
        Aristarchus: new SelenographicLocation(23.73, -47.49), // Brightest large crater

        /** Kepler selenographic location; latitude and east-positive longitude are degrees. */
        Kepler: new SelenographicLocation(8.12, -38.01), // Ray crater in Oceanus Procellarum

        /** Plato selenographic location; latitude and east-positive longitude are degrees. */
        Plato: new SelenographicLocation(51.62, -9.38), // Dark-floored crater near Mare Imbrium

        /** Clavius selenographic location; latitude and east-positive longitude are degrees. */
        Clavius: new SelenographicLocation(-58.62, -14.73), // One of the largest craters

        /** Grimaldi selenographic location; latitude and east-positive longitude are degrees. */
        Grimaldi: new SelenographicLocation(-5.38, -68.36), // Dark-floored basin

        /** Theophilus selenographic location; latitude and east-positive longitude are degrees. */
        Theophilus: new SelenographicLocation(-11.45, 26.28), // Terraced walls crater

        /** Eratosthenes selenographic location; latitude and east-positive longitude are degrees. */
        Eratosthenes: new SelenographicLocation(14.47, -11.32), // South of Mare Imbrium

        /** Archimedes selenographic location; latitude and east-positive longitude are degrees. */
        Archimedes: new SelenographicLocation(29.72, -3.99), // Flooded crater in Mare Imbrium

        /** Ptolemaeus selenographic location; latitude and east-positive longitude are degrees. */
        Ptolemaeus: new SelenographicLocation(-9.16, -1.84), // Large walled plain

        /** Alphonsus selenographic location; latitude and east-positive longitude are degrees. */
        Alphonsus: new SelenographicLocation(-13.39, -2.85), // Central peak crater

        /** Arzachel selenographic location; latitude and east-positive longitude are degrees. */
        Arzachel: new SelenographicLocation(-18.26, -1.93), // Well-preserved crater

        /** Langrenus selenographic location; latitude and east-positive longitude are degrees. */
        Langrenus: new SelenographicLocation(-8.86, 61.04), // Eastern limb crater

        /** Petavius selenographic location; latitude and east-positive longitude are degrees. */
        Petavius: new SelenographicLocation(-25.39, 60.78), // Large crater with rille
    };

    // ── Maria (Lunar Seas) ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static Maria = {
        /** MareTranquillitatis selenographic location; latitude and east-positive longitude are degrees. */
        MareTranquillitatis: new SelenographicLocation(8.35, 30.83), // Sea of Tranquility

        /** MareSereniatis selenographic location; latitude and east-positive longitude are degrees. */
        MareSereniatis: new SelenographicLocation(27.29, 18.36), // Sea of Serenity

        /** MareImbrium selenographic location; latitude and east-positive longitude are degrees. */
        MareImbrium: new SelenographicLocation(34.72, -14.91), // Sea of Showers

        /** MareCrisium selenographic location; latitude and east-positive longitude are degrees. */
        MareCrisium: new SelenographicLocation(16.18, 59.1), // Sea of Crises

        /** MareFecunditatis selenographic location; latitude and east-positive longitude are degrees. */
        MareFecunditatis: new SelenographicLocation(-7.83, 53.67), // Sea of Fertility

        /** MareNectaris selenographic location; latitude and east-positive longitude are degrees. */
        MareNectaris: new SelenographicLocation(-15.19, 34.6), // Sea of Nectar

        /** MareHumorum selenographic location; latitude and east-positive longitude are degrees. */
        MareHumorum: new SelenographicLocation(-24.48, -38.57), // Sea of Moisture

        /** MareNubium selenographic location; latitude and east-positive longitude are degrees. */
        MareNubium: new SelenographicLocation(-20.59, -17.29), // Sea of Clouds

        /** OceanusProcellarum selenographic location; latitude and east-positive longitude are degrees. */
        OceanusProcellarum: new SelenographicLocation(20.67, -56.68), // Ocean of Storms

        /** MareFrigoris selenographic location; latitude and east-positive longitude are degrees. */
        MareFrigoris: new SelenographicLocation(57.59, -0.01), // Sea of Cold

        /** MareMarginis selenographic location; latitude and east-positive longitude are degrees. */
        MareMarginis: new SelenographicLocation(12.7, 86.52), // Sea of the Edge

        /** MareVaporum selenographic location; latitude and east-positive longitude are degrees. */
        MareVaporum: new SelenographicLocation(13.2, 4.09), // Sea of Vapors
    };

    // ── Mountains and Ranges ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static Mountains = {
        /** MontesApenninus selenographic location; latitude and east-positive longitude are degrees. */
        MontesApenninus: new SelenographicLocation(19.87, 0.03), // Apennine Mountains

        /** MontesAlpes selenographic location; latitude and east-positive longitude are degrees. */
        MontesAlpes: new SelenographicLocation(48.36, -0.58), // Lunar Alps

        /** MontesCaucasus selenographic location; latitude and east-positive longitude are degrees. */
        MontesCaucasus: new SelenographicLocation(37.52, 9.93), // Caucasus Mountains

        /** MontesJura selenographic location; latitude and east-positive longitude are degrees. */
        MontesJura: new SelenographicLocation(47.49, -36.11), // Jura Mountains

        /** MontesCarpatus selenographic location; latitude and east-positive longitude are degrees. */
        MontesCarpatus: new SelenographicLocation(14.57, -23.62), // Carpathian Mountains

        /** MonsPiton selenographic location; latitude and east-positive longitude are degrees. */
        MonsPiton: new SelenographicLocation(40.72, -0.92), // Isolated peak in Mare Imbrium

        /** MonsHuygens selenographic location; latitude and east-positive longitude are degrees. */
        MonsHuygens: new SelenographicLocation(19.92, -2.86), // Tallest lunar mountain (~5500m)

        /** MonsHadley selenographic location; latitude and east-positive longitude are degrees. */
        MonsHadley: new SelenographicLocation(26.69, 4.12), // Near Apollo 15 site

        /** MonsBradley selenographic location; latitude and east-positive longitude are degrees. */
        MonsBradley: new SelenographicLocation(21.73, 0.38), // Apennine range

        /** MontesRook selenographic location; latitude and east-positive longitude are degrees. */
        MontesRook: new SelenographicLocation(-19.49, -94.95), // Orientale basin ring
    };

    // ── Rilles and Valleys ──
    /**
     * Public RillesAndValleys metadata for MoonKnownPlaces. See the class contract for unit conventions.
     */
    public static RillesAndValleys = {
        /** RimaHadley selenographic location; latitude and east-positive longitude are degrees. */
        RimaHadley: new SelenographicLocation(25.72, 3.15), // Sinuous rille, Apollo 15

        /** VallisSnelius selenographic location; latitude and east-positive longitude are degrees. */
        VallisSnelius: new SelenographicLocation(-30.93, 57.84), // Linear valley

        /** VallisAlpina selenographic location; latitude and east-positive longitude are degrees. */
        VallisAlpina: new SelenographicLocation(49.21, 3.63), // Alpine Valley cutting through Montes Alpes

        /** VallisSchroteri selenographic location; latitude and east-positive longitude are degrees. */
        VallisSchroteri: new SelenographicLocation(26.16, -51.58), // Schröter's Valley, largest sinuous rille

        /** RimaAriadaeus selenographic location; latitude and east-positive longitude are degrees. */
        RimaAriadaeus: new SelenographicLocation(6.48, 13.44), // Linear rille

        /** RimaHyginus selenographic location; latitude and east-positive longitude are degrees. */
        RimaHyginus: new SelenographicLocation(7.62, 6.77), // Rille with central crater
    };

    // ── Exploration Candidates (Artemis / Future) ──
    /**
     * Public ExplorationCandidates metadata for MoonKnownPlaces. See the class contract for unit conventions.
     */
    public static ExplorationCandidates = {
        /** ShackletonCrater selenographic location; latitude and east-positive longitude are degrees. */
        ShackletonCrater: new SelenographicLocation(-89.67, 129.78), // South pole, permanently shadowed

        /** MalabertCrater selenographic location; latitude and east-positive longitude are degrees. */
        MalabertCrater: new SelenographicLocation(-85, 11.4), // Potential landing site

        /** AristarPlateau selenographic location; latitude and east-positive longitude are degrees. */
        AristarPlateau: new SelenographicLocation(25.5, -51.0), // Aristarchus Plateau

        /** GruithuisenDomes selenographic location; latitude and east-positive longitude are degrees. */
        GruithuisenDomes: new SelenographicLocation(36.3, -40.0), // Volcanic domes

        /** ReinerGamma selenographic location; latitude and east-positive longitude are degrees. */
        ReinerGamma: new SelenographicLocation(7.39, -58.96), // Magnetic anomaly swirl

        /** InaCaldera selenographic location; latitude and east-positive longitude are degrees. */
        InaCaldera: new SelenographicLocation(18.66, 5.3), // Irregular mare patch (recent volcanism?)
    };
}

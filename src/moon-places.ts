import { SelenographicLocation } from "./selenography";

/**
 * Named lunar sites in selenographic degrees, north-positive latitude and east-positive longitude. These are catalogue coordinates, not an Earth datum.
 */
export class MoonKnownPlaces {
    // ── Apollo Landing Sites ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static ApolloLandingSites = {
        /** Apollo11 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo11: new SelenographicLocation(0.6744, 23.4731), // Sea of Tranquility

        /** Apollo12 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo12: new SelenographicLocation(-3.0128, -23.4219), // Ocean of Storms

        /** Apollo14 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo14: new SelenographicLocation(-3.6453, -17.4714), // Fra Mauro

        /** Apollo15 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo15: new SelenographicLocation(26.1322, 3.6339), // Hadley–Apennine

        /** Apollo16 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo16: new SelenographicLocation(-8.9734, 15.4986), // Descartes Highlands

        /** Apollo17 selenographic location; latitude and east-positive longitude are degrees. */
        Apollo17: new SelenographicLocation(20.1908, 30.7653), // Taurus–Littrow
    };

    // ── Major Craters ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static Craters = {
        /** Tycho selenographic location; latitude and east-positive longitude are degrees. */
        Tycho: new SelenographicLocation(-43.31, -11.36), // Prominent ray crater

        /** Copernicus selenographic location; latitude and east-positive longitude are degrees. */
        Copernicus: new SelenographicLocation(9.62, -20.08), // Large impact crater

        /** Aristarchus selenographic location; latitude and east-positive longitude are degrees. */
        Aristarchus: new SelenographicLocation(23.73, -47.49), // Brightest large crater

        /** Kepler selenographic location; latitude and east-positive longitude are degrees. */
        Kepler: new SelenographicLocation(8.12, -38.01), // Ray crater in Oceanus Procellarum

        /** Plato selenographic location; latitude and east-positive longitude are degrees. */
        Plato: new SelenographicLocation(51.62, -9.38), // Dark-floored crater near Mare Imbrium

        /** Clavius selenographic location; latitude and east-positive longitude are degrees. */
        Clavius: new SelenographicLocation(-58.41, -14.05), // One of the largest craters

        /** Grimaldi selenographic location; latitude and east-positive longitude are degrees. */
        Grimaldi: new SelenographicLocation(-5.2, -68.36), // Dark-floored basin

        /** Theophilus selenographic location; latitude and east-positive longitude are degrees. */
        Theophilus: new SelenographicLocation(-11.4, 26.28), // Terraced walls crater

        /** Eratosthenes selenographic location; latitude and east-positive longitude are degrees. */
        Eratosthenes: new SelenographicLocation(14.47, -11.32), // South of Mare Imbrium

        /** Archimedes selenographic location; latitude and east-positive longitude are degrees. */
        Archimedes: new SelenographicLocation(29.72, -4.04), // Flooded crater in Mare Imbrium

        /** Ptolemaeus selenographic location; latitude and east-positive longitude are degrees. */
        Ptolemaeus: new SelenographicLocation(-9.21, -1.83), // Large walled plain

        /** Alphonsus selenographic location; latitude and east-positive longitude are degrees. */
        Alphonsus: new SelenographicLocation(-13.39, -2.98), // Central peak crater

        /** Arzachel selenographic location; latitude and east-positive longitude are degrees. */
        Arzachel: new SelenographicLocation(-18.21, -1.88), // Well-preserved crater

        /** Langrenus selenographic location; latitude and east-positive longitude are degrees. */
        Langrenus: new SelenographicLocation(-8.86, 60.97), // Eastern limb crater

        /** Petavius selenographic location; latitude and east-positive longitude are degrees. */
        Petavius: new SelenographicLocation(-25.3, 60.4), // Large crater with rille
    };

    // ── Maria (Lunar Seas) ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static Maria = {
        /** MareTranquillitatis selenographic location; latitude and east-positive longitude are degrees. */
        MareTranquillitatis: new SelenographicLocation(8.5, 31.4), // Sea of Tranquility

        /** MareSereniatis selenographic location; latitude and east-positive longitude are degrees. */
        MareSereniatis: new SelenographicLocation(28.0, 17.5), // Sea of Serenity

        /** MareImbrium selenographic location; latitude and east-positive longitude are degrees. */
        MareImbrium: new SelenographicLocation(32.8, -15.6), // Sea of Showers

        /** MareCrisium selenographic location; latitude and east-positive longitude are degrees. */
        MareCrisium: new SelenographicLocation(17.0, 59.1), // Sea of Crises

        /** MareFecunditatis selenographic location; latitude and east-positive longitude are degrees. */
        MareFecunditatis: new SelenographicLocation(-7.8, 51.3), // Sea of Fertility

        /** MareNectaris selenographic location; latitude and east-positive longitude are degrees. */
        MareNectaris: new SelenographicLocation(-15.2, 35.5), // Sea of Nectar

        /** MareHumorum selenographic location; latitude and east-positive longitude are degrees. */
        MareHumorum: new SelenographicLocation(-24.4, -38.6), // Sea of Moisture

        /** MareNubium selenographic location; latitude and east-positive longitude are degrees. */
        MareNubium: new SelenographicLocation(-21.3, -16.6), // Sea of Clouds

        /** OceanusProcellarum selenographic location; latitude and east-positive longitude are degrees. */
        OceanusProcellarum: new SelenographicLocation(18.4, -57.4), // Ocean of Storms

        /** MareFrigoris selenographic location; latitude and east-positive longitude are degrees. */
        MareFrigoris: new SelenographicLocation(56.0, 1.4), // Sea of Cold

        /** MareMarginis selenographic location; latitude and east-positive longitude are degrees. */
        MareMarginis: new SelenographicLocation(13.3, 86.1), // Sea of the Edge

        /** MareVaporum selenographic location; latitude and east-positive longitude are degrees. */
        MareVaporum: new SelenographicLocation(13.3, 3.6), // Sea of Vapors
    };

    // ── Mountains and Ranges ──
    /**
     * Named selenographic locations, expressed in degrees.
     */
    public static Mountains = {
        /** MontesApenninus selenographic location; latitude and east-positive longitude are degrees. */
        MontesApenninus: new SelenographicLocation(18.9, -3.7), // Apennine Mountains

        /** MontesAlpes selenographic location; latitude and east-positive longitude are degrees. */
        MontesAlpes: new SelenographicLocation(46.4, -0.8), // Lunar Alps

        /** MontesCaucasus selenographic location; latitude and east-positive longitude are degrees. */
        MontesCaucasus: new SelenographicLocation(38.4, 10.0), // Caucasus Mountains

        /** MontesJura selenographic location; latitude and east-positive longitude are degrees. */
        MontesJura: new SelenographicLocation(47.1, -34.0), // Jura Mountains

        /** MontesCarpatus selenographic location; latitude and east-positive longitude are degrees. */
        MontesCarpatus: new SelenographicLocation(14.5, -24.4), // Carpathian Mountains

        /** MonsPiton selenographic location; latitude and east-positive longitude are degrees. */
        MonsPiton: new SelenographicLocation(40.6, -1.1), // Isolated peak in Mare Imbrium

        /** MonsHuygens selenographic location; latitude and east-positive longitude are degrees. */
        MonsHuygens: new SelenographicLocation(19.9, -2.9), // Tallest lunar mountain (~5500m)

        /** MonsHadley selenographic location; latitude and east-positive longitude are degrees. */
        MonsHadley: new SelenographicLocation(26.5, 4.7), // Near Apollo 15 site

        /** MonsBradley selenographic location; latitude and east-positive longitude are degrees. */
        MonsBradley: new SelenographicLocation(22.0, 1.0), // Apennine range

        /** MontesRook selenographic location; latitude and east-positive longitude are degrees. */
        MontesRook: new SelenographicLocation(-20.6, -82.5), // Orientale basin ring
    };

    // ── Rilles and Valleys ──
    /**
     * Public RillesAndValleys metadata for MoonKnownPlaces. See the class contract for unit conventions.
     */
    public static RillesAndValleys = {
        /** RimaHadley selenographic location; latitude and east-positive longitude are degrees. */
        RimaHadley: new SelenographicLocation(25.0, 3.0), // Sinuous rille, Apollo 15

        /** VallisSnelius selenographic location; latitude and east-positive longitude are degrees. */
        VallisSnelius: new SelenographicLocation(-31.1, 56.0), // Linear valley

        /** VallisAlpina selenographic location; latitude and east-positive longitude are degrees. */
        VallisAlpina: new SelenographicLocation(48.5, 3.2), // Alpine Valley cutting through Montes Alpes

        /** VallisSchroteri selenographic location; latitude and east-positive longitude are degrees. */
        VallisSchroteri: new SelenographicLocation(26.2, -50.8), // Schröter's Valley, largest sinuous rille

        /** RimaAriadaeus selenographic location; latitude and east-positive longitude are degrees. */
        RimaAriadaeus: new SelenographicLocation(6.4, 14.0), // Linear rille

        /** RimaHyginus selenographic location; latitude and east-positive longitude are degrees. */
        RimaHyginus: new SelenographicLocation(7.8, 6.3), // Rille with central crater
    };

    // ── Exploration Candidates (Artemis / Future) ──
    /**
     * Public ExplorationCandidates metadata for MoonKnownPlaces. See the class contract for unit conventions.
     */
    public static ExplorationCandidates = {
        /** ShackletonCrater selenographic location; latitude and east-positive longitude are degrees. */
        ShackletonCrater: new SelenographicLocation(-89.67, 0.0), // South pole, permanently shadowed

        /** MalabertCrater selenographic location; latitude and east-positive longitude are degrees. */
        MalabertCrater: new SelenographicLocation(10.15, -20.73), // Potential landing site

        /** AristarPlateau selenographic location; latitude and east-positive longitude are degrees. */
        AristarPlateau: new SelenographicLocation(25.5, -51.0), // Aristarchus Plateau

        /** GruithuisenDomes selenographic location; latitude and east-positive longitude are degrees. */
        GruithuisenDomes: new SelenographicLocation(36.3, -40.0), // Volcanic domes

        /** ReinerGamma selenographic location; latitude and east-positive longitude are degrees. */
        ReinerGamma: new SelenographicLocation(7.5, -59.0), // Magnetic anomaly swirl

        /** InaCaldera selenographic location; latitude and east-positive longitude are degrees. */
        InaCaldera: new SelenographicLocation(18.65, 5.3), // Irregular mare patch (recent volcanism?)
    };
}

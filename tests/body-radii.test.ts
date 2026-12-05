import { readFileSync } from "node:fs";
import { Ellipsoid } from "@spacexr/geodesy";
import { Length } from "@spacexr/quantia";
import { describe, expect, it } from "vitest";
import { SolarSystemBodies } from "../src";

/** Radii of one body as read in the NASA sources; see tests/fixtures/body-radii.json. */
interface IPublishedRadii {
    kernel?: "pck00011" | "pck00010";
    kernelRadiiKm?: [number, number, number];
    ellipsoid?: "WGS84";
    factSheetRadiiKm?: [number, number];
    extentKm?: [number, number, number];
    diameterKm?: number;
    meanRadiusKm: number;
    meanRadiusSource: "factSheet" | "satellitePhysicalParameters" | "smallBodyDatabase";
}

const published = JSON.parse(readFileSync(new URL("./fixtures/body-radii.json", import.meta.url), "utf8")) as {
    bodies: Record<string, IPublishedRadii>;
};

/** Metres, to the micrometre: the catalogue writes the kilometre values of the sources in metres. */
const metres = (km: number) => km * 1000;

describe("radii of the catalogue", () => {
    it("covers every body of the catalogue", () => {
        expect(Object.keys(published.bodies).sort()).toEqual(Object.keys(SolarSystemBodies).sort());
    });
    it("gives each body the mean radius of its source", () => {
        for (const [name, radii] of Object.entries(published.bodies)) {
            const mean = SolarSystemBodies[name].meanRadius.getValue(Length.Units.m);
            expect(mean, name).toBeCloseTo(metres(radii.meanRadiusKm), 6);
        }
    });
    it("takes the kernel shape when it has two equal equatorial radii, and a sphere of the mean radius otherwise", () => {
        let kernelShapes = 0,
            spheres = 0;
        for (const [name, radii] of Object.entries(published.bodies)) {
            if (radii.ellipsoid) continue;
            const { ellipsoid } = SolarSystemBodies[name];
            const kernel = radii.kernelRadiiKm;
            if (kernel && kernel[0] === kernel[1]) {
                expect(ellipsoid.semiMajorAxis, name).toBeCloseTo(metres(kernel[0]), 6);
                expect(ellipsoid.semiMinorAxis, name).toBeCloseTo(metres(kernel[2]), 6);
                kernelShapes++;
            } else {
                expect(ellipsoid.semiMajorAxis, name).toBeCloseTo(metres(radii.meanRadiusKm), 6);
                expect(ellipsoid.semiMinorAxis, name).toBe(ellipsoid.semiMajorAxis);
                spheres++;
            }
        }
        expect(kernelShapes).toBe(16);
        expect(spheres).toBe(14);
    });
    it("keeps WGS84 for the Earth, with the radii of the NASA Earth Fact Sheet", () => {
        const earth = published.bodies.Earth;
        expect(SolarSystemBodies.Earth.ellipsoid).toBe(Ellipsoid.WGS84);
        // The fact sheet prints the radii to the metre.
        expect(Math.abs(Ellipsoid.WGS84.semiMajorAxis - metres(earth.factSheetRadiiKm![0]))).toBeLessThan(0.5);
        expect(Math.abs(Ellipsoid.WGS84.semiMinorAxis - metres(earth.factSheetRadiiKm![1]))).toBeLessThan(0.5);
    });
    it("takes half the diameter of the Small-Body Database when the three extents differ", () => {
        for (const name of ["Ceres", "Vesta"]) {
            const radii = published.bodies[name];
            expect(new Set(radii.extentKm).size, name).toBe(3);
            expect(radii.meanRadiusKm, name).toBeCloseTo(radii.diameterKm! / 2, 9);
        }
    });
});

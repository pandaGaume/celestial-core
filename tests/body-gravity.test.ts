import { readFileSync } from "node:fs";
import { Acceleration } from "@spacexr/quantia";
import { describe, expect, it } from "vitest";
import { SolarSystemBodies } from "../src";

/** GM of one body and the gravity its fact sheet prints; see tests/fixtures/body-gravity.json. */
interface IPublishedGravity {
    gmKm3PerS2: number;
    gmSource: "factSheet" | "satellitePhysicalParameters" | "smallBodyDatabase";
    factSheetMeanGravity?: number;
    factSheetDecimals?: number;
    factSheetEquatorGravity?: number;
}

const read = (name: string) => JSON.parse(readFileSync(new URL("./fixtures/" + name, import.meta.url), "utf8"));
const gravity = read("body-gravity.json") as { bodies: Record<string, IPublishedGravity> };
const radii = read("body-radii.json") as { bodies: Record<string, { meanRadiusKm: number }> };

/** Catalogue surface gravity of a body, metres per second squared. */
const catalogueGravity = (name: string) => SolarSystemBodies[name].gravity.getValue(Acceleration.Units.mps2);

describe("surface gravity of the catalogue", () => {
    it("covers every body of the catalogue", () => {
        expect(Object.keys(gravity.bodies).sort()).toEqual(Object.keys(SolarSystemBodies).sort());
    });
    it("is GM over the published mean radius squared, to four significant digits", () => {
        for (const [name, published] of Object.entries(gravity.bodies)) {
            const radiusMetres = radii.bodies[name].meanRadiusKm * 1000;
            const expected = (published.gmKm3PerS2 * 1e9) / (radiusMetres * radiusMetres);
            // Half a unit of the fourth significant digit.
            const halfUnit = 0.5 * 10 ** (Math.floor(Math.log10(expected)) - 3);
            expect(Math.abs(catalogueGravity(name) - expected), name).toBeLessThanOrEqual(halfUnit * (1 + 1e-9));
        }
    });
    it("agrees with the mean surface gravity printed by the NASA fact sheets", () => {
        let checked = 0;
        for (const [name, published] of Object.entries(gravity.bodies)) {
            if (published.factSheetMeanGravity === undefined) continue;
            // The printed value is rounded to its last digit; the catalogue value to its fourth significant digit.
            const tolerance = 0.5 * 10 ** -published.factSheetDecimals! + 0.0005;
            expect(Math.abs(catalogueGravity(name) - published.factSheetMeanGravity), name).toBeLessThanOrEqual(
                tolerance,
            );
            checked++;
        }
        expect(checked).toBe(9);
    });
});

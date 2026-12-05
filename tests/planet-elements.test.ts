import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SolarSystemBodies } from "../src";

const table = JSON.parse(readFileSync(new URL("./fixtures/jpl-planet-elements.json", import.meta.url), "utf8")) as {
    planets: Record<string, { elements: number[]; rates: number[] }>;
};

/** Element names of the catalogue, in the order of the columns of the JPL table. */
const keys = ["a", "e", "I", "L", "varpi", "Omega"] as const;

describe("orbits of the planets", () => {
    it("are the values of Table 1 of the JPL approximate positions of the planets", () => {
        let compared = 0;
        for (const [name, row] of Object.entries(table.planets)) {
            const orbit = SolarSystemBodies[name].orbit as unknown as Record<string, number>;
            keys.forEach((key, column) => {
                expect(orbit[key], name + " " + key).toBe(row.elements[column]);
                expect(orbit[key + "Dot"], name + " " + key + "Dot").toBe(row.rates[column]);
                compared += 2;
            });
        }
        expect(compared).toBe(96);
    });
});

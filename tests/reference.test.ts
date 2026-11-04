import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { computeBodyEphemeris, JulianDate } from "../src";
interface IReference {
    name: string;
    julianDate: number;
    metres: number[];
    toleranceMetres: number;
    source: string;
}
const data = JSON.parse(readFileSync(new URL("./fixtures/horizons-j2000.json", import.meta.url), "utf8")) as {
    fixtures: IReference[];
};
describe("independent NASA/JPL Horizons migration references", () => {
    for (const fixture of data.fixtures)
        it(fixture.name + " J2000 geometric vector", () => {
            const body = computeBodyEphemeris(fixture.name, JulianDate.fromJulianDay(fixture.julianDate, "TDB"));
            expect(body).toBeDefined();
            const error = Math.hypot(
                body!.position.x - fixture.metres[0],
                body!.position.y - fixture.metres[1],
                body!.position.z - fixture.metres[2],
            );
            expect(error).toBeLessThan(fixture.toleranceMetres);
            expect(fixture.source.startsWith("https://ssd.jpl.nasa.gov/")).toBe(true);
        });
});

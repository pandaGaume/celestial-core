import { describe, expect, it } from "vitest";
import { Mars2000, SolarSystemBodies } from "../src/catalog";

describe("Mars 2000 reference", () => {
    it("is exported by the celestial catalogue and used by Mars with exact semi-axes", () => {
        expect(Mars2000.semiMajorAxis).toBe(3396190);
        expect(Mars2000.semiMinorAxis).toBe(3376200);
        expect(SolarSystemBodies.Mars!.ellipsoid).toBe(Mars2000);
    });
});

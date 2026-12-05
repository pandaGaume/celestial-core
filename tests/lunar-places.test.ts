import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MoonKnownPlaces, type SelenographicLocation } from "../src";

/** One place as published; see tests/fixtures/lunar-places.json. */
interface IPublishedPlace {
    name: string;
    latitude: number;
    longitude: number;
    source: "nssdcApolloSites" | "iauGazetteer";
}

const published = JSON.parse(readFileSync(new URL("./fixtures/lunar-places.json", import.meta.url), "utf8")) as {
    places: Record<string, Record<string, IPublishedPlace>>;
    unsourced: Record<string, string[]>;
};

/** The groups of places of the catalogue, by group name. */
const groups = MoonKnownPlaces as unknown as Record<string, Record<string, SelenographicLocation>>;
const groupNames = ["ApolloLandingSites", "Craters", "Maria", "Mountains", "RillesAndValleys", "ExplorationCandidates"];

describe("lunar places of the catalogue", () => {
    it("gives every published place its published coordinates", () => {
        let checked = 0;
        for (const [group, places] of Object.entries(published.places))
            for (const [property, place] of Object.entries(places)) {
                const location = groups[group][property];
                expect(location.latitude, property).toBe(place.latitude);
                expect(location.longitude, property).toBe(place.longitude);
                checked++;
            }
        expect(checked).toBe(53);
    });
    it("lists every place of the catalogue, with or without a source", () => {
        for (const group of groupNames) {
            const listed = [...Object.keys(published.places[group] ?? {}), ...(published.unsourced[group] ?? [])];
            expect(listed.sort(), group).toEqual(Object.keys(groups[group]).sort());
        }
    });
});

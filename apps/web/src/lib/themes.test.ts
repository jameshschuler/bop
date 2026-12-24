import { describe, expect, it } from "vitest";
import { maxThemeLength } from "./mixes";
import { mixThemes, themeIdeas } from "./themes";

describe("mixThemes", () => {
	it("are unique and fit in a theme", () => {
		const lower = mixThemes.map((theme) => theme.toLowerCase());
		expect(new Set(lower).size).toBe(mixThemes.length);
		for (const theme of mixThemes) {
			expect(theme.length).toBeLessThanOrEqual(maxThemeLength);
		}
	});
});

describe("themeIdeas", () => {
	it("gives the asked-for number of different themes", () => {
		const ideas = themeIdeas([], 3, 1);
		expect(ideas).toHaveLength(3);
		expect(new Set(ideas).size).toBe(3);
		for (const idea of ideas) {
			expect(mixThemes).toContain(idea);
		}
	});

	it("gives the same ideas for the same seed", () => {
		expect(themeIdeas([], 3, 42)).toEqual(themeIdeas([], 3, 42));
	});

	it("gives different ideas for different seeds", () => {
		expect(themeIdeas([], 3, 1)).not.toEqual(themeIdeas([], 3, 2));
	});

	it("skips themes the club has used, ignoring case and spacing", () => {
		const used = mixThemes.slice(0, mixThemes.length - 3);
		const skip = used.map((theme) => `  ${theme.toUpperCase()} `);
		expect(themeIdeas(skip, 3, 7).sort()).toEqual(
			[...mixThemes.slice(-3)].sort(),
		);
	});

	it("tops up with used themes once fresh ones run low", () => {
		const fresh = mixThemes.slice(-2);
		const ideas = themeIdeas(mixThemes.slice(0, -2), 3, 7);
		expect(ideas).toHaveLength(3);
		expect(ideas.slice(0, 2).sort()).toEqual([...fresh].sort());
	});

	it("still has ideas when the club has used every theme", () => {
		expect(themeIdeas([...mixThemes], 3, 7)).toHaveLength(3);
	});

	it("never hands back the theme already typed", () => {
		for (let seed = 0; seed < 50; seed++) {
			expect(themeIdeas([], 1, seed, "duets ")).not.toEqual(["Duets"]);
			expect(themeIdeas([...mixThemes], 1, seed, "Duets")).not.toEqual([
				"Duets",
			]);
		}
	});

	it("gives nothing when asked for nothing", () => {
		expect(themeIdeas([], 0, 1)).toEqual([]);
	});
});

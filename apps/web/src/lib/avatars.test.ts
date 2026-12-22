import { describe, expect, it } from "vitest";
import { initials, squareCrop } from "./avatars";

describe("initials", () => {
	it.each([
		["Ana", "A"],
		["sam rivera", "SR"],
		["Bartholomew Featherstonehaugh-Smythe", "BF"],
		["  Mary   Jo  Kim ", "MK"],
		["Élodie", "É"],
		["🎸 Jo", "🎸J"],
		["", "?"],
		["   ", "?"],
	])("%j is %j", (name, want) => {
		expect(initials(name)).toBe(want);
	});
});

describe("squareCrop", () => {
	it.each([
		[400, 400, { x: 0, y: 0, side: 400 }],
		[1200, 800, { x: 200, y: 0, side: 800 }],
		[800, 1201, { x: 0, y: 200, side: 800 }],
		[1, 3, { x: 0, y: 1, side: 1 }],
	])("%i×%i keeps the middle square", (width, height, want) => {
		expect(squareCrop(width, height)).toEqual(want);
	});
});

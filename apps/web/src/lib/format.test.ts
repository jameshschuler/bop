import { describe, expect, it } from "vitest";
import { formatPoints, formatVotes, ordinal, plural } from "./format";

describe("plural", () => {
	it.each([
		[0, "0 songs"],
		[1, "1 song"],
		[2, "2 songs"],
	])("%i is %s", (count, want) => {
		expect(plural(count, "song", "songs")).toBe(want);
	});
});

describe("formatPoints", () => {
	it.each([
		[0, "0 pts"],
		[1, "1 pt"],
		[12, "12 pts"],
	])("%i is %s", (points, want) => {
		expect(formatPoints(points)).toBe(want);
	});
});

describe("formatVotes", () => {
	it.each([
		[0, "0 votes"],
		[1, "1 vote"],
		[3, "3 votes"],
	])("%i is %s", (votes, want) => {
		expect(formatVotes(votes)).toBe(want);
	});
});

describe("ordinal", () => {
	it.each([
		[1, "1st"],
		[2, "2nd"],
		[3, "3rd"],
		[4, "4th"],
		[11, "11th"],
		[12, "12th"],
		[13, "13th"],
		[21, "21st"],
		[22, "22nd"],
		[101, "101st"],
		[111, "111th"],
	])("%i is %s", (n, want) => {
		expect(ordinal(n)).toBe(want);
	});
});

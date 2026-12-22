import { describe, expect, it } from "vitest";
import type { MixStatus } from "#/types/api";
import {
	closeTimes,
	defaultMixForm,
	editedCloseTimes,
	endStageCopy,
	formatCountdown,
	formatDateTime,
	formatDays,
	formatMixProgress,
	formatMixStatus,
	formatMyResult,
	formatPicksLeft,
	formatResultDetail,
	formatVotesLeft,
	formatWinner,
	headerArtwork,
	isOpen,
	type MixForm,
	mixFormFrom,
	nextStep,
	parseMixEdit,
	parseMixForm,
	playerProgress,
	refetchDelay,
	stageIndex,
	tickInterval,
	trackList,
} from "./mixes";

const now = new Date(2026, 11, 17, 18, 30);

const roadTrip: MixForm = {
	theme: "  Songs for a   road trip ",
	pickingDays: 3,
	votingDays: 2,
};

describe("closeTimes", () => {
	it.each([
		["the default", defaultMixForm, 20, 22],
		["one day each", { ...roadTrip, pickingDays: 1, votingDays: 1 }, 18, 19],
		[
			"two weeks each",
			{ ...roadTrip, pickingDays: 14, votingDays: 14 },
			31,
			45,
		],
	])("closes %s at 8pm", (_name, form, picksDay, votesDay) => {
		expect(closeTimes(form, now)).toEqual({
			picksCloseAt: new Date(2026, 11, picksDay, 20),
			votesCloseAt: new Date(2026, 11, votesDay, 20),
		});
	});

	it("closes picking the next evening even when started late at night", () => {
		const late = new Date(2026, 11, 17, 23, 45);
		expect(
			closeTimes({ ...roadTrip, pickingDays: 1 }, late).picksCloseAt,
		).toEqual(new Date(2026, 11, 18, 20));
	});
});

describe("parseMixForm", () => {
	it("tidies the theme and sends UTC times", () => {
		expect(parseMixForm(roadTrip, now)).toEqual({
			theme: "Songs for a road trip",
			picksCloseAt: new Date(2026, 11, 20, 20).toISOString(),
			votesCloseAt: new Date(2026, 11, 22, 20).toISOString(),
		});
	});

	it("rejects a blank theme", () => {
		expect(parseMixForm({ ...roadTrip, theme: "   " }, now)).toBeNull();
	});
});

describe("formatDays", () => {
	it.each([
		[1, "1 day"],
		[3, "3 days"],
	])("%i is %s", (days, want) => {
		expect(formatDays(days)).toBe(want);
	});
});

describe("formatDateTime", () => {
	it("shows the day and time", () => {
		expect(formatDateTime("2026-12-20T20:00:00Z", "UTC")).toBe(
			"Sun, Dec 20, 8:00 PM",
		);
	});
});

describe("formatMixStatus", () => {
	const times = {
		picksCloseAt: "2026-12-20T20:00:00Z",
		votesCloseAt: "2026-12-22T20:00:00+00:00",
	};
	const farAway = new Date("2026-12-17T12:00:00Z");

	it.each([
		["picking", "Picking until Sun, Dec 20, 8:00 PM"],
		["voting", "Voting until Tue, Dec 22, 8:00 PM"],
		["scoring", "Counting votes"],
		["done", "Results are in"],
	] as const)("describes %s", (status, want) => {
		expect(formatMixStatus({ ...times, status }, farAway, "UTC")).toBe(want);
	});

	it.each([
		["picking", "2026-12-19T20:00:00Z", "Picking until Sun, Dec 20, 8:00 PM"],
		["picking", "2026-12-19T20:00:01Z", "Picking ends in 23h 59m 59s"],
		["picking", "2026-12-20T19:15:30Z", "Picking ends in 44m 30s"],
		["picking", "2026-12-20T19:59:51Z", "Picking ends in 9s"],
		["picking", "2026-12-20T20:00:00Z", "Picking ended"],
		["voting", "2026-12-22T17:00:00Z", "Voting ends in 3h 00m 00s"],
		["voting", "2026-12-23T09:00:00Z", "Voting ended"],
	] as const)("counts down %s at %s", (status, now, want) => {
		expect(formatMixStatus({ ...times, status }, new Date(now), "UTC")).toBe(
			want,
		);
	});
});

describe("formatCountdown", () => {
	it.each([
		[0, "0s"],
		[-5000, "0s"],
		[59_000, "59s"],
		[59_001, "1m 00s"],
		[400, "1s"],
		[60_000, "1m 00s"],
		[3_605_000, "1h 00m 05s"],
		[86_399_000, "23h 59m 59s"],
	])("%i ms is %s", (ms, want) => {
		expect(formatCountdown(ms)).toBe(want);
	});
});

describe("tickInterval", () => {
	const picking = (picksCloseAt: string) => ({
		status: "picking" as const,
		picksCloseAt,
		votesCloseAt: "2026-12-30T20:00:00Z",
	});
	const now = new Date("2026-12-17T12:00:00Z");

	it.each([
		["nothing open", [], 60_000],
		["closes in days", [picking("2026-12-20T20:00:00Z")], 60_000],
		["closes within a day", [picking("2026-12-18T08:00:00Z")], 1000],
		[
			"one of several closing soon",
			[picking("2026-12-25T20:00:00Z"), picking("2026-12-17T13:00:00Z")],
			1000,
		],
		[
			"done",
			[{ ...picking("2026-12-17T13:00:00Z"), status: "done" as const }],
			60_000,
		],
	])("%s", (_name, mixes, want) => {
		expect(tickInterval(mixes, now)).toBe(want);
	});
});

describe("refetchDelay", () => {
	const now = new Date("2026-12-17T12:00:00Z");
	const mix = (status: MixStatus, picksCloseAt: string) => ({
		status,
		picksCloseAt,
		votesCloseAt: "2026-12-30T20:00:00Z",
	});

	it.each([
		["nothing to wait for", [], false],
		["only finished mixes", [mix("done", "2026-12-17T12:10:00Z")], false],
		[
			"picking closes in 30 seconds",
			[mix("picking", "2026-12-17T12:00:30Z")],
			31_000,
		],
		[
			"closing in days checks every minute",
			[mix("picking", "2026-12-20T12:00:00Z")],
			60_000,
		],
		[
			"already past retries soon",
			[mix("picking", "2026-12-17T11:00:00Z")],
			5000,
		],
	] as const)("%s", (_name, mixes, want) => {
		expect(refetchDelay([...mixes], now)).toBe(want);
	});
});

describe("isOpen", () => {
	it.each([
		["picking", true],
		["voting", true],
		["scoring", false],
		["done", false],
	] as const)("%s is open: %s", (status, want) => {
		expect(isOpen({ status })).toBe(want);
	});
});

describe("playerProgress", () => {
	const player = (
		displayName: string,
		picks: number,
		votes: number,
		votesAllowed = 3,
	) => ({
		userId: displayName,
		displayName,
		avatarUrl: null,
		picks,
		votes,
		votesAllowed,
	});
	const base = {
		picksPerPlayer: 2,
		players: [player("Ana", 2, 3), player("Bo", 1, 1), player("Cy", 0, 0)],
	};

	it("shows who's picked while picking", () => {
		expect(playerProgress({ ...base, status: "picking" })).toEqual({
			title: "Who's picked",
			summary: "1 of 3 done",
			rows: [
				{
					userId: "Ana",
					displayName: "Ana",
					avatarUrl: null,
					label: "Picked",
					done: true,
				},
				{
					userId: "Bo",
					displayName: "Bo",
					avatarUrl: null,
					label: "1 of 2",
					done: false,
				},
				{
					userId: "Cy",
					displayName: "Cy",
					avatarUrl: null,
					label: "Not yet",
					done: false,
				},
			],
		});
	});

	it("shows who's voted while voting, leaving out players who didn't pick", () => {
		expect(playerProgress({ ...base, status: "voting" })).toEqual({
			title: "Who's voted",
			summary: "1 of 2 done",
			rows: [
				{
					userId: "Ana",
					displayName: "Ana",
					avatarUrl: null,
					label: "Voted",
					done: true,
				},
				{
					userId: "Bo",
					displayName: "Bo",
					avatarUrl: null,
					label: "1 of 3",
					done: false,
				},
			],
		});
	});

	it("counts a player done once they use the votes they're allowed", () => {
		const small = {
			...base,
			status: "voting" as const,
			players: [player("Ana", 2, 2, 2), player("Bo", 1, 1, 2)],
		};
		expect(playerProgress(small)?.rows.map((row) => row.label)).toEqual([
			"Voted",
			"1 of 2",
		]);
	});

	it.each([
		"scoring",
		"done",
	] as const)("has nothing to show when %s", (status) => {
		expect(playerProgress({ ...base, status })).toBeNull();
	});
});

describe("formatVotesLeft", () => {
	it.each([
		[0, 3, "You have 3 votes left."],
		[2, 3, "You have 1 vote left."],
		[3, 3, "You've used all your votes. Take one back to move it."],
		[0, 0, "There's nothing to vote for but your own picks."],
	])("%i used of %i", (used, allowed, want) => {
		expect(formatVotesLeft(true, used, allowed)).toBe(want);
	});

	it("tells a player who didn't pick that they can't vote", () => {
		expect(formatVotesLeft(false, 0, 0)).toBe(
			"You didn't pick a song, so you can't vote on this one.",
		);
	});
});

describe("formatPicksLeft", () => {
	it.each([
		[0, 1, "Pick 1 more song."],
		[1, 3, "Pick 2 more songs."],
		[2, 2, "You've picked all your songs. Remove one to swap it."],
	])("%i picked of %i", (picked, allowed, want) => {
		expect(formatPicksLeft(picked, allowed)).toBe(want);
	});
});

describe("endStageCopy", () => {
	const player = (picks: number) => ({
		userId: "u",
		displayName: "Sam",
		avatarUrl: null,
		picks,
		votes: 0,
		votesAllowed: 0,
	});

	it.each([
		[
			"everyone picked",
			[player(2), player(2)],
			"Everyone has picked. Voting opens right away.",
		],
		[
			"one waiting",
			[player(2), player(1)],
			"1 player hasn't finished picking. They can't pick once it ends, and voting opens right away.",
		],
		[
			"two waiting",
			[player(0), player(1), player(2)],
			"2 players haven't finished picking. They can't pick once it ends, and voting opens right away.",
		],
	])("ends picking when %s", (_name, players, description) => {
		expect(
			endStageCopy({ status: "picking", players, picksPerPlayer: 2 }),
		).toEqual({
			button: "End picking now",
			title: "End picking now?",
			description,
			action: "End picking",
		});
	});

	it("ends voting", () => {
		expect(
			endStageCopy({ status: "voting", players: [], picksPerPlayer: 1 })
				?.button,
		).toBe("End voting now");
	});

	it.each([
		"scoring",
		"done",
	] as const)("has nothing to end when %s", (status) => {
		expect(endStageCopy({ status, players: [], picksPerPlayer: 1 })).toBeNull();
	});
});

describe("formatResultDetail", () => {
	it.each([
		[3, true, "3 votes"],
		[1, true, "1 vote"],
		[0, true, "0 votes"],
		[2, false, "2 votes · Didn't vote, so no podium points"],
	])("%i votes, voted %s", (votes, voted, want) => {
		expect(formatResultDetail({ votes, voted })).toBe(want);
	});
});

describe("stageIndex", () => {
	it.each([
		["picking", 0],
		["voting", 1],
		["scoring", 2],
		["done", 2],
	] as const)("%s is stage %i", (status, want) => {
		expect(stageIndex(status)).toBe(want);
	});
});

describe("nextStep", () => {
	const mix = (
		status: MixStatus,
		picks: number,
		votes = 0,
		votesAllowed = 3,
	) => ({
		id: "m",
		theme: "Songs for a long drive",
		picksCloseAt: "2026-12-20T20:00:00Z",
		votesCloseAt: "2026-12-22T20:00:00Z",
		status,
		picksPerPlayer: 2,
		picks,
		votes,
		votesAllowed,
		progress: null,
		winner: null,
		myResult: null,
	});

	it.each([
		["no picks yet", mix("picking", 0), "Pick 2 more songs", true],
		["one pick left", mix("picking", 1), "Pick 1 more song", true],
		["all picked", mix("picking", 2), "You've picked", false],
		["voting, none cast", mix("voting", 1, 0), "Vote now", true],
		["voting, some cast", mix("voting", 1, 2), "1 vote left", true],
		["voting, all cast", mix("voting", 1, 3), "You've voted", false],
		[
			"voting, didn't pick",
			mix("voting", 0, 0, 0),
			"You didn't pick this time",
			false,
		],
		[
			"voting, nothing to vote for",
			mix("voting", 2, 0, 0),
			"Nothing to vote for",
			false,
		],
	] as const)("%s", (_name, item, label, yourTurn) => {
		expect(nextStep(item)).toEqual({ label, yourTurn });
	});

	it.each(["scoring", "done"] as const)("has no step when %s", (status) => {
		expect(nextStep(mix(status, 1))).toBeNull();
	});
});

describe("headerArtwork", () => {
	const song = (id: string, artworkUrl: string | null) => ({
		id,
		appleMusicId: id,
		title: "Midnight City",
		artist: "M83",
		artworkUrl,
		previewUrl: null,
	});
	const empty = { myPicks: [], ballot: [], results: [] };

	it("uses your first pick with art while picking", () => {
		expect(
			headerArtwork({
				...empty,
				status: "picking",
				myPicks: [song("a", null), song("b", "b.jpg")],
			}),
		).toBe("b.jpg");
	});

	it("uses the ballot while voting", () => {
		expect(
			headerArtwork({
				...empty,
				status: "voting",
				myPicks: [song("a", "a.jpg")],
				ballot: [{ ...song("c", "c.jpg"), mine: false, voted: false }],
			}),
		).toBe("c.jpg");
	});

	it("uses the winner's song when results are in", () => {
		expect(
			headerArtwork({
				...empty,
				status: "done",
				results: [
					{
						userId: "u",
						displayName: "Ana",
						avatarUrl: null,
						rank: 1,
						votes: 3,
						voted: true,
						points: 6,
						picks: [{ ...song("w", "w.jpg"), votes: 3 }],
					},
				],
			}),
		).toBe("w.jpg");
	});

	it.each([
		["nothing picked", { ...empty, status: "picking" as const }],
		["no results", { ...empty, status: "done" as const }],
	])("is empty with %s", (_name, mix) => {
		expect(headerArtwork(mix)).toBeNull();
	});
});

describe("editing a mix", () => {
	const picking = {
		theme: "Songs for a long drive",
		status: "picking" as const,
		picksCloseAt: new Date(2026, 11, 20, 20).toISOString(),
		votesCloseAt: new Date(2026, 11, 22, 20).toISOString(),
	};
	const voting = {
		...picking,
		status: "voting" as const,
		picksCloseAt: new Date(2026, 11, 16, 20).toISOString(),
		votesCloseAt: new Date(2026, 11, 19, 20).toISOString(),
	};

	it("starts the picking form from the current times", () => {
		expect(mixFormFrom(picking, now)).toEqual({
			theme: "Songs for a long drive",
			pickingDays: 3,
			votingDays: 2,
		});
	});

	it("counts voting days from today once voting is open", () => {
		expect(mixFormFrom(voting, now).votingDays).toBe(2);
	});

	it("never starts below one day", () => {
		expect(
			mixFormFrom(
				{ ...picking, picksCloseAt: new Date(2026, 11, 17, 20).toISOString() },
				now,
			).pickingDays,
		).toBe(1);
	});

	const closingToday = {
		...picking,
		picksCloseAt: new Date(2026, 11, 17, 20).toISOString(),
		votesCloseAt: new Date(2026, 11, 19, 20).toISOString(),
	};

	it("keeps both times when only the theme changes, even if picking closes today", () => {
		const initial = mixFormFrom(closingToday, now);
		expect(
			parseMixEdit(
				closingToday,
				{ ...initial, theme: "Night drives" },
				initial,
				now,
			),
		).toEqual({
			theme: "Night drives",
			picksCloseAt: closingToday.picksCloseAt,
			votesCloseAt: closingToday.votesCloseAt,
		});
	});

	it("moves picking, and voting after it, when the picking stepper changes", () => {
		const initial = mixFormFrom(picking, now);
		expect(
			editedCloseTimes(picking, { ...initial, pickingDays: 1 }, initial, now),
		).toEqual({
			picksCloseAt: new Date(2026, 11, 18, 20),
			votesCloseAt: new Date(2026, 11, 20, 20),
		});
	});

	it("moves only voting when the voting stepper changes while picking", () => {
		const initial = mixFormFrom(picking, now);
		expect(
			editedCloseTimes(picking, { ...initial, votingDays: 4 }, initial, now),
		).toEqual({
			picksCloseAt: new Date(2026, 11, 20, 20),
			votesCloseAt: new Date(2026, 11, 24, 20),
		});
	});

	it("keeps picking's close and counts voting from today while voting", () => {
		const initial = mixFormFrom(voting, now);
		expect(
			editedCloseTimes(voting, { ...initial, votingDays: 4 }, initial, now),
		).toEqual({
			picksCloseAt: new Date(2026, 11, 16, 20),
			votesCloseAt: new Date(2026, 11, 21, 20),
		});
	});

	it("tidies the theme and rejects a blank one", () => {
		const initial = mixFormFrom(voting, now);
		expect(
			parseMixEdit(
				voting,
				{ ...initial, theme: "  Long   drives " },
				initial,
				now,
			)?.theme,
		).toBe("Long drives");
		expect(
			parseMixEdit(voting, { ...initial, theme: "  " }, initial, now),
		).toBeNull();
	});
});

describe("formatMixProgress", () => {
	it.each([
		["picking", { done: 2, total: 5 }, "2 of 5 picked"],
		["voting", { done: 0, total: 3 }, "0 of 3 voted"],
		["voting", { done: 3, total: 3 }, "3 of 3 voted"],
	] as const)("%s with %o is %s", (status, progress, want) => {
		expect(formatMixProgress({ status, progress })).toBe(want);
	});

	it.each([
		["done", null],
		["scoring", { done: 2, total: 3 }],
		["done", { done: 2, total: 3 }],
		["voting", { done: 0, total: 0 }],
		["picking", { done: 0, total: 0 }],
	] as const)("is null when %s with %o", (status, progress) => {
		expect(formatMixProgress({ status, progress })).toBeNull();
	});
});

describe("formatWinner", () => {
	it.each([
		[0, "Ana won"],
		[1, "Ana and 1 other tied"],
		[2, "Ana and 2 others tied"],
	])("with %i ties is %s", (ties, want) => {
		expect(formatWinner({ displayName: "Ana", ties })).toBe(want);
	});
});

describe("formatMyResult", () => {
	it("names your place", () => {
		expect(formatMyResult({ rank: 2 })).toBe("You came 2nd");
	});
});

describe("trackList", () => {
	const pick = (title: string, artist: string, votes: number) => ({
		id: title,
		appleMusicId: title,
		title,
		artist,
		artworkUrl: null,
		previewUrl: null,
		votes,
	});
	const result = (rank: number, picks: ReturnType<typeof pick>[]) => ({
		userId: String(rank),
		displayName: "Ana",
		avatarUrl: null,
		rank,
		votes: picks.reduce((sum, p) => sum + p.votes, 0),
		voted: true,
		points: 0,
		picks,
	});

	it("lists one artist and title per line, most votes first", () => {
		expect(
			trackList([
				result(1, [pick("Midnight City", "M83", 3), pick("Wait", "M83", 1)]),
				result(2, [pick("Time to Pretend", "MGMT", 2)]),
			]),
		).toBe("M83 - Midnight City\nMGMT - Time to Pretend\nM83 - Wait");
	});

	it("keeps rank order for songs with the same votes", () => {
		expect(
			trackList([
				result(1, [pick("Dancing On My Own", "Robyn", 2)]),
				result(2, [pick("Hey Ya!", "Outkast", 2)]),
			]),
		).toBe("Robyn - Dancing On My Own\nOutkast - Hey Ya!");
	});

	it("is empty when nobody picked", () => {
		expect(trackList([])).toBe("");
	});
});

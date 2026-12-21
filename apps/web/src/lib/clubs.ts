import type {
	Club,
	ClubPlayer,
	ClubSummary,
	MixSummary,
	NewClub,
} from "#/types/api";
import { formatPoints, formatVotes, plural } from "./format";
import { tidyName } from "./players";

export const maxClubNameLength = 60;
export const maxPicksPerPlayer = 5;
export const maxVotesPerPlayer = 10;
export const maxPoints = 100;

export interface ClubForm {
	name: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	pointsPerVote: number;
	podiumPoints: number[];
	allowGuests: boolean;
}

export const defaultClubForm: ClubForm = {
	name: "",
	picksPerPlayer: 1,
	votesPerPlayer: 3,
	pointsPerVote: 1,
	podiumPoints: [3, 2, 1],
	allowGuests: false,
};

export function clubFormFrom(club: Club): ClubForm {
	return {
		name: club.name,
		picksPerPlayer: club.picksPerPlayer,
		votesPerPlayer: club.votesPerPlayer,
		pointsPerVote: club.pointsPerVote,
		podiumPoints: club.podiumPoints,
		allowGuests: club.allowGuests,
	};
}

export function podiumInOrder(podiumPoints: number[]): boolean {
	return podiumPoints.every(
		(points, i) => i === 0 || points <= podiumPoints[i - 1],
	);
}

export function parseClubForm(form: ClubForm): NewClub | null {
	const name = tidyName(form.name);
	if (name === "" || !podiumInOrder(form.podiumPoints)) {
		return null;
	}
	return { ...form, name };
}

export function inviteUrl(origin: string, code: string): string {
	return `${origin}/join/${code}`;
}

export function formatPlayerCount(count: number): string {
	return plural(count, "player", "players");
}

export interface ClubRule {
	label: string;
	value: string;
}

export function clubRules(
	club: Pick<
		Club,
		| "picksPerPlayer"
		| "votesPerPlayer"
		| "pointsPerVote"
		| "podiumPoints"
		| "allowGuests"
	>,
): ClubRule[] {
	return [
		{ label: "Songs per player", value: String(club.picksPerPlayer) },
		{ label: "Votes per player", value: String(club.votesPerPlayer) },
		{ label: "Points per vote", value: String(club.pointsPerVote) },
		{ label: "Podium points", value: club.podiumPoints.join(" · ") },
		{ label: "Guests", value: club.allowGuests ? "Can join" : "Need an email" },
	];
}

export function formatStandingDetail(
	player: Pick<ClubPlayer, "wins" | "votes" | "mixesPlayed">,
): string {
	return [
		plural(player.wins, "win", "wins"),
		formatVotes(player.votes),
		`${plural(player.mixesPlayed, "mix", "mixes")} played`,
	].join(" · ");
}

export function hasResults(club: {
	mixes: Pick<MixSummary, "status">[];
}): boolean {
	return club.mixes.some((mix) => mix.status === "done");
}

export function formatClubCounts(
	club: Pick<ClubSummary, "playerCount" | "mixCount">,
): string {
	const players = formatPlayerCount(club.playerCount);
	return club.mixCount === 0
		? players
		: `${players} · ${plural(club.mixCount, "mix", "mixes")}`;
}

export function clubStanding(
	club: Pick<ClubSummary, "scoredMixCount" | "myRank" | "myPoints">,
): { rank: string; points: string } | null {
	if (club.scoredMixCount === 0) {
		return null;
	}
	return { rank: `#${club.myRank}`, points: formatPoints(club.myPoints) };
}

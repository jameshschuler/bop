import type { Club, NewClub } from "#/types/api";
import { plural } from "./format";
import { tidyName } from "./players";

export const maxClubNameLength = 60;
export const maxPicksPerPlayer = 5;
export const maxVotesPerPlayer = 10;
export const maxPoints = 100;

export interface ClubForm {
	name: string;
	picksPerPlayer: string;
	votesPerPlayer: string;
	pointsPerVote: string;
	podiumPoints: string[];
	allowGuests: boolean;
}

export const defaultClubForm: ClubForm = {
	name: "",
	picksPerPlayer: "1",
	votesPerPlayer: "3",
	pointsPerVote: "1",
	podiumPoints: ["3", "2", "1"],
	allowGuests: false,
};

export function parseCount(
	text: string,
	min: number,
	max: number,
): number | null {
	const trimmed = text.trim();
	if (!/^\d+$/.test(trimmed)) {
		return null;
	}
	const count = Number(trimmed);
	return count >= min && count <= max ? count : null;
}

export function podiumInOrder(podiumPoints: string[]): boolean {
	const points = podiumPoints
		.map((text) => parseCount(text, 0, maxPoints))
		.filter((count) => count !== null);
	return points.every((count, i) => i === 0 || count <= points[i - 1]);
}

export function parseClubForm(form: ClubForm): NewClub | null {
	const name = tidyName(form.name);
	const picksPerPlayer = parseCount(form.picksPerPlayer, 1, maxPicksPerPlayer);
	const votesPerPlayer = parseCount(form.votesPerPlayer, 1, maxVotesPerPlayer);
	const pointsPerVote = parseCount(form.pointsPerVote, 0, maxPoints);
	const podiumPoints = form.podiumPoints
		.map((points) => parseCount(points, 0, maxPoints))
		.filter((points) => points !== null);
	if (
		name === "" ||
		picksPerPlayer === null ||
		votesPerPlayer === null ||
		pointsPerVote === null ||
		podiumPoints.length !== form.podiumPoints.length ||
		!podiumInOrder(form.podiumPoints)
	) {
		return null;
	}
	return {
		name,
		picksPerPlayer,
		votesPerPlayer,
		pointsPerVote,
		podiumPoints,
		allowGuests: form.allowGuests,
	};
}

export function inviteUrl(origin: string, code: string): string {
	return `${origin}/join/${code}`;
}

export function formatPlayerCount(count: number): string {
	return plural(count, "player", "players");
}

export function formatRules(
	club: Pick<
		Club,
		"picksPerPlayer" | "votesPerPlayer" | "pointsPerVote" | "podiumPoints"
	>,
): string {
	return [
		`${plural(club.picksPerPlayer, "song", "songs")} and ${plural(club.votesPerPlayer, "vote", "votes")} each`,
		`${plural(club.pointsPerVote, "point", "points")} per vote`,
		`podium ${club.podiumPoints.join(", ")}`,
	].join(" · ");
}

export function hasResults(club: Pick<Club, "mixes">): boolean {
	return club.mixes.some((mix) => mix.status === "done");
}

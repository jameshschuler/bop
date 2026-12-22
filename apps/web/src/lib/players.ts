import type { PlayerStats } from "#/types/api";

export const maxNameLength = 50;

export function tidyName(text: string): string {
	return text.trim().replace(/\s+/g, " ");
}

export function confirmsName(typed: string, name: string): boolean {
	return tidyName(typed) === tidyName(name);
}

export function statTiles(
	stats: PlayerStats,
): { label: string; value: string; detail?: string }[] {
	const winRate = stats.mixesPlayed
		? `${Math.round((stats.wins / stats.mixesPlayed) * 100)}% of mixes`
		: undefined;
	return [
		{ label: "Points", value: String(stats.points) },
		{ label: "Wins", value: String(stats.wins), detail: winRate },
		{
			label: "Podiums",
			value: String(stats.podiums),
			detail: "Top 3 finishes",
		},
		{ label: "Votes received", value: String(stats.votes) },
		{ label: "Mixes played", value: String(stats.mixesPlayed) },
		{ label: "Clubs", value: String(stats.clubs) },
	];
}

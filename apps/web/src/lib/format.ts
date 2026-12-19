export function plural(count: number, one: string, many: string): string {
	return `${count} ${count === 1 ? one : many}`;
}

export function formatPoints(points: number): string {
	return plural(points, "pt", "pts");
}

export function formatVotes(votes: number): string {
	return plural(votes, "vote", "votes");
}

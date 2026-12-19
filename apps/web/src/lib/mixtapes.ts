import type {
	Mixtape,
	MixtapePlayer,
	MixtapeResult,
	MixtapeSummary,
	NewMixtape,
} from "#/types/api";
import { formatVotes, plural } from "./format";
import { tidyName } from "./players";

export const maxThemeLength = 100;
export const minDays = 1;
export const maxPickingDays = 14;
export const maxVotingDays = 14;
const closeHour = 20;

export interface MixtapeForm {
	theme: string;
	pickingDays: number;
	votingDays: number;
}

export const defaultMixtapeForm: MixtapeForm = {
	theme: "",
	pickingDays: 3,
	votingDays: 2,
};

function daysLater(start: Date, days: number): Date {
	const date = new Date(start);
	date.setDate(date.getDate() + days);
	date.setHours(closeHour, 0, 0, 0);
	return date;
}

export function closeTimes(
	form: MixtapeForm,
	now: Date,
): { picksCloseAt: Date; votesCloseAt: Date } {
	const picksCloseAt = daysLater(now, form.pickingDays);
	return {
		picksCloseAt,
		votesCloseAt: daysLater(picksCloseAt, form.votingDays),
	};
}

export function parseMixtapeForm(
	form: MixtapeForm,
	now: Date,
): NewMixtape | null {
	const theme = tidyName(form.theme);
	if (theme === "") {
		return null;
	}
	const { picksCloseAt, votesCloseAt } = closeTimes(form, now);
	return {
		theme,
		picksCloseAt: picksCloseAt.toISOString(),
		votesCloseAt: votesCloseAt.toISOString(),
	};
}

export function formatDays(days: number): string {
	return plural(days, "day", "days");
}

export function formatDateTime(iso: string, timeZone?: string): string {
	return new Intl.DateTimeFormat("en-US", {
		weekday: "short",
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit",
		timeZone,
	}).format(new Date(iso));
}

type MixtapeTimes = Pick<
	MixtapeSummary,
	"status" | "picksCloseAt" | "votesCloseAt"
>;

const secondMs = 1000;
const minuteMs = 60 * secondMs;
const hourMs = 60 * minuteMs;
export const countdownWindowMs = 24 * hourMs;
const minRefetchMs = 5 * secondMs;

function deadline(mixtape: MixtapeTimes): Date | null {
	switch (mixtape.status) {
		case "picking":
			return new Date(mixtape.picksCloseAt);
		case "voting":
			return new Date(mixtape.votesCloseAt);
		default:
			return null;
	}
}

export function formatCountdown(ms: number): string {
	const total = Math.max(0, Math.ceil(ms / secondMs));
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const seconds = String(total % 60).padStart(2, "0");
	if (hours > 0) {
		return `${hours}h ${String(minutes).padStart(2, "0")}m ${seconds}s`;
	}
	return minutes > 0 ? `${minutes}m ${seconds}s` : `${total}s`;
}

export function formatMixtapeStatus(
	mixtape: MixtapeTimes,
	now: Date,
	timeZone?: string,
): string {
	const closesAt = deadline(mixtape);
	const left = closesAt ? closesAt.getTime() - now.getTime() : Infinity;
	const stage = mixtape.status === "picking" ? "Picking" : "Voting";
	if (left <= 0) {
		return `${stage} ended`;
	}
	if (left < countdownWindowMs) {
		return `${stage} ends in ${formatCountdown(left)}`;
	}
	switch (mixtape.status) {
		case "picking":
			return `Picking until ${formatDateTime(mixtape.picksCloseAt, timeZone)}`;
		case "voting":
			return `Voting until ${formatDateTime(mixtape.votesCloseAt, timeZone)}`;
		case "scoring":
			return "Counting votes";
		case "done":
			return "Results are in";
	}
}

export function isOpen(mixtape: Pick<MixtapeSummary, "status">): boolean {
	return mixtape.status === "picking" || mixtape.status === "voting";
}

export interface ProgressRow {
	userId: string;
	displayName: string;
	label: string;
	done: boolean;
}

export interface PlayerProgress {
	title: string;
	summary: string;
	rows: ProgressRow[];
}

function progressRow(
	player: MixtapePlayer,
	count: number,
	needed: number,
	doneLabel: string,
): ProgressRow {
	const done = count >= needed;
	return {
		userId: player.userId,
		displayName: player.displayName,
		done,
		label: done ? doneLabel : count === 0 ? "Not yet" : `${count} of ${needed}`,
	};
}

export function playerProgress(
	mixtape: Pick<Mixtape, "status" | "players" | "picksPerPlayer">,
): PlayerProgress | null {
	let title: string;
	let rows: ProgressRow[];
	if (mixtape.status === "picking") {
		title = "Who's picked";
		rows = mixtape.players.map((player) =>
			progressRow(player, player.picks, mixtape.picksPerPlayer, "Picked"),
		);
	} else if (mixtape.status === "voting") {
		title = "Who's voted";
		rows = mixtape.players
			.filter((player) => player.picks > 0)
			.map((player) =>
				progressRow(player, player.votes, player.votesAllowed, "Voted"),
			);
	} else {
		return null;
	}
	const done = rows.filter((row) => row.done).length;
	return { title, summary: `${done} of ${rows.length} done`, rows };
}

export function formatVotesLeft(
	picked: boolean,
	used: number,
	allowed: number,
): string {
	if (!picked) {
		return "You didn't pick a song, so you can't vote on this one.";
	}
	if (allowed === 0) {
		return "There's nothing to vote for but your own picks.";
	}
	const left = allowed - used;
	if (left <= 0) {
		return "You've used all your votes. Take one back to move it.";
	}
	return `You have ${left} ${left === 1 ? "vote" : "votes"} left.`;
}

export function formatPicksLeft(picked: number, allowed: number): string {
	const left = allowed - picked;
	if (left <= 0) {
		return "You've picked all your songs. Remove one to swap it.";
	}
	return `Pick ${left} more ${left === 1 ? "song" : "songs"}.`;
}

export function tickInterval(mixtapes: MixtapeTimes[], now: Date): number {
	const counting = mixtapes.some((mixtape) => {
		const closesAt = deadline(mixtape);
		return (
			closesAt !== null &&
			closesAt.getTime() - now.getTime() < countdownWindowMs + minuteMs
		);
	});
	return counting ? secondMs : minuteMs;
}

// Asks for fresh data just after the next close, and every minute meanwhile in case the owner ends the stage early.
export function refetchDelay(
	mixtapes: MixtapeTimes[],
	now: Date,
): number | false {
	const lefts = mixtapes
		.map(deadline)
		.filter((closesAt) => closesAt !== null)
		.map((closesAt) => closesAt.getTime() - now.getTime());
	if (lefts.length === 0) {
		return false;
	}
	return Math.min(
		Math.max(Math.min(...lefts) + secondMs, minRefetchMs),
		minuteMs,
	);
}

export interface EndStageCopy {
	button: string;
	title: string;
	description: string;
	action: string;
}

export function endStageCopy(
	mixtape: Pick<Mixtape, "status" | "players" | "picksPerPlayer">,
): EndStageCopy | null {
	if (mixtape.status === "voting") {
		return {
			button: "End voting now",
			title: "End voting now?",
			description: "Nobody can vote after this.",
			action: "End voting",
		};
	}
	if (mixtape.status !== "picking") {
		return null;
	}
	const waiting = mixtape.players.filter(
		(player) => player.picks < mixtape.picksPerPlayer,
	).length;
	return {
		button: "End picking now",
		title: "End picking now?",
		description:
			waiting === 0
				? "Everyone has picked. Voting opens right away."
				: `${waiting} ${waiting === 1 ? "player hasn't" : "players haven't"} finished picking. They can't pick once it ends, and voting opens right away.`,
		action: "End picking",
	};
}

export function formatResultDetail(
	result: Pick<MixtapeResult, "votes" | "voted">,
): string {
	const votes = formatVotes(result.votes);
	return result.voted ? votes : `${votes} · Didn't vote, so no podium points`;
}

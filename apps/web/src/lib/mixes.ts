import type {
	Mix,
	MixListItem,
	MixPlayer,
	MixResult,
	MixStatus,
	MixSummary,
	MixWinner,
	MyResult,
	NewMix,
} from "#/types/api";
import { formatVotes, ordinal, plural } from "./format";
import { tidyName } from "./players";

export const maxThemeLength = 100;
export const minDays = 1;
export const maxPickingDays = 14;
export const maxVotingDays = 14;
const closeHour = 20;

export interface MixForm {
	theme: string;
	pickingDays: number;
	votingDays: number;
}

export const defaultMixForm: MixForm = {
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
	form: MixForm,
	now: Date,
): { picksCloseAt: Date; votesCloseAt: Date } {
	const picksCloseAt = daysLater(now, form.pickingDays);
	return {
		picksCloseAt,
		votesCloseAt: daysLater(picksCloseAt, form.votingDays),
	};
}

function calendarDaysBetween(from: Date, to: Date): number {
	const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
	const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
	return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

function clampDays(days: number, max: number): number {
	return Math.min(Math.max(days, minDays), max);
}

export function mixFormFrom(
	mix: Pick<Mix, "theme" | "status" | "picksCloseAt" | "votesCloseAt">,
	now: Date,
): MixForm {
	const picksCloseAt = new Date(mix.picksCloseAt);
	const votesCloseAt = new Date(mix.votesCloseAt);
	return {
		theme: mix.theme,
		pickingDays: clampDays(
			calendarDaysBetween(now, picksCloseAt),
			maxPickingDays,
		),
		votingDays: clampDays(
			calendarDaysBetween(
				mix.status === "picking" ? picksCloseAt : now,
				votesCloseAt,
			),
			maxVotingDays,
		),
	};
}

// Keeps each saved close time unless its stepper moved, so fixing the theme never shifts the schedule.
export function editedCloseTimes(
	mix: Pick<Mix, "status" | "picksCloseAt" | "votesCloseAt">,
	form: MixForm,
	initial: MixForm,
	now: Date,
): { picksCloseAt: Date; votesCloseAt: Date } {
	const pickingMoved =
		mix.status === "picking" && form.pickingDays !== initial.pickingDays;
	const votingMoved = form.votingDays !== initial.votingDays;
	const picksCloseAt = pickingMoved
		? daysLater(now, form.pickingDays)
		: new Date(mix.picksCloseAt);
	if (!pickingMoved && !votingMoved) {
		return { picksCloseAt, votesCloseAt: new Date(mix.votesCloseAt) };
	}
	const votingStart = mix.status === "picking" ? picksCloseAt : now;
	return {
		picksCloseAt,
		votesCloseAt: daysLater(votingStart, form.votingDays),
	};
}

export function parseMixEdit(
	mix: Pick<Mix, "status" | "picksCloseAt" | "votesCloseAt">,
	form: MixForm,
	initial: MixForm,
	now: Date,
): NewMix | null {
	const theme = tidyName(form.theme);
	if (theme === "") {
		return null;
	}
	const { picksCloseAt, votesCloseAt } = editedCloseTimes(
		mix,
		form,
		initial,
		now,
	);
	return {
		theme,
		picksCloseAt: picksCloseAt.toISOString(),
		votesCloseAt: votesCloseAt.toISOString(),
	};
}

export function parseMixForm(form: MixForm, now: Date): NewMix | null {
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

type MixTimes = Pick<MixSummary, "status" | "picksCloseAt" | "votesCloseAt">;

const secondMs = 1000;
const minuteMs = 60 * secondMs;
const hourMs = 60 * minuteMs;
export const countdownWindowMs = 24 * hourMs;
const minRefetchMs = 5 * secondMs;

function deadline(mix: MixTimes): Date | null {
	switch (mix.status) {
		case "picking":
			return new Date(mix.picksCloseAt);
		case "voting":
			return new Date(mix.votesCloseAt);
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

export function formatMixStatus(
	mix: MixTimes,
	now: Date,
	timeZone?: string,
): string {
	const closesAt = deadline(mix);
	const left = closesAt ? closesAt.getTime() - now.getTime() : Infinity;
	const stage = mix.status === "picking" ? "Picking" : "Voting";
	if (left <= 0) {
		return `${stage} ended`;
	}
	if (left < countdownWindowMs) {
		return `${stage} ends in ${formatCountdown(left)}`;
	}
	switch (mix.status) {
		case "picking":
			return `Picking until ${formatDateTime(mix.picksCloseAt, timeZone)}`;
		case "voting":
			return `Voting until ${formatDateTime(mix.votesCloseAt, timeZone)}`;
		case "scoring":
			return "Counting votes";
		case "done":
			return "Results are in";
	}
}

export function isOpen(mix: Pick<MixSummary, "status">): boolean {
	return mix.status === "picking" || mix.status === "voting";
}

export interface ProgressRow {
	userId: string;
	displayName: string;
	avatarUrl: string | null;
	label: string;
	done: boolean;
}

export interface PlayerProgress {
	title: string;
	summary: string;
	rows: ProgressRow[];
}

function progressRow(
	player: MixPlayer,
	count: number,
	needed: number,
	doneLabel: string,
): ProgressRow {
	const done = count >= needed;
	return {
		userId: player.userId,
		displayName: player.displayName,
		avatarUrl: player.avatarUrl,
		done,
		label: done ? doneLabel : count === 0 ? "Not yet" : `${count} of ${needed}`,
	};
}

export function playerProgress(
	mix: Pick<Mix, "status" | "players" | "picksPerPlayer">,
): PlayerProgress | null {
	let title: string;
	let rows: ProgressRow[];
	if (mix.status === "picking") {
		title = "Who's picked";
		rows = mix.players.map((player) =>
			progressRow(player, player.picks, mix.picksPerPlayer, "Picked"),
		);
	} else if (mix.status === "voting") {
		title = "Who's voted";
		rows = mix.players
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

export function tickInterval(mixes: MixTimes[], now: Date): number {
	const counting = mixes.some((mix) => {
		const closesAt = deadline(mix);
		return (
			closesAt !== null &&
			closesAt.getTime() - now.getTime() < countdownWindowMs + minuteMs
		);
	});
	return counting ? secondMs : minuteMs;
}

// Asks for fresh data just after the next close, and every minute meanwhile in case the owner ends the stage early.
export function refetchDelay(mixes: MixTimes[], now: Date): number | false {
	const lefts = mixes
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
	mix: Pick<Mix, "status" | "players" | "picksPerPlayer">,
): EndStageCopy | null {
	if (mix.status === "voting") {
		return {
			button: "End voting now",
			title: "End voting now?",
			description: "Nobody can vote after this.",
			action: "End voting",
		};
	}
	if (mix.status !== "picking") {
		return null;
	}
	const waiting = mix.players.filter(
		(player) => player.picks < mix.picksPerPlayer,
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
	result: Pick<MixResult, "votes" | "voted">,
): string {
	const votes = formatVotes(result.votes);
	return result.voted ? votes : `${votes} · Didn't vote, so no podium points`;
}

export const mixStages = ["Picking", "Voting", "Results"] as const;

export function stageIndex(status: MixStatus): number {
	switch (status) {
		case "picking":
			return 0;
		case "voting":
			return 1;
		default:
			return 2;
	}
}

export interface NextStep {
	label: string;
	yourTurn: boolean;
}

export function nextStep(mix: MixListItem): NextStep | null {
	if (mix.status === "picking") {
		const left = mix.picksPerPlayer - mix.picks;
		return left > 0
			? {
					label: `Pick ${plural(left, "more song", "more songs")}`,
					yourTurn: true,
				}
			: { label: "You've picked", yourTurn: false };
	}
	if (mix.status !== "voting") {
		return null;
	}
	if (mix.picks === 0) {
		return { label: "You didn't pick this time", yourTurn: false };
	}
	if (mix.votesAllowed === 0) {
		return { label: "Nothing to vote for", yourTurn: false };
	}
	const left = mix.votesAllowed - mix.votes;
	if (left <= 0) {
		return { label: "You've voted", yourTurn: false };
	}
	return {
		label:
			mix.votes === 0 ? "Vote now" : `${plural(left, "vote", "votes")} left`,
		yourTurn: true,
	};
}

export function headerArtwork(
	mix: Pick<Mix, "status" | "myPicks" | "ballot" | "results">,
): string | null {
	const songs =
		mix.status === "done"
			? (mix.results[0]?.picks ?? [])
			: mix.status === "voting"
				? mix.ballot
				: mix.myPicks;
	return songs.find((song) => song.artworkUrl)?.artworkUrl ?? null;
}

export function formatMixProgress(
	mix: Pick<MixListItem, "status" | "progress">,
): string | null {
	if (!mix.progress || mix.progress.total === 0) {
		return null;
	}
	const { done, total } = mix.progress;
	switch (mix.status) {
		case "picking":
			return `${done} of ${total} picked`;
		case "voting":
			return `${done} of ${total} voted`;
		default:
			return null;
	}
}

export function formatWinner(
	winner: Pick<MixWinner, "displayName" | "ties">,
): string {
	if (winner.ties === 0) {
		return `${winner.displayName} won`;
	}
	return `${winner.displayName} and ${plural(winner.ties, "other", "others")} tied`;
}

export function formatMyResult(result: Pick<MyResult, "rank">): string {
	return `You came ${ordinal(result.rank)}`;
}

export function trackList(results: MixResult[]): string {
	return results
		.flatMap((result) => result.picks)
		.sort((a, b) => b.votes - a.votes)
		.map((pick) => `${pick.artist} - ${pick.title}`)
		.join("\n");
}

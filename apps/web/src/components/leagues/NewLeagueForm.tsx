import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useCreateLeague } from "#/hooks/useCreateLeague";
import {
	defaultLeagueForm,
	type LeagueForm,
	maxLeagueNameLength,
	maxPicksPerPlayer,
	maxPoints,
	maxVotesPerPlayer,
	parseLeagueForm,
} from "#/lib/leagues";
import { AllowGuestsField } from "./AllowGuestsField";
import { CountInput } from "./CountInput";
import { PodiumPointsField } from "./PodiumPointsField";

export function NewLeagueForm() {
	const [form, setForm] = useState(defaultLeagueForm);
	const createLeague = useCreateLeague();
	const navigate = useNavigate();
	const league = parseLeagueForm(form);

	function setField(
		field: Exclude<keyof LeagueForm, "podiumPoints" | "allowGuests">,
	) {
		return (value: string) => setForm({ ...form, [field]: value });
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!league || createLeague.isPending) {
			return;
		}
		createLeague.mutate(league, {
			onSuccess: ({ id }) =>
				navigate({ to: "/leagues/$leagueId", params: { leagueId: id } }),
		});
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-6">
			<h1 className="text-xl font-semibold">Start a league</h1>
			<div className="flex flex-col gap-2">
				<Label htmlFor="league-name">Name</Label>
				<Input
					id="league-name"
					value={form.name}
					onChange={(event) => setField("name")(event.target.value)}
					placeholder="Friday Bangers"
					maxLength={maxLeagueNameLength}
					autoComplete="off"
					required
				/>
			</div>
			<div className="grid grid-cols-2 gap-3">
				<div className="flex flex-col gap-2">
					<Label htmlFor="picks-per-player">Songs per player</Label>
					<CountInput
						id="picks-per-player"
						value={form.picksPerPlayer}
						onChange={setField("picksPerPlayer")}
						min={1}
						max={maxPicksPerPlayer}
					/>
				</div>
				<div className="flex flex-col gap-2">
					<Label htmlFor="votes-per-player">Votes per player</Label>
					<CountInput
						id="votes-per-player"
						value={form.votesPerPlayer}
						onChange={setField("votesPerPlayer")}
						min={1}
						max={maxVotesPerPlayer}
					/>
				</div>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="points-per-vote">Points per vote</Label>
				<CountInput
					id="points-per-vote"
					value={form.pointsPerVote}
					onChange={setField("pointsPerVote")}
					min={0}
					max={maxPoints}
				/>
			</div>
			<PodiumPointsField
				value={form.podiumPoints}
				onChange={(podiumPoints) => setForm({ ...form, podiumPoints })}
			/>
			<AllowGuestsField
				checked={form.allowGuests}
				onChange={(allowGuests) => setForm({ ...form, allowGuests })}
			/>
			{createLeague.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't start the league: {createLeague.error.message}
				</p>
			)}
			<Button
				type="submit"
				size="lg"
				disabled={!league || createLeague.isPending}
				className="w-full sm:w-auto sm:self-start"
			>
				{createLeague.isPending ? "Starting…" : "Start league"}
			</Button>
		</form>
	);
}

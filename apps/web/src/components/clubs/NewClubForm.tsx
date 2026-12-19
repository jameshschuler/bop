import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useCreateClub } from "#/hooks/useCreateClub";
import {
	type ClubForm,
	defaultClubForm,
	maxClubNameLength,
	maxPicksPerPlayer,
	maxPoints,
	maxVotesPerPlayer,
	parseClubForm,
} from "#/lib/clubs";
import { AllowGuestsField } from "./AllowGuestsField";
import { CountInput } from "./CountInput";
import { PodiumPointsField } from "./PodiumPointsField";

export function NewClubForm() {
	const [form, setForm] = useState(defaultClubForm);
	const createClub = useCreateClub();
	const navigate = useNavigate();
	const club = parseClubForm(form);

	function setField(
		field: Exclude<keyof ClubForm, "podiumPoints" | "allowGuests">,
	) {
		return (value: string) => setForm({ ...form, [field]: value });
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!club || createClub.isPending) {
			return;
		}
		createClub.mutate(club, {
			onSuccess: ({ id }) =>
				navigate({ to: "/clubs/$clubId", params: { clubId: id } }),
		});
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-6">
			<h1 className="text-xl font-semibold">Start a club</h1>
			<div className="flex flex-col gap-2">
				<Label htmlFor="club-name">Name</Label>
				<Input
					id="club-name"
					value={form.name}
					onChange={(event) => setField("name")(event.target.value)}
					placeholder="Friday Bangers"
					maxLength={maxClubNameLength}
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
			{createClub.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't start the club: {createClub.error.message}
				</p>
			)}
			<Button
				type="submit"
				size="lg"
				disabled={!club || createClub.isPending}
				className="w-full sm:w-auto sm:self-start"
			>
				{createClub.isPending ? "Starting…" : "Start club"}
			</Button>
		</form>
	);
}

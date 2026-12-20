import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { CountStepper } from "#/components/shared/CountStepper";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useCreateClub } from "#/hooks/useCreateClub";
import {
	defaultClubForm,
	maxClubNameLength,
	maxPicksPerPlayer,
	maxPoints,
	maxVotesPerPlayer,
	parseClubForm,
} from "#/lib/clubs";
import { AllowGuestsField } from "./AllowGuestsField";
import { PodiumPointsField } from "./PodiumPointsField";

export function NewClubForm() {
	const [form, setForm] = useState(defaultClubForm);
	const createClub = useCreateClub();
	const navigate = useNavigate();
	const club = parseClubForm(form);

	function setCount(
		field: "picksPerPlayer" | "votesPerPlayer" | "pointsPerVote",
	) {
		return (value: number) => setForm({ ...form, [field]: value });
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
		<form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-6">
			<h1 className="text-xl font-semibold">Start a club</h1>
			<div className="flex flex-col gap-2">
				<Label htmlFor="club-name">Name</Label>
				<Input
					id="club-name"
					value={form.name}
					onChange={(event) => setForm({ ...form, name: event.target.value })}
					placeholder="Friday Bangers"
					maxLength={maxClubNameLength}
					autoComplete="off"
					required
				/>
			</div>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				<CountStepper
					label="Songs per player"
					value={form.picksPerPlayer}
					min={1}
					max={maxPicksPerPlayer}
					onChange={setCount("picksPerPlayer")}
				/>
				<CountStepper
					label="Votes per player"
					value={form.votesPerPlayer}
					min={1}
					max={maxVotesPerPlayer}
					onChange={setCount("votesPerPlayer")}
				/>
				<CountStepper
					label="Points per vote"
					value={form.pointsPerVote}
					min={0}
					max={maxPoints}
					onChange={setCount("pointsPerVote")}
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

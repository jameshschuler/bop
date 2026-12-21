import { useState } from "react";
import { CountStepper } from "#/components/shared/CountStepper";
import { SettingsGroup } from "#/components/shared/SettingsGroup";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import {
	type ClubForm,
	maxClubNameLength,
	maxPicksPerPlayer,
	maxPoints,
	maxVotesPerPlayer,
	parseClubForm,
} from "#/lib/clubs";
import type { NewClub } from "#/types/api";
import { AllowGuestsField } from "./AllowGuestsField";
import { PodiumPointsField } from "./PodiumPointsField";

interface ClubSettingsFormProps {
	initial: ClubForm;
	submitLabel: string;
	pendingLabel: string;
	failure: string;
	mutation: { isPending: boolean; error: Error | null };
	onSubmit: (club: NewClub) => void;
	children?: React.ReactNode;
}

export function ClubSettingsForm({
	initial,
	submitLabel,
	pendingLabel,
	failure,
	mutation,
	onSubmit,
	children,
}: ClubSettingsFormProps) {
	const [form, setForm] = useState(initial);
	const club = parseClubForm(form);

	function setCount(
		field: "picksPerPlayer" | "votesPerPlayer" | "pointsPerVote",
	) {
		return (value: number) => setForm({ ...form, [field]: value });
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (club && !mutation.isPending) {
			onSubmit(club);
		}
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-6">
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
			<SettingsGroup title="Rules">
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
			</SettingsGroup>
			<PodiumPointsField
				value={form.podiumPoints}
				onChange={(podiumPoints) => setForm({ ...form, podiumPoints })}
			/>
			<AllowGuestsField
				checked={form.allowGuests}
				onChange={(allowGuests) => setForm({ ...form, allowGuests })}
			/>
			{mutation.error && (
				<p role="alert" className="text-sm text-destructive">
					{failure}: {mutation.error.message}.
				</p>
			)}
			<div className="flex flex-col gap-2 sm:flex-row">
				<Button
					type="submit"
					size="lg"
					disabled={!club || mutation.isPending}
					className="w-full sm:w-auto"
				>
					{mutation.isPending ? pendingLabel : submitLabel}
				</Button>
				{children}
			</div>
		</form>
	);
}

import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState } from "react";
import { Button, buttonVariants } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useStartMixtape } from "#/hooks/useStartMixtape";
import {
	closeTimes,
	defaultMixtapeForm,
	formatDateTime,
	maxPickingDays,
	maxThemeLength,
	maxVotingDays,
	minDays,
	parseMixtapeForm,
} from "#/lib/mixtapes";
import { DayStepper } from "./DayStepper";

export function NewMixtapeForm({ leagueId }: { leagueId: string }) {
	const [form, setForm] = useState(defaultMixtapeForm);
	const startMixtape = useStartMixtape(leagueId);
	const navigate = useNavigate();
	const now = new Date();
	const { picksCloseAt, votesCloseAt } = closeTimes(form, now);
	const mixtape = parseMixtapeForm(form, now);

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!mixtape || startMixtape.isPending) {
			return;
		}
		startMixtape.mutate(mixtape, {
			onSuccess: ({ id }) =>
				navigate({ to: "/mixtapes/$mixtapeId", params: { mixtapeId: id } }),
		});
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-xl font-semibold">Start a mixtape</h1>
				<p className="text-sm text-muted-foreground">
					Picking opens as soon as you start it.
				</p>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="mixtape-theme">Theme</Label>
				<Input
					id="mixtape-theme"
					value={form.theme}
					onChange={(event) => setForm({ ...form, theme: event.target.value })}
					placeholder="Songs for a long drive"
					maxLength={maxThemeLength}
					autoComplete="off"
					required
				/>
			</div>
			<div className="grid gap-6 sm:grid-cols-2">
				<DayStepper
					label="Picking"
					value={form.pickingDays}
					min={minDays}
					max={maxPickingDays}
					onChange={(pickingDays) => setForm({ ...form, pickingDays })}
					hint={`Closes ${formatDateTime(picksCloseAt.toISOString())}`}
				/>
				<DayStepper
					label="Voting"
					value={form.votingDays}
					min={minDays}
					max={maxVotingDays}
					onChange={(votingDays) => setForm({ ...form, votingDays })}
					hint={`Closes ${formatDateTime(votesCloseAt.toISOString())}`}
				/>
			</div>
			{startMixtape.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't start the mixtape: {startMixtape.error.message}.
				</p>
			)}
			<div className="flex flex-col gap-2 sm:flex-row">
				<Button
					type="submit"
					size="lg"
					disabled={!mixtape || startMixtape.isPending}
					className="w-full sm:w-auto"
				>
					{startMixtape.isPending ? "Starting…" : "Start mixtape"}
				</Button>
				<Link
					to="/leagues/$leagueId"
					params={{ leagueId }}
					className={cn(
						buttonVariants({ variant: "ghost", size: "lg" }),
						"w-full sm:w-auto",
					)}
				>
					Cancel
				</Link>
			</div>
		</form>
	);
}

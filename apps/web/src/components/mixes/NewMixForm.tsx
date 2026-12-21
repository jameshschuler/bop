import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState } from "react";
import { CountStepper } from "#/components/shared/CountStepper";
import { Button, buttonVariants } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useStartMix } from "#/hooks/useStartMix";
import {
	closeTimes,
	defaultMixForm,
	formatDateTime,
	formatDays,
	maxPickingDays,
	maxThemeLength,
	maxVotingDays,
	minDays,
	parseMixForm,
} from "#/lib/mixes";

export function NewMixForm({ clubId }: { clubId: string }) {
	const [form, setForm] = useState(defaultMixForm);
	const startMix = useStartMix(clubId);
	const navigate = useNavigate();
	const now = new Date();
	const { picksCloseAt, votesCloseAt } = closeTimes(form, now);
	const mix = parseMixForm(form, now);

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!mix || startMix.isPending) {
			return;
		}
		startMix.mutate(mix, {
			onSuccess: ({ id }) =>
				navigate({ to: "/mixes/$mixId", params: { mixId: id } }),
		});
	}

	return (
		<form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-xl font-semibold">Start a mix</h1>
				<p className="text-sm text-muted-foreground">
					Picking opens as soon as you start it.
				</p>
			</div>
			<div className="flex flex-col gap-2">
				<Label htmlFor="mix-theme">Theme</Label>
				<Input
					id="mix-theme"
					value={form.theme}
					onChange={(event) => setForm({ ...form, theme: event.target.value })}
					placeholder="Songs for a long drive"
					maxLength={maxThemeLength}
					autoComplete="off"
					required
				/>
			</div>
			<div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
				<CountStepper
					label="Picking"
					value={form.pickingDays}
					valueText={formatDays(form.pickingDays)}
					min={minDays}
					max={maxPickingDays}
					onChange={(pickingDays) => setForm({ ...form, pickingDays })}
					hint={`Closes ${formatDateTime(picksCloseAt.toISOString())}`}
				/>
				<CountStepper
					label="Voting"
					value={form.votingDays}
					valueText={formatDays(form.votingDays)}
					min={minDays}
					max={maxVotingDays}
					onChange={(votingDays) => setForm({ ...form, votingDays })}
					hint={`Closes ${formatDateTime(votesCloseAt.toISOString())}`}
				/>
			</div>
			{startMix.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't start the mix: {startMix.error.message}.
				</p>
			)}
			<div className="flex flex-col gap-2 sm:flex-row">
				<Button
					type="submit"
					size="lg"
					disabled={!mix || startMix.isPending}
					className="w-full sm:w-auto"
				>
					{startMix.isPending ? "Starting…" : "Start mix"}
				</Button>
				<Link
					to="/clubs/$clubId"
					params={{ clubId }}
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

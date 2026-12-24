import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState } from "react";
import { Button, buttonVariants } from "#/components/ui/button";
import { useStartMix } from "#/hooks/useStartMix";
import { closeTimes, defaultMixForm, parseMixForm } from "#/lib/mixes";
import { clubQuery } from "#/lib/queries";
import { MixDaysFields } from "./MixDaysFields";
import { MixThemeField } from "./MixThemeField";
import { MixThemeIdeas } from "./MixThemeIdeas";

export function NewMixForm({ clubId }: { clubId: string }) {
	const [form, setForm] = useState(defaultMixForm);
	const startMix = useStartMix(clubId);
	const club = useQuery(clubQuery(clubId));
	const navigate = useNavigate();
	const now = new Date();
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
			<div className="flex flex-col gap-3">
				<MixThemeField
					value={form.theme}
					onChange={(theme) => setForm({ ...form, theme })}
				/>
				{!club.isPending && (
					<MixThemeIdeas
						usedThemes={club.data?.mixes.map((mix) => mix.theme) ?? []}
						theme={form.theme}
						onPick={(theme) => setForm({ ...form, theme })}
					/>
				)}
			</div>
			<MixDaysFields
				form={form}
				onChange={setForm}
				closeTimes={closeTimes(form, now)}
			/>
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

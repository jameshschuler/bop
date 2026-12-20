import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState } from "react";
import { Button, buttonVariants } from "#/components/ui/button";
import { useUpdateMix } from "#/hooks/useUpdateMix";
import { editedCloseTimes, mixFormFrom, parseMixEdit } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { MixDaysFields } from "./MixDaysFields";
import { MixThemeField } from "./MixThemeField";

export function EditMixForm({ mix }: { mix: Mix }) {
	const [initial] = useState(() => mixFormFrom(mix, new Date()));
	const [form, setForm] = useState(initial);
	const updateMix = useUpdateMix(mix.id, mix.clubId);
	const navigate = useNavigate();
	const now = new Date();
	const edited = parseMixEdit(mix, form, initial, now);

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!edited || updateMix.isPending) {
			return;
		}
		updateMix.mutate(edited, {
			onSuccess: () =>
				navigate({ to: "/mixes/$mixId", params: { mixId: mix.id } }),
		});
	}

	return (
		<form onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-6">
			<div className="flex flex-col gap-1">
				<h1 className="text-xl font-semibold">Edit mix</h1>
				<p className="text-sm text-muted-foreground">
					{mix.status === "picking"
						? "Change the theme or how long picking and voting last."
						: "Picking has closed, so you can change the theme and when voting closes."}
				</p>
			</div>
			<MixThemeField
				value={form.theme}
				onChange={(theme) => setForm({ ...form, theme })}
			/>
			<MixDaysFields
				form={form}
				onChange={setForm}
				closeTimes={editedCloseTimes(mix, form, initial, now)}
				pickingClosed={mix.status !== "picking"}
			/>
			{updateMix.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't save the mix: {updateMix.error.message}.
				</p>
			)}
			<div className="flex flex-col gap-2 sm:flex-row">
				<Button
					type="submit"
					size="lg"
					disabled={!edited || updateMix.isPending}
					className="w-full sm:w-auto"
				>
					{updateMix.isPending ? "Saving…" : "Save changes"}
				</Button>
				<Link
					to="/mixes/$mixId"
					params={{ mixId: mix.id }}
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

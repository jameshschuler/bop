import { useState } from "react";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { useSetName } from "#/hooks/useSetName";
import { maxNameLength, tidyName } from "#/lib/players";

interface NameFormProps {
	name: string | null;
	onSaved?: () => void;
}

export function NameForm({ name, onSaved }: NameFormProps) {
	const [draft, setDraft] = useState<string | null>(null);
	const value = draft ?? name ?? "";
	const setName = useSetName();
	const tidied = tidyName(value);

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (tidied === "" || setName.isPending) {
			return;
		}
		setName.mutate(tidied, {
			onSuccess: () => {
				setDraft(null);
				onSaved?.();
			},
		});
	}

	return (
		<form onSubmit={handleSubmit} className="flex w-full flex-col gap-2">
			<div className="flex min-w-0 gap-2">
				<Input
					value={value}
					onChange={(event) => setDraft(event.target.value)}
					aria-label="Your name"
					placeholder="Your name"
					maxLength={maxNameLength}
					autoComplete="nickname"
					required
					className="min-w-0 flex-1"
				/>
				<Button
					type="submit"
					disabled={tidied === "" || tidied === name || setName.isPending}
				>
					{setName.isPending ? "Saving…" : "Save"}
				</Button>
			</div>
			{setName.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't save your name: {setName.error.message}
				</p>
			)}
		</form>
	);
}

import { useState } from "react";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useSendCode } from "#/hooks/useSendCode";
import { type CodeKind, loginErrorMessage } from "#/lib/login";

interface LoginEmailFormProps {
	kind: CodeKind;
	onSent: (email: string) => void;
}

export function LoginEmailForm({ kind, onSent }: LoginEmailFormProps) {
	const [email, setEmail] = useState("");
	const sendCode = useSendCode(kind);
	const trimmedEmail = email.trim();

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (trimmedEmail === "" || sendCode.isPending) {
			return;
		}
		sendCode.mutate(trimmedEmail, { onSuccess: onSent });
	}

	return (
		<form onSubmit={handleSubmit} className="flex flex-col gap-4">
			<div className="flex flex-col gap-2">
				<Label htmlFor={`${kind}-email`}>Email</Label>
				<Input
					id={`${kind}-email`}
					type="email"
					value={email}
					onChange={(event) => setEmail(event.target.value)}
					autoComplete="email"
					placeholder="you@example.com"
					required
				/>
			</div>
			{sendCode.error && (
				<p role="alert" className="text-sm text-destructive">
					{loginErrorMessage(sendCode.error, "email")}
				</p>
			)}
			<Button
				type="submit"
				size="lg"
				disabled={trimmedEmail === "" || sendCode.isPending}
				className="w-full"
			>
				{sendCode.isPending ? "Sending…" : "Continue"}
			</Button>
		</form>
	);
}

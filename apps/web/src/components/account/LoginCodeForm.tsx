import { REGEXP_ONLY_DIGITS } from "input-otp";
import { useEffect, useState } from "react";
import { Button } from "#/components/ui/button";
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "#/components/ui/input-otp";
import { Label } from "#/components/ui/label";
import { useSendCode } from "#/hooks/useSendCode";
import { useVerifyCode } from "#/hooks/useVerifyCode";
import {
	type CodeKind,
	codeLength,
	loginErrorMessage,
	resendDelayMs,
} from "#/lib/login";

const slots = Array.from({ length: codeLength }, (_, i) => i);

const submitLabels: Record<CodeKind, { idle: string; pending: string }> = {
	login: { idle: "Log in", pending: "Logging in…" },
	"add-email": { idle: "Save email", pending: "Saving…" },
};

interface LoginCodeFormProps {
	kind: CodeKind;
	email: string;
	onResent: (email: string) => void;
	onChangeEmail: () => void;
}

export function LoginCodeForm({
	kind,
	email,
	onResent,
	onChangeEmail,
}: LoginCodeFormProps) {
	const [code, setCode] = useState("");
	const [canResend, setCanResend] = useState(false);
	const verifyCode = useVerifyCode(kind);
	const resend = useSendCode(kind);
	const complete = code.length === codeLength;

	useEffect(() => {
		const timer = setTimeout(() => setCanResend(true), resendDelayMs);
		return () => clearTimeout(timer);
	}, []);

	function submit(value: string) {
		if (value.length !== codeLength || verifyCode.isPending) {
			return;
		}
		verifyCode.mutate({ email, code: value });
	}

	const error = verifyCode.error ?? resend.error;
	const labels = submitLabels[kind];

	return (
		<form
			onSubmit={(event) => {
				event.preventDefault();
				submit(code);
			}}
			className="flex flex-col gap-4"
		>
			<p className="break-words text-sm text-muted-foreground">
				Enter the code we sent to{" "}
				<span className="font-medium text-foreground">{email}</span>.
			</p>
			<div className="flex flex-col gap-2">
				<Label htmlFor={`${kind}-code`}>Code</Label>
				<InputOTP
					id={`${kind}-code`}
					maxLength={codeLength}
					pattern={REGEXP_ONLY_DIGITS}
					value={code}
					onChange={setCode}
					onComplete={submit}
					autoComplete="one-time-code"
					autoFocus
					containerClassName="justify-center"
					disabled={verifyCode.isPending}
				>
					<InputOTPGroup className="gap-2">
						{slots.map((slot) => (
							<InputOTPSlot
								key={slot}
								index={slot}
								className="size-10 rounded-lg border text-base"
							/>
						))}
					</InputOTPGroup>
				</InputOTP>
			</div>
			{error && (
				<p role="alert" className="text-sm text-destructive">
					{loginErrorMessage(error, verifyCode.error ? "code" : "email")}
				</p>
			)}
			<Button
				type="submit"
				size="lg"
				disabled={!complete || verifyCode.isPending}
				className="w-full"
			>
				{verifyCode.isPending ? labels.pending : labels.idle}
			</Button>
			<div className="flex flex-wrap justify-between gap-2">
				<Button type="button" variant="ghost" size="sm" onClick={onChangeEmail}>
					Use a different email
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					disabled={!canResend || resend.isPending}
					onClick={() => resend.mutate(email, { onSuccess: onResent })}
				>
					{resend.isPending ? "Sending…" : "Send again"}
				</Button>
			</div>
		</form>
	);
}

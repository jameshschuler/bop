import { useState } from "react";
import type { CodeKind } from "#/lib/login";
import { LoginCodeForm } from "./LoginCodeForm";
import { LoginEmailForm } from "./LoginEmailForm";

export function EmailCodeFlow({ kind }: { kind: CodeKind }) {
	const [email, setEmail] = useState<string | null>(null);
	const [sends, setSends] = useState(0);

	function handleSent(sentTo: string) {
		setEmail(sentTo);
		setSends((count) => count + 1);
	}

	if (!email) {
		return <LoginEmailForm kind={kind} onSent={handleSent} />;
	}
	return (
		<LoginCodeForm
			key={sends}
			kind={kind}
			email={email}
			onResent={handleSent}
			onChangeEmail={() => setEmail(null)}
		/>
	);
}
